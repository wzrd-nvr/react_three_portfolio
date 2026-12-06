"""Record a finished run from claude's JSON output in runs/{RUN_ID} and public_runs/{RUN_ID}."""

import json
import math
import os
import re
import sys
import unicodedata
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from hooks import log_tool_call
from lib import alert, fields, store

RESULT_STATUSES = frozenset({"ok", "rh_unavailable", "approval_required", "error"})
MAX_RATIONALE = 500
TICKER = re.compile(r"[A-Z]{1,5}(\.[A-Z]{1,2})?")
# Nine or more digits with up to three punctuation or space characters between each.
SEPARATED_DIGITS = re.compile(r"\d(?:\W{0,3}\d){8,}")
WITHHELD = "Rationale withheld because it referred to the account."
DEFAULT_MAX_BUDGET_USD = 0.50


def read_output(path: Path) -> dict:
    try:
        output = json.loads(path.read_text())
    except (OSError, ValueError):
        return {}
    return output if isinstance(output, dict) else {}


def valid_result(output: dict) -> dict | None:
    """Return structured_output only when it has every field result.schema.json requires."""
    result = output.get("structured_output")
    if not isinstance(result, dict):
        return None
    status = result.get("status")
    if not isinstance(status, str) or status not in RESULT_STATUSES:
        return None
    actions = result.get("actions")
    if not isinstance(actions, list) or not all(map(valid_action, actions)):
        return None
    if not isinstance(result.get("rationale"), str):
        return None
    return result


def valid_action(action: Any) -> bool:
    if not isinstance(action, dict):
        return False
    side, order_id = action.get("side"), action.get("order_id")
    return (
        isinstance(action.get("symbol"), str)
        and isinstance(side, str)
        and side in fields.ORDER_SIDES
        and number(action.get("notional_usd")) is not None
        and (order_id is None or isinstance(order_id, str))
    )


def number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        return None
    return float(value)


def public_actions(actions: Any) -> list[dict]:
    public = []
    for action in actions if isinstance(actions, list) else []:
        symbol = action.get("symbol") if isinstance(action, dict) else None
        side = action.get("side") if isinstance(action, dict) else None
        amount = number(action.get("notional_usd")) if isinstance(action, dict) else None
        if isinstance(symbol, str) and TICKER.fullmatch(symbol) and isinstance(side, str) and side in fields.ORDER_SIDES:
            public.append({"symbol": symbol, "side": side, "notional_usd": amount})
    return public


def ascii_digits(text: str) -> str:
    return "".join(char for char in unicodedata.normalize("NFKC", text) if char in "0123456789")


def mentions_account(text: str, account: Any) -> bool:
    """True when the account's digits appear in the text's digits, whatever separates them."""
    digits = ascii_digits(account) if isinstance(account, str) else ""
    return len(digits) >= 6 and digits in ascii_digits(text)


def public_rationale(text: Any, account: Any) -> str:
    """Mask the Agentic account, account-like numbers and credentials before the text goes public."""
    if not isinstance(text, str):
        return ""
    if mentions_account(text, account):
        return WITHHELD
    masked = log_tool_call.mask(text, account if isinstance(account, str) and account else None)
    return SEPARATED_DIGITS.sub(log_tool_call.REDACTED, masked)[:MAX_RATIONALE]


def max_budget() -> float:
    try:
        budget = float(os.environ.get("MAX_BUDGET_USD", DEFAULT_MAX_BUDGET_USD))
    except ValueError:
        return DEFAULT_MAX_BUDGET_USD
    return budget if math.isfinite(budget) and budget > 0 else DEFAULT_MAX_BUDGET_USD


def error_text(output: dict, result: dict | None) -> str | None:
    if not output:
        return "claude produced no readable output"
    if result is None:
        return f"no valid structured_output ({output.get('subtype', 'unknown')})"
    if output.get("is_error"):
        return f"claude reported an error ({output.get('subtype', 'unknown')})"
    return None


def record(
    db: Any, run: str, now: datetime, output: dict, result: dict | None,
    status: str, error: str | None, model: str | None, cost: float, cost_estimated: bool,
) -> None:  # fmt: skip
    run_doc = db.collection("runs").document(run)
    run_doc.set(
        {
            "ended_at": now, "status": status, "session_id": output.get("session_id"), "model": model,
            "num_turns": output.get("num_turns"), "cost_usd": cost, "cost_estimated": cost_estimated,
            "result": store.firestore_safe(result), "error": error,
        },
        merge=True,
    )  # fmt: skip
    stored = run_doc.get(retry=None, timeout=store.FIRESTORE_TIMEOUT_SECONDS).to_dict() or {}
    account = store.fetch_config(db).get("agentic_account")
    db.collection("public_runs").document(run).set(
        {
            "started_at": stored.get("started_at", now), "status": status, "model": model,
            "actions": public_actions((result or {}).get("actions")),
            "rationale": public_rationale((result or {}).get("rationale"), account),
        }
    )  # fmt: skip

    problems = [message for condition, message in (
        (stored.get("rh_ok") is not True, "no successful Robinhood call"),
        (status != "ok", f"status {status}"),
        (result is None, "missing structured_output"),
    ) if condition]  # fmt: skip
    if problems:
        alert.send(f"Trading run {status}", f"Run {run}: {'; '.join(problems)}.")


def main(
    argv: list[str] | None = None,
    make_client: Callable[[], Any] = store.client,
    clock: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> int:
    run = store.run_id()
    if not run:
        raise SystemExit("RUN_ID is not set")
    args = sys.argv[1:] if argv is None else argv
    output = read_output(Path(args[0])) if args else {}
    result = valid_result(output)
    error = error_text(output, result)
    status = "error" if result is None or output.get("is_error") else result["status"]
    model = os.environ.get("MODEL")
    now = clock()

    reported_cost = number(output.get("total_cost_usd"))
    # Without a reported cost, count the full budget so the daily cap still holds.
    cost = reported_cost if reported_cost is not None else max_budget()
    try:
        record(make_client(), run, now, output, result, status, error, model, cost, reported_cost is None)
    except Exception as exc:  # noqa: BLE001
        alert.send("Trading run postflight failed", f"Run {run}: could not record the run ({type(exc).__name__}).")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
