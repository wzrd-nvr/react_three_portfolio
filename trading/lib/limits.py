import hashlib
import math
import re
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from lib import fields

MAX_STATE_AGE = timedelta(minutes=5)
# Positions change only through this run's own orders, which reduce_position tracks,
# so they may be older than quotes. The run itself is capped at ten minutes.
MAX_POSITION_AGE = timedelta(minutes=30)
PLAIN_DECIMAL = re.compile(r"[0-9]+(\.[0-9]+)?")
ORDER_KEYS = frozenset({fields.ACCOUNT_PARAM, *fields.ORDER_INPUT_FIELDS})
PRICE_FIELDS = (fields.ORDER_LIMIT_PRICE, fields.ORDER_STOP_PRICE)
PRICES_BY_ORDER_TYPE = {
    fields.ORDER_TYPE_MARKET: (),
    fields.ORDER_TYPE_LIMIT: (fields.ORDER_LIMIT_PRICE,),
    fields.ORDER_TYPE_STOP_MARKET: (fields.ORDER_STOP_PRICE,),
    fields.ORDER_TYPE_STOP_LIMIT: (fields.ORDER_LIMIT_PRICE, fields.ORDER_STOP_PRICE),
}


def positive_decimal(value: Any) -> Decimal | None:
    if not isinstance(value, str) or not PLAIN_DECIMAL.fullmatch(value):
        return None
    number = Decimal(value)
    return number if number > 0 else None


def recent(timestamp: Any, now: datetime, max_age: timedelta = MAX_STATE_AGE) -> bool:
    try:
        age = now - datetime.fromisoformat(timestamp)
    except (TypeError, ValueError):
        return False
    return timedelta(0) <= age <= max_age


def fresh_quote_price(quote: Any, now: datetime) -> Decimal | None:
    if not isinstance(quote, dict) or not recent(quote.get("ts"), now):
        return None
    return positive_decimal(quote.get("price"))


def held_shares(positions: Any, symbol: Any, now: datetime) -> Decimal | None:
    position = positions.get(symbol) if isinstance(positions, dict) and isinstance(symbol, str) else None
    if not isinstance(position, dict) or not recent(position.get("ts"), now, MAX_POSITION_AGE):
        return None
    return positive_decimal(position.get("quantity"))


def sell_within_position(tool_input: dict, positions: Any, now: datetime) -> bool:
    held = held_shares(positions, tool_input.get(fields.ORDER_SYMBOL), now)
    sold = positive_decimal(tool_input.get(fields.ORDER_QUANTITY))
    return held is not None and sold is not None and sold <= held


def reduce_position(state: dict, tool_input: dict, now: datetime) -> None:
    """Take an allowed sell out of the recorded position and add it to the session's sales.

    A later positions snapshot can still show shares whose sale has not filled, so
    net_positions subtracts the sales again whenever a new snapshot is stored.
    """
    symbol = tool_input[fields.ORDER_SYMBOL]
    shares = positive_decimal(tool_input[fields.ORDER_QUANTITY])
    positions = state["positions"]
    remaining = held_shares(positions, symbol, now) - shares
    if remaining > 0:
        positions[symbol] = {**positions[symbol], "quantity": format(remaining, "f")}
    else:
        del positions[symbol]
    sold = state.setdefault("sold", {})
    sold[symbol] = format(Decimal(sold.get(symbol, "0")) + shares, "f")


def net_positions(snapshot: dict, sold: Any) -> dict:
    """Subtract this session's allowed sales from a broker snapshot of held shares."""
    net = {}
    for symbol, entry in snapshot.items():
        already_sold = positive_decimal(sold.get(symbol)) if isinstance(sold, dict) else None
        remaining = Decimal(entry["quantity"]) - (already_sold or 0)
        if remaining > 0:
            net[symbol] = {**entry, "quantity": format(remaining, "f")}
    return net


def notional(tool_input: dict, quotes: dict, now: datetime) -> Decimal | None:
    """Return the most an order can cost, or None when it cannot be priced safely."""
    order_type = tool_input.get(fields.ORDER_TYPE)
    if not isinstance(order_type, str) or order_type not in PRICES_BY_ORDER_TYPE:
        return None
    required = PRICES_BY_ORDER_TYPE[order_type]
    if any(field not in required and field in tool_input for field in PRICE_FIELDS):
        return None

    quantity = tool_input.get(fields.ORDER_QUANTITY)
    dollars = tool_input.get(fields.ORDER_DOLLAR_AMOUNT)
    if (quantity is None) == (dollars is None):
        return None
    if dollars is not None:
        return positive_decimal(dollars) if order_type == fields.ORDER_TYPE_MARKET else None

    shares = positive_decimal(quantity)
    quote = fresh_quote_price(quotes.get(tool_input.get(fields.ORDER_SYMBOL)), now)
    prices = [positive_decimal(tool_input.get(field)) for field in required]
    if shares is None or quote is None or None in prices:
        return None
    if required and shares != shares.to_integral_value():
        return None
    return shares * max([quote, *prices])


def order_shape_ok(tool_input: dict) -> bool:
    symbol = tool_input.get(fields.ORDER_SYMBOL)
    side = tool_input.get(fields.ORDER_SIDE)
    return (
        set(tool_input) <= ORDER_KEYS
        and isinstance(symbol, str)
        and bool(symbol)
        and isinstance(side, str)
        and side in fields.ORDER_SIDES
        and tool_input.get(fields.ORDER_MARKET_HOURS, fields.MARKET_HOURS_REGULAR) == fields.MARKET_HOURS_REGULAR
        and tool_input.get(fields.ORDER_TIME_IN_FORCE, fields.TIME_IN_FORCE_DAY) == fields.TIME_IN_FORCE_DAY
        # A dollar sell's share count depends on the fill price, so sells must give quantity.
        and not (side == "sell" and fields.ORDER_DOLLAR_AMOUNT in tool_input)
    )


def account_fingerprint(account: Any) -> str | None:
    """Binds a review to its account without writing the account number to session state."""
    return hashlib.sha256(account.encode()).hexdigest() if isinstance(account, str) and account else None


def matching_review(tool_input: dict, reviews: Any, now: datetime) -> int | None:
    """Return the index of a recent clear review with identical order fields."""
    if not isinstance(reviews, list):
        return None
    for index, review in enumerate(reviews):
        if (
            isinstance(review, dict)
            and review.get("order_checks_clear") is True
            and recent(review.get("ts"), now)
            and review.get("account") == account_fingerprint(tool_input.get(fields.ACCOUNT_PARAM))
            and all(review.get(key) == tool_input.get(key) for key in fields.ORDER_INPUT_FIELDS)
        ):
            return index
    return None


def review_matches(tool_input: dict, reviews: Any, now: datetime) -> bool:
    return matching_review(tool_input, reviews, now) is not None


def cancel_ok(tool_input: dict, known_order_ids: Any) -> bool:
    order_id = tool_input.get(fields.CANCEL_ORDER_ID)
    return (
        set(tool_input) <= {fields.ACCOUNT_PARAM, fields.CANCEL_ORDER_ID}
        and isinstance(order_id, str)
        and isinstance(known_order_ids, list)
        and order_id in known_order_ids
    )


def names_an_account(tool_input: dict) -> bool:
    return any("account" in key.lower() for key in tool_input)


def account_ok(tool_input: dict, agentic_account: Any) -> bool:
    if not isinstance(agentic_account, str) or not agentic_account:
        return False
    others = {key: value for key, value in tool_input.items() if key != fields.ACCOUNT_PARAM}
    return tool_input.get(fields.ACCOUNT_PARAM) == agentic_account and not names_an_account(others)


def symbol_allowed(symbol: str, allowed_symbols: Any) -> bool:
    if not isinstance(allowed_symbols, list):
        raise ValueError("allowed_symbols must be a list")
    return not allowed_symbols or symbol in allowed_symbols


def max_order_usd(value: Any) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
        raise ValueError("max_order_usd must be a positive number")
    return Decimal(str(value))


def max_orders_per_day(value: Any) -> int:
    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not math.isfinite(value)
        or value < 0
        or int(value) != value
    ):
        raise ValueError("max_orders_per_day must be a whole number")
    return int(value)
