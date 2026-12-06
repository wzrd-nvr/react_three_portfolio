"""Record a finished run from claude's JSON output in runs/{RUN_ID} and public_runs/{RUN_ID}."""

import json
import math
import os
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from hooks import log_tool_call
from lib import alert, fields, store

RESULT_STATUSES = frozenset({"ok", "rh_unavailable", "approval_required", "error"})
MAX_RATIONALE = 500


def read_output(path: Path) -> dict:
    try:
        output = json.loads(path.read_text())
    except (OSError, ValueError):
        return {}
    return output if isinstance(output, dict) else {}


def valid_result(output: dict) -> dict | None:
    result = output.get("structured_output")
    if not isinstance(result, dict) or result.get("status") not in RESULT_STATUSES:
        return None
    return result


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
        if isinstance(symbol, str) and symbol.isalnum() and len(symbol) <= 10 and side in fields.ORDER_SIDES:
            public.append({"symbol": symbol, "side": side, "notional_usd": amount})
    return public


def public_rationale(text: Any) -> str:
    """Mask account-like numbers and credentials before the text goes on the public page."""
    return log_tool_call.mask(text, None)[:MAX_RATIONALE] if isinstance(text, str) else ""


def error_text(output: dict, result: dict | None) -> str | None:
    if not output:
        return "claude produced no readable output"
    if result is None:
        return f"no valid structured_output ({output.get('subtype', 'unknown')})"
    if output.get("is_error"):
        return f"claude reported an error ({output.get('subtype', 'unknown')})"
    return None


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

    db = make_client()
    run_doc = db.collection("runs").document(run)
    run_doc.set(
        {
            "ended_at": now, "status": status, "session_id": output.get("session_id"), "model": model,
            "num_turns": output.get("num_turns"), "cost_usd": number(output.get("total_cost_usd")),
            "result": store.firestore_safe(result), "error": error,
        },
        merge=True,
    )  # fmt: skip
    stored = run_doc.get(retry=None, timeout=store.FIRESTORE_TIMEOUT_SECONDS).to_dict() or {}
    db.collection("public_runs").document(run).set(
        {
            "started_at": stored.get("started_at", now), "status": status, "model": model,
            "actions": public_actions((result or {}).get("actions")),
            "rationale": public_rationale((result or {}).get("rationale")),
        }
    )  # fmt: skip

    problems = [message for condition, message in (
        (stored.get("rh_ok") is not True, "no successful Robinhood call"),
        (status != "ok", f"status {status}"),
        (result is None, "missing structured_output"),
    ) if condition]  # fmt: skip
    if problems:
        alert.send(f"Trading run {status}", f"Run {run}: {'; '.join(problems)}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
