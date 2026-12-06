from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from lib import limits

NOW = datetime(2026, 11, 18, 15, 0, tzinfo=UTC)
ACCOUNT = "900000001"


def quotes(price="1.50", age_seconds=0):
    return {"AAPL": {"price": price, "ts": (NOW - timedelta(seconds=age_seconds)).isoformat()}}


def order(**overrides):
    base = {"symbol": "AAPL", "side": "buy", "type": "market"}
    return {key: value for key, value in {**base, **overrides}.items() if value is not None}


def test_dollar_orders_use_the_amount_without_a_quote():
    assert limits.notional(order(dollar_amount="1.25"), {}, NOW) == Decimal("1.25")


def test_market_share_orders_use_the_stored_quote():
    assert limits.notional(order(quantity="0.5"), quotes("3.00"), NOW) == Decimal("1.50")


@pytest.mark.parametrize(
    ("overrides", "quote", "expected"),
    [
        ({"type": "limit", "limit_price": "2.00"}, "1.50", "2.00"),
        ({"type": "limit", "limit_price": "1.00"}, "1.50", "1.50"),
        ({"type": "stop_market", "stop_price": "1.80"}, "1.50", "1.80"),
        ({"type": "stop_market", "stop_price": "1.20"}, "1.50", "1.50"),
        ({"type": "stop_limit", "limit_price": "1.70", "stop_price": "1.90"}, "1.50", "1.90"),
        ({"type": "stop_limit", "limit_price": "1.95", "stop_price": "1.90"}, "1.50", "1.95"),
        ({"type": "stop_limit", "limit_price": "1.10", "stop_price": "1.20"}, "1.50", "1.50"),
    ],
)
def test_priced_orders_use_the_highest_price(overrides, quote, expected):
    assert limits.notional(order(quantity="1", **overrides), quotes(quote), NOW) == Decimal(expected)


def test_a_quote_exactly_five_minutes_old_is_accepted():
    assert limits.notional(order(quantity="1"), quotes(age_seconds=300), NOW) == Decimal("1.50")


@pytest.mark.parametrize(
    ("tool_input", "stored"),
    [
        (order(quantity="1"), {}),
        (order(quantity="1"), quotes(age_seconds=301)),
        (order(quantity="1"), quotes(age_seconds=-1)),
        (order(quantity="1"), {"AAPL": {"price": "1.50"}}),
        (order(quantity="1"), {"AAPL": {"price": "1.50", "ts": "2026-11-18T15:00:00"}}),
        (order(quantity="1"), {"AAPL": {"price": "1.50", "ts": "not a time"}}),
        (order(quantity="1"), quotes("0")),
        (order(quantity="1"), quotes("NaN")),
        (order(quantity="1"), {"AAPL": "1.50"}),
        (order(type="limit", quantity="1", limit_price="1.00"), {}),
        (order(type="limit", quantity="0.5", limit_price="2.00"), quotes("2.00")),
        (order(type="stop_market", quantity="1.5", stop_price="1.00"), quotes()),
        (order(type="stop_limit", quantity="2.25", limit_price="1.00", stop_price="1.00"), quotes()),
        (order(), quotes()),
        (order(quantity="1", dollar_amount="1.00"), quotes()),
        (order(type="limit", dollar_amount="1.00", limit_price="1.00"), quotes()),
        (order(dollar_amount="1.00", limit_price="1.00"), quotes()),
        (order(quantity="1", stop_price="1.00"), quotes()),
        (order(type="limit", quantity="1"), quotes()),
        (order(type="stop_market", quantity="1"), quotes()),
        (order(type="stop_limit", quantity="1", limit_price="1.00"), quotes()),
        (order(type="trailing_stop", quantity="1"), quotes()),
        (order(type=["market"], quantity="1"), quotes()),
        (order(quantity="0"), quotes()),
        (order(quantity="-1"), quotes()),
        (order(quantity="NaN"), quotes()),
        (order(quantity="Infinity"), quotes()),
        (order(quantity="1e2"), quotes()),
        (order(quantity="1_000"), quotes()),
        (order(quantity=" 1"), quotes()),
        (order(quantity="١"), quotes()),
        (order(quantity=1), quotes()),
        (order(dollar_amount="0"), {}),
        (order(dollar_amount=1.0), {}),
    ],
)
def test_orders_that_cannot_be_priced_return_none(tool_input, stored):
    assert limits.notional(tool_input, stored, NOW) is None


def full_order(**overrides):
    return order(**{"account_number": ACCOUNT, "dollar_amount": "1.00", "time_in_force": "gfd", **overrides})


@pytest.mark.parametrize(
    "overrides",
    [
        {},
        {"market_hours": "regular_hours"},
        {"side": "sell", "dollar_amount": None, "quantity": "1"},
        {"time_in_force": None},
    ],
)
def test_supported_orders_have_a_valid_shape(overrides):
    assert limits.order_shape_ok(full_order(**overrides)) is True


@pytest.mark.parametrize(
    "overrides",
    [
        {"market_hours": "extended_hours"},
        {"market_hours": "all_day_hours"},
        {"side": "short"},
        {"symbol": ""},
        {"symbol": ["AAPL"]},
        {"tax_lots": []},
        {"unknown_field": "1"},
        {"time_in_force": "gtc"},
        {"time_in_force": "GFD"},
    ],
)
def test_unsupported_orders_have_an_invalid_shape(overrides):
    assert limits.order_shape_ok(full_order(**overrides)) is False


def review(**overrides):
    return {"symbol": "AAPL", "side": "buy", "type": "market", "dollar_amount": "1.00",
            "time_in_force": "gfd", "order_checks_clear": True, "ts": NOW.isoformat(),
            "account": limits.account_fingerprint(ACCOUNT), **overrides}  # fmt: skip


def test_identical_clear_review_matches_and_the_account_is_ignored():
    assert limits.review_matches(full_order(), [review()], NOW) is True


def test_any_matching_review_is_enough():
    assert limits.review_matches(full_order(), [review(symbol="MSFT"), review()], NOW) is True


@pytest.mark.parametrize(
    "reviews",
    [
        [],
        None,
        ["not a review"],
        [review(symbol="MSFT")],
        [review(side="sell")],
        [review(type="limit")],
        [review(dollar_amount="0.99")],
        [review(time_in_force="gtc")],
        [review(limit_price="1.00")],
        [review(order_checks_clear=False)],
        [{key: value for key, value in review().items() if key != "order_checks_clear"}],
        [review(ts=(NOW - timedelta(seconds=301)).isoformat())],
        [review(ts=(NOW + timedelta(seconds=1)).isoformat())],
        [review(ts="2026-11-18T15:00:00")],
        [{key: value for key, value in review().items() if key != "ts"}],
        [review(account=limits.account_fingerprint("900000002"))],
        [review(account=None)],
        [{key: value for key, value in review().items() if key != "account"}],
    ],
)
def test_other_reviews_do_not_match(reviews):
    assert limits.review_matches(full_order(), reviews, NOW) is False


def test_account_must_match_exactly():
    assert limits.account_ok({"account_number": ACCOUNT}, ACCOUNT) is True


@pytest.mark.parametrize(
    ("tool_input", "account"),
    [
        ({}, ACCOUNT),
        ({"account_number": "900000002"}, ACCOUNT),
        ({"account_number": int(ACCOUNT)}, ACCOUNT),
        ({"account_number": ""}, ""),
        ({"account_number": None}, None),
        ({"account_number": ACCOUNT, "rhs_account_number": "900000002"}, ACCOUNT),
    ],
)
def test_other_accounts_are_rejected(tool_input, account):
    assert limits.account_ok(tool_input, account) is False


@pytest.mark.parametrize(
    ("symbol", "allowed", "expected"),
    [("AAPL", [], True), ("AAPL", ["AAPL", "MSFT"], True), ("TSLA", ["AAPL"], False), ("aapl", ["AAPL"], False)],
)
def test_symbol_allowlist(symbol, allowed, expected):
    assert limits.symbol_allowed(symbol, allowed) is expected


def test_symbol_allowlist_must_be_a_list():
    with pytest.raises(ValueError):
        limits.symbol_allowed("AAPL", "AAPL")


@pytest.mark.parametrize(("value", "expected"), [(2, "2"), (1.5, "1.5")])
def test_order_limit_reads_console_numbers(value, expected):
    assert limits.max_order_usd(value) == Decimal(expected)


@pytest.mark.parametrize("value", [None, True, "2", 0, -1, float("nan"), float("inf")])
def test_invalid_order_limits_raise(value):
    with pytest.raises(ValueError):
        limits.max_order_usd(value)


@pytest.mark.parametrize(("value", "expected"), [(3, 3), (3.0, 3), (0, 0)])
def test_daily_limit_reads_console_numbers(value, expected):
    assert limits.max_orders_per_day(value) == expected


@pytest.mark.parametrize("value", [None, True, "3", -1, 2.5, float("nan"), float("inf")])
def test_invalid_daily_limits_raise(value):
    with pytest.raises(ValueError):
        limits.max_orders_per_day(value)


def test_a_review_exactly_five_minutes_old_matches():
    old = review(ts=(NOW - timedelta(seconds=300)).isoformat())
    assert limits.review_matches(full_order(), [old], NOW) is True


def test_matching_review_returns_the_first_match():
    assert limits.matching_review(full_order(), [review(symbol="MSFT"), review(), review()], NOW) == 1


def test_a_cancel_must_name_a_known_order():
    assert limits.cancel_ok({"account_number": ACCOUNT, "order_id": "o-1"}, ["o-1"]) is True


@pytest.mark.parametrize(
    ("tool_input", "known"),
    [
        ({"account_number": ACCOUNT, "order_id": "o-2"}, ["o-1"]),
        ({"account_number": ACCOUNT}, ["o-1"]),
        ({"account_number": ACCOUNT, "order_id": ["o-1"]}, ["o-1"]),
        ({"account_number": ACCOUNT, "order_id": "o-1"}, None),
        ({"account_number": ACCOUNT, "order_id": "o-1"}, {"o-1": True}),
        ({"account_number": ACCOUNT, "order_id": "o-1", "extra": "x"}, ["o-1"]),
    ],
)
def test_other_cancels_are_rejected(tool_input, known):
    assert limits.cancel_ok(tool_input, known) is False


def test_whole_shares_written_with_decimals_are_accepted_for_limit_orders():
    assert limits.notional(order(type="limit", quantity="1.0", limit_price="1.00"), quotes(), NOW) == Decimal("1.50")


def test_account_fingerprints_hide_the_account():
    fingerprint = limits.account_fingerprint(ACCOUNT)
    assert ACCOUNT not in fingerprint
    assert fingerprint == limits.account_fingerprint(ACCOUNT)
    assert fingerprint != limits.account_fingerprint("900000002")


@pytest.mark.parametrize("account", [None, "", 900000001])
def test_missing_accounts_have_no_fingerprint(account):
    assert limits.account_fingerprint(account) is None


def positions(quantity="1", age_seconds=0, symbol="AAPL"):
    return {symbol: {"quantity": quantity, "ts": (NOW - timedelta(seconds=age_seconds)).isoformat()}}


def sell(**overrides):
    return order(side="sell", **overrides)


@pytest.mark.parametrize(
    ("tool_input", "held", "expected"),
    [
        (sell(quantity="1"), positions("1"), True),
        (sell(quantity="1.000001"), positions("1"), False),
        (sell(dollar_amount="1.50"), positions("1"), False),
        (sell(quantity="1"), positions("1", age_seconds=1800), True),
        (sell(quantity="1"), positions("1", age_seconds=1801), False),
        (sell(quantity="1"), positions("1", age_seconds=-1), False),
        (sell(quantity="1"), positions("1", symbol="MSFT"), False),
        (sell(quantity="1"), {}, False),
        (sell(quantity="1"), None, False),
        (sell(quantity="1"), {"AAPL": {"quantity": "1"}}, False),
        (sell(quantity="1"), positions("0"), False),
        (sell(quantity="0"), positions("1"), False),
        (sell(quantity="x"), positions("1"), False),
    ],
)
def test_sells_must_fit_inside_the_recorded_position(tool_input, held, expected):
    assert limits.sell_within_position(tool_input, held, NOW) is expected


def test_dollar_sells_have_an_invalid_shape():
    assert limits.order_shape_ok(full_order(side="sell")) is False
    assert limits.order_shape_ok(full_order(side="sell", dollar_amount=None, quantity="1")) is True


def test_reducing_a_position_keeps_the_remainder_and_records_the_sale():
    state = {"positions": positions("1")}
    limits.reduce_position(state, sell(quantity="0.25"), NOW)
    assert state["positions"]["AAPL"]["quantity"] == "0.75"
    assert state["positions"]["AAPL"]["ts"] == NOW.isoformat()
    assert state["sold"] == {"AAPL": "0.25"}


def test_sales_add_up_across_sells():
    state = {"positions": positions("1"), "sold": {"AAPL": "0.1"}}
    limits.reduce_position(state, sell(quantity="0.25"), NOW)
    assert state["sold"] == {"AAPL": "0.35"}


def test_selling_the_whole_position_removes_it():
    state = {"positions": positions("0.5")}
    limits.reduce_position(state, sell(quantity="0.5"), NOW)
    assert state["positions"] == {}
    assert state["sold"] == {"AAPL": "0.5"}


@pytest.mark.parametrize(
    ("snapshot", "sold", "expected"),
    [
        (positions("1"), {"AAPL": "0.4"}, {"AAPL": "0.6"}),
        (positions("1"), {"AAPL": "1"}, {}),
        (positions("1"), {"AAPL": "2"}, {}),
        (positions("1"), {"MSFT": "1"}, {"AAPL": "1"}),
        (positions("1"), {}, {"AAPL": "1"}),
        (positions("1"), None, {"AAPL": "1"}),
        (positions("1"), {"AAPL": "x"}, {"AAPL": "1"}),
    ],
)
def test_new_snapshots_subtract_the_sessions_sales(snapshot, sold, expected):
    net = limits.net_positions(snapshot, sold)
    assert {symbol: entry["quantity"] for symbol, entry in net.items()} == expected
