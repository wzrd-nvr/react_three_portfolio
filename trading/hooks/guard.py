import functools
import json
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

GUARD_ERROR = "guard error: the call was blocked"

# An uncaught import error would exit 1, which Claude Code does not treat as a block.
try:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

    from hooks import log_tool_call
    from lib import fields, limits, market_hours, order_counter, session_state, store
except BaseException:
    print(GUARD_ERROR, file=sys.stderr)
    raise SystemExit(2) from None

FIRESTORE_TIMEOUT_SECONDS = 5
REQUIRED_EVENT_FIELDS = ("session_id", "tool_use_id", "tool_name")
NO_REVIEW = "no clear review from the last 5 minutes with identical parameters exists for this session"
WRITE_TOOLS = frozenset({fields.TOOL_PLACE, fields.TOOL_CANCEL})
CONFIG_FIELDS = (
    "enabled",
    "dry_run",
    "max_order_usd",
    "max_orders_per_day",
    "allowed_symbols",
    "agentic_account",
)


class Denied(Exception):
    pass


def fetch_config(db: Any) -> dict:
    snapshot = db.collection("control").document("config").get(retry=None, timeout=FIRESTORE_TIMEOUT_SECONDS)
    if not snapshot.exists:
        raise ValueError("control/config does not exist")
    stored = snapshot.to_dict()
    return {key: stored[key] for key in CONFIG_FIELDS if key in stored}


def current_config(tool: str, db: Callable[[], Any]) -> dict:
    """Reuse the config for read calls within a run, but never for a call that can trade."""
    run = store.run_id()
    cache_id = f"config-{run}" if run else None
    if cache_id and tool not in WRITE_TOOLS:
        cached = session_state.load(cache_id)
        if cached:
            return cached
    config = fetch_config(db())
    if cache_id:
        session_state.save(cache_id, config)
    return config


def require_live_trading(config: dict) -> None:
    if config.get("dry_run") is not False:
        raise Denied("dry run is on, so orders cannot be placed or cancelled")


def use_review(session_id: str, tool_input: dict, clock: Callable[[], datetime]) -> None:
    """Remove the matching review under the state lock, so one review allows one order."""

    def remove(state: dict) -> None:
        index = limits.matching_review(tool_input, state.get("reviews"), clock())
        if index is None:
            raise Denied(NO_REVIEW)
        del state["reviews"][index]

    session_state.update(session_id, remove)


def check_order(
    event: dict, tool_input: dict, config: dict, db: Callable[[], Any], clock: Callable[[], datetime]
) -> None:
    # Read the clock after the config fetch, so that slow work cannot age a quote past its limit.
    now = clock()
    require_live_trading(config)
    if not limits.order_shape_ok(tool_input):
        raise Denied("the order has unsupported fields or values")
    if not market_hours.is_open(now):
        raise Denied("the market is closed")

    state = session_state.load(event["session_id"])
    cost = limits.notional(tool_input, state.get("quotes", {}), now)
    if cost is None:
        raise Denied("the order could not be priced from a quote stored in the last 5 minutes")
    if cost > limits.max_order_usd(config.get("max_order_usd")):
        raise Denied("the order is over the per-order limit")
    if not limits.symbol_allowed(tool_input[fields.ORDER_SYMBOL], config.get("allowed_symbols")):
        raise Denied("the symbol is not on the allowed list")
    if not limits.review_matches(tool_input, state.get("reviews"), now):
        raise Denied(NO_REVIEW)

    daily_limit = limits.max_orders_per_day(config.get("max_orders_per_day"))
    use_review(event["session_id"], tool_input, clock)
    # Last, so that an order denied by any other check never uses up a slot.
    if not order_counter.reserve(db(), order_counter.et_date(now), daily_limit):
        raise Denied("the daily order limit has been reached")


def check(event: dict, db: Callable[[], Any], clock: Callable[[], datetime]) -> None:
    if not all(isinstance(event.get(key), str) and event[key] for key in REQUIRED_EVENT_FIELDS):
        raise ValueError("the hook event is missing required fields")
    tool_name = event["tool_name"]
    tool = tool_name.removeprefix(fields.TOOL_PREFIX)
    if not tool_name.startswith(fields.TOOL_PREFIX) or tool not in fields.ALLOWED_TOOLS:
        raise Denied("this tool is not allowed")
    tool_input = event["tool_input"]
    if not isinstance(tool_input, dict):
        raise TypeError("tool_input must be an object")

    config = current_config(tool, db)
    if config.get("enabled") is not True:
        raise Denied("trading is disabled")
    scoped = tool in fields.ACCOUNT_SCOPED_TOOLS or limits.names_an_account(tool_input)
    if scoped and not limits.account_ok(tool_input, config.get("agentic_account")):
        raise Denied("the call must name the Agentic account")

    if tool == fields.TOOL_CANCEL:
        require_live_trading(config)
        if not limits.cancel_ok(tool_input, session_state.load(event["session_id"]).get("order_ids")):
            raise Denied("the order to cancel was not seen in this session's Agentic account orders")
    elif tool == fields.TOOL_PLACE:
        check_order(event, tool_input, config, db, clock)


def deny(reason: str, event: Any, db: Callable[[], Any], now: datetime) -> int:
    print(reason, file=sys.stderr)
    try:
        tool_input = event.get("tool_input")
        denial = {
            **event,
            "hook_event_name": "GuardDenied",
            "reason": reason,
            "tool_input": tool_input if isinstance(tool_input, dict) else {},
        }
        log_tool_call.write_log(db(), denial, now)
    except Exception:
        log_tool_call.record_error("write guard denial")
    return 2


def main(
    stdin: Any = None,
    make_client: Callable[[], Any] = store.client,
    clock: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> int:
    event = None
    db = functools.cache(make_client)
    now = clock()
    try:
        event = json.load(stdin or sys.stdin)
        check(event, db, clock)
    except Denied as denied:
        return deny(str(denied), event, db, now)
    except Exception:
        log_tool_call.record_error("guard check failed")
        return deny(GUARD_ERROR, event, db, now)
    return 0


if __name__ == "__main__":
    try:
        code = main()
    except BaseException:
        print(GUARD_ERROR, file=sys.stderr)
        code = 2
    raise SystemExit(code)
