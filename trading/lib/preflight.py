"""Decide whether a scheduled run should start, and record the decision in runs/{RUN_ID}.

Exit 0 starts the run. Exit 3 skips it on purpose, after writing the reason to
runs/{RUN_ID} and public_runs/{RUN_ID}. Exit 1 means preflight itself failed; it
alerts first, even when Firestore cannot record the failure.
"""

import math
import os
import re
import subprocess
from collections.abc import Callable
from datetime import UTC, datetime, time
from typing import Any

from lib import alert, market_hours, order_counter, store

ROBINHOOD_STATUS = re.compile(r"Status:\s*\S*\s*Connected\b")
MCP_CHECK_TIMEOUT_SECONDS = 60
ALERT_STATUSES = frozenset({"rh_unavailable", "error"})
SKIPPED = 3
FAILED = 1
DEFAULT_MAX_BUDGET_USD = 0.50


def robinhood_connected() -> bool:
    try:
        result = subprocess.run(
            ["claude", "mcp", "get", "robinhood"],
            capture_output=True, text=True, timeout=MCP_CHECK_TIMEOUT_SECONDS, check=False,
        )  # fmt: skip
    except (OSError, subprocess.TimeoutExpired):
        return False
    return result.returncode == 0 and bool(ROBINHOOD_STATUS.search(result.stdout))


def eastern_midnight(now: datetime) -> datetime:
    eastern = now.astimezone(order_counter.EASTERN)
    return datetime.combine(eastern.date(), time(), tzinfo=order_counter.EASTERN)


def spent_today(db: Any, now: datetime) -> float:
    from google.cloud.firestore import FieldFilter

    runs = db.collection("runs").where(filter=FieldFilter("started_at", ">=", eastern_midnight(now)))
    total = 0.0
    for snapshot in runs.stream(timeout=store.FIRESTORE_TIMEOUT_SECONDS):
        run = snapshot.to_dict()
        cost = run.get("cost_usd")
        if isinstance(cost, (int, float)) and not isinstance(cost, bool):
            total += cost
        elif run.get("status") == "running":
            # A run that never reached postflight spent an unknown amount, up to the budget
            # it started with. Without a recorded budget, assume the whole day's cap is gone.
            budget = run.get("max_budget_usd")
            usable = isinstance(budget, (int, float)) and not isinstance(budget, bool) and math.isfinite(budget)
            total += budget if usable and budget > 0 else math.inf
    return total


def max_budget() -> float:
    try:
        budget = float(os.environ.get("MAX_BUDGET_USD", DEFAULT_MAX_BUDGET_USD))
    except ValueError:
        return DEFAULT_MAX_BUDGET_USD
    return budget if math.isfinite(budget) and budget > 0 else DEFAULT_MAX_BUDGET_USD


def daily_cap(value: Any) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
        raise ValueError("daily_cost_cap_usd must be a non-negative number")
    return float(value)


def skip_status(db: Any, now: datetime, connected: Callable[[], bool]) -> str | None:
    """Return why the run must not start, or None to start it."""
    config = store.fetch_config(db)
    if config.get("enabled") is not True:
        return "skipped_disabled"
    if spent_today(db, now) >= daily_cap(config.get("daily_cost_cap_usd")):
        return "skipped_cost_cap"
    if not market_hours.is_open(now):
        return "market_closed"
    if not connected():
        return "rh_unavailable"
    return None


def main(
    make_client: Callable[[], Any] = store.client,
    clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    connected: Callable[[], bool] = robinhood_connected,
) -> int:
    run = store.run_id()
    if not run:
        raise SystemExit("RUN_ID is not set")
    now = clock()
    try:
        db = make_client()
    except Exception as exc:  # noqa: BLE001
        alert.send("Trading run error", f"Run {run} did not start: preflight could not connect ({type(exc).__name__}).")
        return FAILED
    error = None
    try:
        status = skip_status(db, now, connected)
    except Exception as exc:  # noqa: BLE001
        status, error = "error", f"preflight failed: {type(exc).__name__}"

    try:
        run_doc = db.collection("runs").document(run)
        if status is None:
            run_doc.set({"started_at": now, "status": "running", "max_budget_usd": max_budget()}, merge=True)
            return 0
        run_doc.set({"started_at": now, "ended_at": now, "status": status, "error": error}, merge=True)
        db.collection("public_runs").document(run).set(
            {"started_at": now, "status": status, "actions": [], "rationale": "", "model": None}
        )
    except Exception as exc:  # noqa: BLE001
        alert.send("Trading run error", f"Run {run} did not start: preflight could not record it ({type(exc).__name__}).")
        return FAILED
    if status in ALERT_STATUSES:
        alert.send(f"Trading run {status}", f"Run {run} did not start: {error or status}.")
    return FAILED if status == "error" else SKIPPED

if __name__ == "__main__":
    raise SystemExit(main())
