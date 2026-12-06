"""Build public_* documents from Robinhood responses by explicit field allowlist.

Nothing from a response is copied wholesale, so account numbers and other private
fields cannot reach a public document. Every projector runs only for calls that
name the Agentic account, and only when the response names no other account.
"""

import math
import re
from collections.abc import Callable
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Any

from lib import fields, order_counter

SAFE_DOC_ID = re.compile(r"[A-Za-z0-9_-]{1,128}")
NUMBER = re.compile(r"-?[0-9]+(\.[0-9]+)?")
SNAPSHOT = "public_snapshot/current"


def dig(value: Any, path: tuple[str, ...]) -> Any:
    for key in path:
        value = value.get(key) if isinstance(value, dict) else None
    return value


def decimal(value: Any) -> Decimal | None:
    if isinstance(value, dict):
        value = value.get(fields.MONEY_AMOUNT)
    if not isinstance(value, str) or not NUMBER.fullmatch(value):
        return None
    try:
        return Decimal(value)
    except InvalidOperation:
        return None


def number(value: Any) -> float | None:
    parsed = decimal(value)
    return float(parsed) if parsed is not None else None


def timestamp(value: Any) -> datetime | None:
    try:
        parsed = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed.tzinfo else None


def text(value: Any) -> str | None:
    return value if isinstance(value, str) and value else None


def same_account(value: str, account: str) -> bool:
    """Accept the account number itself or a URL whose path names it."""
    return value == account or account in value.split("/")


def names_another_account(value: Any, account: str) -> bool:
    if isinstance(value, dict):
        return any(
            (key in fields.RESPONSE_ACCOUNT_KEYS and isinstance(item, str) and item and not same_account(item, account))
            or names_another_account(item, account)
            for key, item in value.items()
        )
    if isinstance(value, list):
        return any(names_another_account(item, account) for item in value)
    return False


def starting_amount(value: Any) -> Decimal | None:
    """Read the owner's starting equity from control/config, which stores console numbers."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
        return None
    return Decimal(str(value))


def project_portfolio(payload: Any, now: datetime, starting_equity: Any, **_: Any) -> list[tuple[str, dict]]:
    portfolio = dig(payload, fields.PORTFOLIO)
    total = decimal(dig(portfolio, (fields.PORTFOLIO_TOTAL_VALUE,)))
    if total is None:
        return []
    equity = float(total)
    start = starting_amount(starting_equity)
    gain = total - start if start is not None else None
    day = order_counter.et_date(now)
    snapshot = {
        "updated_at": now,
        "equity_usd": equity,
        "cash_usd": number(dig(portfolio, (fields.PORTFOLIO_CASH,))),
        "buying_power_usd": number(dig(portfolio, fields.PORTFOLIO_BUYING_POWER)),
        "total_return_usd": float(gain) if gain is not None else None,
        "total_return_pct": float(gain / start * 100) if gain is not None else None,
    }
    return [(SNAPSHOT, snapshot), (f"public_equity_history/{day}", {"date": day, "equity_usd": equity, "updated_at": now})]


def market_price(quote: Any) -> Decimal | None:
    last = decimal(dig(quote, ("last",)))
    return last if last is not None else decimal(dig(quote, ("price",)))


def day_change(positions: list, quotes: dict) -> float | None:
    """Sum each position's last-trade move since the previous close, or None if any is unknown."""
    change = Decimal(0)
    for position in positions:
        quote = quotes.get(position["symbol"])
        price, previous = decimal(dig(quote, ("last",))), decimal(dig(quote, ("previous_close",)))
        if price is None or previous is None:
            return None
        change += Decimal(str(position["quantity"])) * (price - previous)
    return float(change)


def public_position(position: Any, quotes: dict) -> dict | None:
    symbol = text(dig(position, (fields.POSITION_SYMBOL,)))
    quantity = decimal(dig(position, (fields.POSITION_QUANTITY,)))
    if symbol is None or quantity is None:
        return None
    cost = decimal(dig(position, (fields.POSITION_AVG_COST,)))
    price = market_price(quotes.get(symbol))
    value = quantity * price if price is not None else None
    gain = value - quantity * cost if value is not None and cost is not None else None
    basis = quantity * cost if cost is not None else None
    return {
        "symbol": symbol,
        "quantity": float(quantity),
        "avg_cost_usd": float(cost) if cost is not None else None,
        "market_value_usd": float(value) if value is not None else None,
        "unrealized_pl_usd": float(gain) if gain is not None else None,
        "unrealized_pl_pct": float(gain / basis * 100) if gain is not None and basis else None,
    }


def project_positions(payload: Any, now: datetime, quotes: dict, **_: Any) -> list[tuple[str, dict]]:
    positions = dig(payload, fields.POSITIONS)
    if not isinstance(positions, list):
        return []
    public = [doc for doc in (public_position(position, quotes) for position in positions) if doc]
    return [(SNAPSHOT, {"updated_at": now, "positions": public, "day_change_usd": day_change(public, quotes)})]


def public_trade(order: Any) -> tuple[str, dict] | None:
    order_id = dig(order, (fields.ORDER_ID,))
    if not isinstance(order_id, str) or not SAFE_DOC_ID.fullmatch(order_id):
        return None
    state = text(dig(order, (fields.ORDER_STATE,)))
    filled = decimal(dig(order, (fields.ORDER_CUMULATIVE_QUANTITY,)))
    quantity = filled if filled else decimal(dig(order, (fields.ORDER_QUANTITY,)))
    updated_at = timestamp(dig(order, (fields.ORDER_LAST_TRANSACTION_AT,)))
    return f"public_trades/{order_id}", {
        "symbol": text(dig(order, (fields.ORDER_SYMBOL,))),
        "side": text(dig(order, (fields.ORDER_SIDE,))),
        "order_type": text(dig(order, (fields.ORDER_TYPE,))),
        "notional_usd": number(dig(order, (fields.ORDER_DOLLAR_BASED_AMOUNT,))),
        "quantity": float(quantity) if quantity is not None else None,
        "avg_fill_price_usd": number(dig(order, (fields.ORDER_AVERAGE_PRICE,))),
        "state": state,
        "submitted_at": timestamp(dig(order, (fields.ORDER_CREATED_AT,))),
        "updated_at": updated_at,
        "filled_at": updated_at if state == fields.ORDER_STATE_FILLED else None,
    }


def project_orders(payload: Any, **_: Any) -> list[tuple[str, dict]]:
    orders = dig(payload, fields.ORDERS)
    return [trade for trade in map(public_trade, orders if isinstance(orders, list) else []) if trade]


def project_place(payload: Any, now: datetime, tool_input: dict, run_id: str | None, **_: Any) -> list[tuple[str, dict]]:
    order_id = dig(payload, fields.PLACED_ORDER_ID)
    if not isinstance(order_id, str) or not SAFE_DOC_ID.fullmatch(order_id):
        return []
    return [(f"public_trades/{order_id}", {
        "symbol": text(tool_input.get(fields.ORDER_SYMBOL)),
        "side": text(tool_input.get(fields.ORDER_SIDE)),
        "order_type": text(tool_input.get(fields.ORDER_TYPE)),
        "notional_usd": number(tool_input.get(fields.ORDER_DOLLAR_AMOUNT)),
        "quantity": number(tool_input.get(fields.ORDER_QUANTITY)),
        "avg_fill_price_usd": None,
        "state": text(dig(payload, fields.PLACED_ORDER_STATE)),
        "submitted_at": now,
        "updated_at": now,
        "filled_at": None,
        "run_id": run_id,
    })]  # fmt: skip


def project_cancel(payload: Any, now: datetime, tool_input: dict, **_: Any) -> list[tuple[str, dict]]:
    order_id = tool_input.get(fields.CANCEL_ORDER_ID)
    state = text(dig(payload, fields.CANCELLED_ORDER_STATE))
    if not isinstance(order_id, str) or not SAFE_DOC_ID.fullmatch(order_id) or state is None:
        return []
    return [(f"public_trades/{order_id}", {"state": state, "updated_at": now})]


PROJECTORS: dict[str, Callable[..., list[tuple[str, dict]]]] = {
    "get_portfolio": project_portfolio,
    "get_equity_positions": project_positions,
    fields.TOOL_ORDERS: project_orders,
    fields.TOOL_PLACE: project_place,
    fields.TOOL_CANCEL: project_cancel,
}


def project(
    tool_name: str,
    tool_input: dict,
    tool_response: Any,
    agentic_account: str,
    now: datetime,
    run_id: str | None = None,
    quotes: dict | None = None,
    starting_equity: Any = None,
) -> list[tuple[str, dict]]:
    """Return (document path, data) pairs to merge into Firestore, or [] when nothing may be published."""
    projector = PROJECTORS.get(tool_name.removeprefix(fields.TOOL_PREFIX))
    if projector is None or not isinstance(agentic_account, str) or not agentic_account:
        return []
    if not isinstance(tool_input, dict) or tool_input.get(fields.ACCOUNT_PARAM) != agentic_account:
        return []
    payload = fields.response_payload(tool_response)
    if not isinstance(payload, dict) or names_another_account(payload, agentic_account):
        return []
    return projector(
        payload=payload, now=now, tool_input=tool_input, run_id=run_id,
        quotes=quotes or {}, starting_equity=starting_equity,
    )  # fmt: skip
