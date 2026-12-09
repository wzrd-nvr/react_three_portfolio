import json
import re
import sys
import traceback
from collections.abc import Callable
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib import fields, limits, projectors, session_state, store
from lib.redact import REDACTED, redact, redact_text

ERROR_LOG = "hook_errors.log"
FIRESTORE_TIMEOUT_SECONDS = 10
MAX_TOOL_INPUT_BYTES = 50_000
MAX_TOOL_RESPONSE_BYTES = 800_000
# Robinhood account numbers are 9 or 12 digits. The lookarounds spare both sides of
# a decimal, such as a volume of 3400000000.00 or fractional seconds in a timestamp.
ACCOUNT_LIKE = re.compile(r"(?<!\d)(?<!\d\.)\d{9,12}(?!\d)(?!\.\d)")


def record_error(step: str) -> None:
    try:
        session_state.STATE_DIR.mkdir(parents=True, exist_ok=True)
        with open(session_state.STATE_DIR / ERROR_LOG, "a") as log:
            log.write(f"{datetime.now(UTC).isoformat()} {step}\n{traceback.format_exc()}\n")
    except Exception:
        pass


def dig(value: Any, path: tuple[str, ...]) -> Any:
    for key in path:
        value = value.get(key) if isinstance(value, dict) else None
    return value


def positive_price(text: Any) -> str | None:
    try:
        price = Decimal(str(text))
    except InvalidOperation:
        return None
    return str(text) if price.is_finite() and price > 0 else None


def captured_positions(payload: Any, now: datetime) -> dict[str, dict] | None:
    """Return held shares per symbol, or None when the response has no position list."""
    positions = dig(payload, fields.POSITIONS)
    if not isinstance(positions, list):
        return None
    held = {}
    for position in positions:
        symbol = dig(position, (fields.POSITION_SYMBOL,))
        quantity = sellable_shares(position)
        if isinstance(symbol, str) and symbol and quantity:
            held[symbol] = {"quantity": format(quantity, "f"), "ts": now.isoformat()}
    return held


def sellable_shares(position: Any) -> Decimal | None:
    """Shares held, lowered to what Robinhood reports as available when it reports that."""
    quantity = positive_price(dig(position, (fields.POSITION_QUANTITY,)))
    if quantity is None:
        return None
    shares = Decimal(quantity)
    if isinstance(position, dict) and fields.POSITION_AVAILABLE_FOR_SELLS in position:
        try:
            available = Decimal(str(position[fields.POSITION_AVAILABLE_FOR_SELLS]))
        except InvalidOperation:
            return None
        if not available.is_finite():
            return None
        shares = min(shares, available)
    return shares


def captured_quotes(payload: Any, now: datetime) -> dict[str, dict]:
    quotes = {}
    results = dig(payload, fields.QUOTE_RESULTS)
    for result in results if isinstance(results, list) else []:
        quote = dig(result, (fields.QUOTE,))
        symbol = dig(quote, (fields.QUOTE_SYMBOL,))
        if not symbol or dig(quote, (fields.QUOTE_STATE,)) != fields.QUOTE_STATE_ACTIVE:
            continue
        price = positive_price(quote.get(fields.QUOTE_ASK)) or positive_price(quote.get(fields.QUOTE_LAST_TRADE))
        if price:
            quotes[symbol] = {"price": price, "ts": now.isoformat()}
            # The guard prices orders with "price"; the public page values positions with these.
            for key, field in (("last", fields.QUOTE_LAST_TRADE), ("previous_close", fields.QUOTE_PREVIOUS_CLOSE)):
                if value := positive_price(quote.get(field)):
                    quotes[symbol][key] = value
    return quotes


def captured_review(tool_input: dict, payload: Any, now: datetime) -> dict | None:
    data = dig(payload, fields.REVIEW_DATA)
    if not isinstance(data, dict):
        return None
    review = {key: tool_input[key] for key in fields.ORDER_INPUT_FIELDS if key in tool_input}
    review["order_checks_clear"] = data.get(fields.REVIEW_ORDER_CHECKS) == {}
    review["account"] = limits.account_fingerprint(tool_input.get(fields.ACCOUNT_PARAM))
    review["ts"] = now.isoformat()
    return review


def captured_order_ids(tool: str, payload: Any) -> list[str]:
    if tool == fields.TOOL_PLACE:
        order_id = dig(payload, fields.PLACED_ORDER_ID)
        return [order_id] if isinstance(order_id, str) and order_id else []
    orders = dig(payload, fields.ORDERS)
    ids = (dig(order, (fields.ORDER_ID,)) for order in (orders if isinstance(orders, list) else []))
    return [order_id for order_id in ids if isinstance(order_id, str) and order_id]


def remember_order_ids(order_ids: list[str]) -> Callable[[dict], None]:
    def add(state: dict) -> None:
        known = state.setdefault("order_ids", [])
        known.extend(order_id for order_id in dict.fromkeys(order_ids) if order_id not in known)

    return add


def update_session_state(event: dict, now: datetime) -> None:
    if event.get("hook_event_name") != "PostToolUse":
        return
    tool = event["tool_name"].removeprefix(fields.TOOL_PREFIX)
    payload = fields.response_payload(event.get("tool_response"))
    if tool == fields.TOOL_QUOTES:
        quotes = captured_quotes(payload, now)
        if quotes:
            session_state.update(event["session_id"], lambda s: s.setdefault("quotes", {}).update(quotes))
    elif tool == fields.TOOL_REVIEW:
        review = captured_review(event.get("tool_input") or {}, payload, now)
        if review:
            session_state.update(event["session_id"], lambda s: s.setdefault("reviews", []).append(review))
    elif tool == fields.TOOL_POSITIONS:
        # Replace, not merge: a symbol missing from the latest list is no longer held.
        # Sales allowed earlier in the session come off again, in case they have not filled.
        positions = captured_positions(payload, now)
        if positions is not None:
            session_state.update(
                event["session_id"],
                lambda s: s.__setitem__("positions", limits.net_positions(positions, s.get("sold"))),
            )
    elif tool in (fields.TOOL_ORDERS, fields.TOOL_PLACE):
        # The guard only lets account-scoped calls through for the Agentic account,
        # so every order seen here belongs to it.
        order_ids = captured_order_ids(tool, payload)
        if order_ids:
            session_state.update(event["session_id"], remember_order_ids(order_ids))


def mask_text(text: str, secret: str | None) -> str:
    text = redact_text(text)
    if secret:
        text = text.replace(secret, REDACTED)
    return ACCOUNT_LIKE.sub(REDACTED, text)


def mask(value: Any, secret: str | None) -> Any:
    if isinstance(value, dict):
        return {mask(key, secret): mask(item, secret) for key, item in value.items()}
    if isinstance(value, list):
        return [mask(item, secret) for item in value]
    if isinstance(value, int) and not isinstance(value, bool):
        return REDACTED if mask_text(str(value), secret) != str(value) else value
    return mask_text(value, secret) if isinstance(value, str) else value


def account_text(account: Any) -> str | None:
    return str(account) if isinstance(account, (str, int)) and not isinstance(account, bool) else None


def log_entry(event: dict, now: datetime) -> dict:
    name = event["hook_event_name"]
    tool_input = event.get("tool_input") or {}
    account = account_text(tool_input.get(fields.ACCOUNT_PARAM))
    result = event.get("error") if name == "PostToolUseFailure" else event.get("tool_response")
    clean_input, input_cut = store.truncate(mask(redact(tool_input), account), MAX_TOOL_INPUT_BYTES)
    clean_result, result_cut = store.truncate(
        mask(redact(fields.response_payload(result)), account), MAX_TOOL_RESPONSE_BYTES
    )
    return {
        "run_id": store.run_id(),
        "session_id": event.get("session_id"),
        "ts": now,
        "event": name,
        "tool_name": event["tool_name"],
        "deny_reason": mask(event.get("reason"), account),
        "tool_input": store.firestore_safe(clean_input),
        "tool_response": store.firestore_safe(clean_result),
        "truncated": input_cut or result_cut,
        "duration_ms": event.get("duration_ms"),
    }


def write_log(db: Any, event: dict, now: datetime) -> None:
    db.collection("mcp_logs").document(event["tool_use_id"]).set(
        log_entry(event, now), retry=None, timeout=FIRESTORE_TIMEOUT_SECONDS
    )


def mark_robinhood_ok(db: Any, event: dict) -> None:
    run = store.run_id()
    if run and event.get("hook_event_name") == "PostToolUse":
        db.collection("runs").document(run).set(
            {"rh_ok": True}, merge=True, retry=None, timeout=FIRESTORE_TIMEOUT_SECONDS
        )


def publish(db: Any, event: dict, now: datetime) -> None:
    """Merge the public documents projected from a successful call into Firestore."""
    tool = event["tool_name"].removeprefix(fields.TOOL_PREFIX)
    if event.get("hook_event_name") != "PostToolUse" or tool not in projectors.PROJECTORS:
        return
    config = store.current_config(tool, lambda: db)
    quotes = session_state.load(event["session_id"]).get("quotes", {}) if tool == "get_equity_positions" else {}
    documents = projectors.project(
        event["tool_name"], event.get("tool_input") or {}, event.get("tool_response"),
        config.get("agentic_account"), now, run_id=store.run_id(), quotes=quotes,
        starting_equity=config.get("starting_equity_usd"),
    )  # fmt: skip
    if not documents:
        return
    # One batch, so a failure never leaves the snapshot and the daily history out of step.
    batch = db.batch()
    for path, data in documents:
        collection, doc_id = path.split("/")
        batch.set(db.collection(collection).document(doc_id), data, merge=True)
    batch.commit(retry=None, timeout=FIRESTORE_TIMEOUT_SECONDS)


def main(stdin: Any = None, make_client: Callable[[], Any] = store.client) -> int:
    try:
        event = json.load(stdin or sys.stdin)
        if not event["tool_name"].startswith(fields.TOOL_PREFIX):
            return 0
    except Exception:
        record_error("read hook input")
        return 0

    now = datetime.now(UTC)
    # Local state comes first: the guard needs it even when Firestore is slow or down.
    try:
        update_session_state(event, now)
    except Exception:
        record_error("update session state")
    try:
        db = make_client()
    except Exception:
        record_error("create Firestore client")
        return 0
    try:
        write_log(db, event, now)
    except Exception:
        record_error("write mcp_logs")
    try:
        mark_robinhood_ok(db, event)
    except Exception:
        record_error("mark rh_ok")
    try:
        publish(db, event, now)
    except Exception:
        record_error("publish public documents")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
