import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from lib import projectors

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
NOW = datetime(2026, 11, 18, 3, 0, tzinfo=UTC)
ACCOUNT = "900000001"
OTHER_ACCOUNT = "900000002"
SNAPSHOT_KEYS = {"updated_at", "equity_usd", "cash_usd", "buying_power_usd", "total_return_usd", "total_return_pct"}
POSITION_KEYS = {"symbol", "quantity", "avg_cost_usd", "market_value_usd", "unrealized_pl_usd", "unrealized_pl_pct"}
TRADE_KEYS = {
    "symbol", "side", "order_type", "notional_usd", "quantity", "avg_fill_price_usd",
    "state", "submitted_at", "updated_at", "filled_at",
}  # fmt: skip


def fixture(name):
    return (FIXTURES / f"{name}.json").read_text()


def project(tool, response, tool_input=None, **options):
    tool_input = {"account_number": ACCOUNT} if tool_input is None else tool_input
    return projectors.project(f"mcp__robinhood__{tool}", tool_input, response, ACCOUNT, NOW, **options)


def order_payload(**overrides):
    order = {
        "id": "8c1f2a3b-0000-4000-8000-000000000001", "symbol": "AAPL", "side": "buy", "type": "market",
        "state": "filled", "quantity": "0.002853", "cumulative_quantity": "0.002853",
        "dollar_based_amount": "1.00", "average_price": "350.44",
        "created_at": "2026-11-18T15:01:02.123456Z", "last_transaction_at": "2026-11-18T15:01:03Z",
        "account_number": ACCOUNT, "ref_id": "secret-ref",
    }  # fmt: skip
    return {**order, **overrides}


def orders_response(*orders):
    return json.dumps({"data": {"orders": list(orders)}, "guide": "text"})


def test_portfolio_fixture_fills_the_snapshot_and_todays_equity():
    docs = dict(project("get_portfolio", fixture("get_portfolio")))
    assert docs["public_snapshot/current"] == {
        "updated_at": NOW, "equity_usd": 15.0, "cash_usd": 15.0, "buying_power_usd": 15.0,
        "total_return_usd": None, "total_return_pct": None,
    }  # fmt: skip
    assert docs["public_equity_history/2026-11-17"] == {"date": "2026-11-17", "equity_usd": 15.0, "updated_at": NOW}
    assert set(docs) == {"public_snapshot/current", "public_equity_history/2026-11-17"}


def test_empty_positions_fixture_clears_the_positions():
    assert project("get_equity_positions", fixture("get_equity_positions")) == [
        ("public_snapshot/current", {"updated_at": NOW, "positions": [], "day_change_usd": 0.0})
    ]


def positions_response(*positions):
    return json.dumps({"data": {"positions": list(positions)}})


def test_positions_are_valued_with_a_session_quote():
    position = {"symbol": "AAPL", "quantity": "0.01", "average_buy_price": "300.00", "account_number": ACCOUNT}
    [(path, doc)] = project("get_equity_positions", positions_response(position), quotes={"AAPL": {"price": "330.00"}})
    assert path == "public_snapshot/current"
    assert doc["positions"] == [{
        "symbol": "AAPL", "quantity": 0.01, "avg_cost_usd": 300.0,
        "market_value_usd": 3.3, "unrealized_pl_usd": 0.3, "unrealized_pl_pct": 10.0,
    }]  # fmt: skip


def test_positions_without_a_quote_have_no_market_values():
    position = {"symbol": "MSFT", "quantity": "2", "average_buy_price": "1.50"}
    [(_, doc)] = project("get_equity_positions", positions_response(position))
    assert doc["positions"] == [{
        "symbol": "MSFT", "quantity": 2.0, "avg_cost_usd": 1.5,
        "market_value_usd": None, "unrealized_pl_usd": None, "unrealized_pl_pct": None,
    }]  # fmt: skip


def test_unusable_positions_are_skipped():
    positions = [{"symbol": "", "quantity": "1"}, {"symbol": "AAPL", "quantity": "lots"}, "AAPL", {"quantity": "1"}]
    [(_, doc)] = project("get_equity_positions", positions_response(*positions))
    assert doc["positions"] == []


def test_orders_become_trades_with_only_allowlisted_fields():
    [(path, doc)] = project("get_equity_orders", orders_response(order_payload()))
    assert path == "public_trades/8c1f2a3b-0000-4000-8000-000000000001"
    assert set(doc) == TRADE_KEYS
    assert doc == {
        "symbol": "AAPL", "side": "buy", "order_type": "market", "notional_usd": 1.0,
        "quantity": 0.002853, "avg_fill_price_usd": 350.44, "state": "filled",
        "submitted_at": datetime(2026, 11, 18, 15, 1, 2, 123456, tzinfo=UTC),
        "updated_at": datetime(2026, 11, 18, 15, 1, 3, tzinfo=UTC),
        "filled_at": datetime(2026, 11, 18, 15, 1, 3, tzinfo=UTC),
    }  # fmt: skip


def test_open_orders_have_no_fill_time_and_fall_back_to_the_ordered_quantity():
    order = order_payload(state="queued", cumulative_quantity="0", average_price=None, dollar_based_amount=None)
    [(_, doc)] = project("get_equity_orders", orders_response(order))
    assert doc["filled_at"] is None
    assert doc["quantity"] == 0.002853
    assert doc["avg_fill_price_usd"] is None
    assert doc["notional_usd"] is None


def test_dollar_amounts_given_as_objects_are_read():
    order = order_payload(dollar_based_amount={"amount": "2.50", "currency_code": "USD"})
    [(_, doc)] = project("get_equity_orders", orders_response(order))
    assert doc["notional_usd"] == 2.5


@pytest.mark.parametrize("order_id", ["", "a/b", "../x", 7, None, "x" * 200])
def test_orders_with_unsafe_ids_are_skipped(order_id):
    assert project("get_equity_orders", orders_response(order_payload(id=order_id))) == []


def test_an_empty_order_list_writes_nothing():
    assert project("get_equity_orders", fixture("get_equity_orders")) == []


def place_input(**overrides):
    return {
        "account_number": ACCOUNT, "symbol": "AAPL", "side": "buy", "type": "market",
        "dollar_amount": "1.00", "time_in_force": "gfd", **overrides,
    }  # fmt: skip


def test_a_placed_order_records_the_run():
    response = json.dumps({"data": {"id": "o-1", "state": "queued", "account_number": ACCOUNT}})
    [(path, doc)] = project("place_equity_order", response, place_input(), run_id="run-1")
    assert path == "public_trades/o-1"
    assert doc == {
        "symbol": "AAPL", "side": "buy", "order_type": "market", "notional_usd": 1.0, "quantity": None,
        "avg_fill_price_usd": None, "state": "queued", "submitted_at": NOW, "updated_at": NOW,
        "filled_at": None, "run_id": "run-1",
    }  # fmt: skip


def test_a_placed_order_without_an_id_writes_nothing():
    assert project("place_equity_order", json.dumps({"data": {"state": "queued"}}), place_input()) == []


def test_a_cancel_updates_the_trade_state():
    response = json.dumps({"data": {"state": "cancelled"}})
    assert project("cancel_equity_order", response, {"account_number": ACCOUNT, "order_id": "o-1"}) == [
        ("public_trades/o-1", {"state": "cancelled", "updated_at": NOW})
    ]


def test_a_cancel_without_a_state_writes_nothing():
    assert project("cancel_equity_order", json.dumps({"data": {}}), {"account_number": ACCOUNT, "order_id": "o-1"}) == []


CASES = [
    ("get_portfolio", fixture("get_portfolio")),
    ("get_equity_positions", fixture("get_equity_positions")),
    ("get_equity_orders", orders_response(order_payload())),
    ("place_equity_order", json.dumps({"data": {"id": "o-1", "state": "queued"}})),
    ("cancel_equity_order", json.dumps({"data": {"state": "cancelled"}})),
]


def case_input(tool, account):
    base = {"order_id": "o-1"} if tool == "cancel_equity_order" else place_input() if tool == "place_equity_order" else {}
    return {**base, "account_number": account} if account is not None else {k: v for k, v in base.items() if k != "account_number"}


@pytest.mark.parametrize(("tool", "response"), CASES)
def test_every_projector_writes_for_the_agentic_account(tool, response):
    assert project(tool, response, case_input(tool, ACCOUNT))


@pytest.mark.parametrize(("tool", "response"), CASES)
@pytest.mark.parametrize("account", [OTHER_ACCOUNT, None, "", int(ACCOUNT)])
def test_other_or_missing_accounts_write_nothing(tool, response, account):
    assert project(tool, response, case_input(tool, account)) == []


@pytest.mark.parametrize(("tool", "response"), CASES)
def test_an_empty_configured_account_writes_nothing(tool, response):
    tool_input = case_input(tool, "")
    assert projectors.project(f"mcp__robinhood__{tool}", tool_input, response, "", NOW) == []


@pytest.mark.parametrize("key", ["account_number", "rhs_account_number", "account"])
def test_a_response_naming_another_account_writes_nothing(key):
    portfolio = json.loads(fixture("get_portfolio"))
    portfolio["data"][key] = OTHER_ACCOUNT
    assert project("get_portfolio", json.dumps(portfolio)) == []
    assert project("get_equity_orders", orders_response(order_payload(**{key: OTHER_ACCOUNT}))) == []


def test_an_account_url_for_the_agentic_account_is_accepted():
    order = order_payload(account=f"https://api.robinhood.com/accounts/{ACCOUNT}/")
    assert project("get_equity_orders", orders_response(order))


def test_the_non_agentic_accounts_fixture_writes_nothing():
    accounts = json.loads(fixture("get_accounts"))["data"]["accounts"]
    other = next(a["account_number"] for a in accounts if not a["agentic_allowed"])
    portfolio = json.loads(fixture("get_portfolio"))
    assert projectors.project(
        "mcp__robinhood__get_portfolio", {"account_number": other}, json.dumps(portfolio), ACCOUNT, NOW
    ) == []


@pytest.mark.parametrize("tool", ["get_accounts", "get_equity_quotes", "review_equity_order", "get_realized_pnl"])
def test_other_tools_write_nothing(tool):
    assert project(tool, fixture(tool) if tool != "review_equity_order" else "{}") == []


@pytest.mark.parametrize("response", [None, "not json", "[]", json.dumps({"data": None}), json.dumps({"data": {"total_value": "x"}})])
def test_unusable_portfolio_responses_write_nothing(response):
    assert project("get_portfolio", response) == []


def test_output_never_carries_unlisted_keys():
    allowed = SNAPSHOT_KEYS | {"positions", "day_change_usd", "date", "run_id"} | TRADE_KEYS
    for tool, response in CASES:
        for _, doc in project(tool, response, case_input(tool, ACCOUNT), run_id="r", quotes={"AAPL": {"price": "1"}}):
            assert set(doc) <= allowed
            assert ACCOUNT not in json.dumps(doc, default=str)


@pytest.mark.parametrize("value", [f"1{ACCOUNT}", f"{ACCOUNT}0", f"https://api.robinhood.com/accounts/1{ACCOUNT}/"])
def test_account_values_that_only_contain_the_agentic_account_are_foreign(value):
    assert project("get_equity_orders", orders_response(order_payload(account=value))) == []


def test_times_without_a_timezone_are_dropped():
    order = order_payload(created_at="2026-11-18T15:01:02", last_transaction_at="not a time")
    [(_, doc)] = project("get_equity_orders", orders_response(order))
    assert doc["submitted_at"] is None
    assert doc["updated_at"] is None
    assert doc["filled_at"] is None


def test_a_zero_cost_position_has_no_percentage():
    position = {"symbol": "AAPL", "quantity": "1", "average_buy_price": "0"}
    [(_, doc)] = project("get_equity_positions", positions_response(position), quotes={"AAPL": {"price": "2.00"}})
    assert doc["positions"][0]["unrealized_pl_usd"] == 2.0
    assert doc["positions"][0]["unrealized_pl_pct"] is None


@pytest.mark.parametrize(("start", "gain", "percent"), [(12, 3.0, 25.0), (20.0, -5.0, -25.0), (15, 0.0, 0.0)])
def test_total_return_is_measured_from_the_starting_equity(start, gain, percent):
    docs = dict(project("get_portfolio", fixture("get_portfolio"), starting_equity=start))
    assert docs["public_snapshot/current"]["total_return_usd"] == gain
    assert docs["public_snapshot/current"]["total_return_pct"] == percent


@pytest.mark.parametrize("start", [None, 0, -5, True, "15", float("nan"), float("inf")])
def test_an_unusable_starting_equity_leaves_the_return_empty(start):
    docs = dict(project("get_portfolio", fixture("get_portfolio"), starting_equity=start))
    assert docs["public_snapshot/current"]["total_return_usd"] is None
    assert docs["public_snapshot/current"]["total_return_pct"] is None
    assert docs["public_snapshot/current"]["equity_usd"] == 15.0


def held(symbol, quantity):
    return {"symbol": symbol, "quantity": quantity, "average_buy_price": "1.00"}


def test_day_change_sums_each_position_since_the_previous_close():
    quotes = {
        "AAPL": {"price": "9.99", "last": "11.00", "previous_close": "10.00"},
        "MSFT": {"price": "4.10", "last": "4.00", "previous_close": "5.00"},
    }
    [(_, doc)] = project("get_equity_positions", positions_response(held("AAPL", "2"), held("MSFT", "0.5")), quotes=quotes)
    assert doc["day_change_usd"] == 1.5
    assert doc["positions"][0]["market_value_usd"] == 22.0


@pytest.mark.parametrize(
    "quotes",
    [
        {},
        {"AAPL": {"price": "11.00"}},
        {"AAPL": {"previous_close": "10.00"}},
        {"AAPL": {"last": "x", "previous_close": "10"}},
        {"AAPL": {"price": "11.00", "previous_close": "10.00"}},
    ],
)
def test_day_change_is_empty_when_any_quote_is_missing(quotes):
    [(_, doc)] = project("get_equity_positions", positions_response(held("AAPL", "2")), quotes=quotes)
    assert doc["day_change_usd"] is None
