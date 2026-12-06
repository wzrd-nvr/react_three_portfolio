import io
import json
import os
import shutil
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from hooks import guard
from lib import limits, market_hours, order_counter, session_state

TRADING = Path(__file__).resolve().parents[1]
NOW = datetime(2026, 11, 18, 15, 0, tzinfo=UTC)
ACCOUNT = "900000001"
OTHER_ACCOUNT = "900000002"
REAL_RESERVE = order_counter.reserve
CONFIG = {
    "enabled": True,
    "dry_run": False,
    "max_order_usd": 2,
    "max_orders_per_day": 3,
    "daily_cost_cap_usd": 1,
    "allowed_symbols": [],
    "agentic_account": ACCOUNT,
}


class FakeSnapshot:
    def __init__(self, data):
        self.data = data
        self.exists = data is not None

    def to_dict(self):
        return self.data


class FakeDocument:
    def __init__(self, db, path):
        self.db, self.path = db, path

    def get(self, retry=None, timeout=None):
        self.db.reads += 1
        if self.db.fail_reads:
            raise RuntimeError("firestore down")
        return FakeSnapshot(self.db.config)

    def set(self, data, retry=None, timeout=None):
        if self.db.fail_writes:
            raise RuntimeError("firestore down")
        self.db.writes[self.path] = data


class FakeCollection:
    def __init__(self, db, name):
        self.db, self.name = db, name

    def document(self, doc_id):
        return FakeDocument(self.db, f"{self.name}/{doc_id}")


class FakeDb:
    def __init__(self, config=None, fail_reads=False, fail_writes=False):
        self.config = {**CONFIG, **(config or {})}
        self.fail_reads, self.fail_writes = fail_reads, fail_writes
        self.reads, self.writes = 0, {}

    def collection(self, name):
        return FakeCollection(self, name)


@pytest.fixture(autouse=True)
def state_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(session_state, "STATE_DIR", tmp_path)
    monkeypatch.delenv("RUN_ID", raising=False)
    return tmp_path


@pytest.fixture(autouse=True)
def slots(monkeypatch):
    calls = []

    def reserve(db, et_date, max_orders):
        calls.append((et_date, max_orders))
        return True

    monkeypatch.setattr(order_counter, "reserve", reserve)
    return calls


def event(tool="get_equity_quotes", tool_input=None, **overrides):
    return {
        "session_id": "s1",
        "hook_event_name": "PreToolUse",
        "tool_name": f"mcp__robinhood__{tool}",
        "tool_input": {"symbols": ["AAPL"]} if tool_input is None else tool_input,
        "tool_use_id": "toolu_1",
        **overrides,
    }


def run(payload, db=None, now=NOW):
    db = db or FakeDb()
    code = guard.main(io.StringIO(json.dumps(payload)), lambda: db, lambda: now)
    return code, db


def order(**overrides):
    base = {
        "account_number": ACCOUNT, "symbol": "AAPL", "side": "buy", "type": "market",
        "dollar_amount": "1.00", "time_in_force": "gfd",
    }  # fmt: skip
    return {key: value for key, value in {**base, **overrides}.items() if value is not None}


def share_order(**overrides):
    return order(dollar_amount=None, quantity="1", **overrides)


def seed(tool_input=None, price="1.50", age=timedelta(0), clear=True):
    reviewed = {key: value for key, value in (tool_input or order()).items() if key != "account_number"}
    session_state.save("s1", {
        "quotes": {"AAPL": {"price": price, "ts": (NOW - age).isoformat()}},
        "reviews": [{
            **reviewed, "order_checks_clear": clear, "ts": NOW.isoformat(),
            "account": limits.account_fingerprint((tool_input or order()).get("account_number")),
        }],
    })  # fmt: skip


def place(tool_input=None, db=None, now=NOW, **seed_options):
    tool_input = tool_input or order()
    seed(tool_input, **seed_options)
    return run(event("place_equity_order", tool_input), db, now)


def assert_denied(result, reason):
    code, db = result
    assert code == 2
    entry = db.writes["mcp_logs/toolu_1"]
    assert entry["event"] == "GuardDenied"
    assert reason in entry["deny_reason"]


def test_read_tools_are_allowed_without_logging():
    code, db = run(event())
    assert code == 0
    assert db.writes == {}


def test_a_valid_order_is_allowed_and_takes_a_slot(slots):
    code, db = place()
    assert code == 0
    assert slots == [("2026-11-18", 3)]
    assert db.writes == {}


@pytest.mark.parametrize("tool", ["place_crypto_order", "get_watchlists", "exercise_option"])
def test_unlisted_tools_are_denied(tool):
    assert_denied(run(event(tool, {})), "not allowed")


def test_tools_from_other_servers_are_denied():
    assert_denied(run({**event(), "tool_name": "mcp__other__get_equity_quotes"}), "not allowed")


def test_tool_names_without_the_robinhood_prefix_are_denied():
    assert_denied(run({**event(), "tool_name": "get_equity_quotes"}), "not allowed")


@pytest.mark.parametrize("enabled", [False, None, "true", 1])
def test_disabled_config_denies_everything(enabled):
    assert_denied(run(event(), FakeDb({"enabled": enabled})), "disabled")


@pytest.mark.parametrize("tool", ["get_portfolio", "review_equity_order", "place_equity_order", "cancel_equity_order"])
@pytest.mark.parametrize("tool_input", [{}, {"account_number": OTHER_ACCOUNT}])
def test_wrong_or_missing_accounts_are_denied(tool, tool_input):
    assert_denied(run(event(tool, tool_input)), "account")


def test_an_account_on_an_unscoped_tool_must_still_match():
    assert_denied(run(event("get_equity_quotes", {"symbols": ["AAPL"], "account_number": OTHER_ACCOUNT})), "account")


def test_denials_do_not_reveal_the_account(capsys):
    code, db = run(event("get_portfolio", {"account_number": OTHER_ACCOUNT}))
    assert code == 2
    assert OTHER_ACCOUNT not in capsys.readouterr().err
    assert OTHER_ACCOUNT not in json.dumps(db.writes, default=str)


def test_the_reason_goes_to_stderr(capsys):
    run(event("get_portfolio", {}))
    assert "account" in capsys.readouterr().err


@pytest.mark.parametrize("dry_run", [True, None, "false", 0])
def test_dry_run_denies_place_and_leaves_the_count_unchanged(slots, dry_run):
    assert_denied(place(db=FakeDb({"dry_run": dry_run})), "dry run")
    assert slots == []


def test_dry_run_denies_cancel():
    tool_input = {"account_number": ACCOUNT, "order_id": "abc"}
    assert_denied(run(event("cancel_equity_order", tool_input), FakeDb({"dry_run": True})), "dry run")


def test_cancel_is_allowed_outside_dry_run_for_an_order_seen_in_the_session():
    session_state.save("s1", {"order_ids": ["abc"]})
    assert run(event("cancel_equity_order", {"account_number": ACCOUNT, "order_id": "abc"}))[0] == 0


@pytest.mark.parametrize(
    ("known", "tool_input"),
    [
        (None, {"account_number": ACCOUNT, "order_id": "abc"}),
        (["other"], {"account_number": ACCOUNT, "order_id": "abc"}),
        (["abc"], {"account_number": ACCOUNT}),
        (["abc"], {"account_number": ACCOUNT, "order_id": "abc", "extra": "x"}),
    ],
)
def test_cancel_of_an_order_not_seen_in_the_session_is_denied(known, tool_input):
    if known is not None:
        session_state.save("s1", {"order_ids": known})
    assert_denied(run(event("cancel_equity_order", tool_input)), "not seen")


def test_a_review_is_used_up_by_one_allowed_order(slots):
    assert place()[0] == 0
    assert_denied(run(event("place_equity_order", order())), "review")
    assert len(slots) == 1


def test_a_second_review_allows_a_second_order(slots):
    tool_input = order()
    seed(tool_input)
    state = session_state.load("s1")
    session_state.save("s1", {**state, "reviews": state["reviews"] * 2})
    codes = [run(event("place_equity_order", tool_input))[0] for _ in range(3)]
    assert codes == [0, 0, 2]
    assert len(slots) == 2


def test_a_denied_order_keeps_its_review():
    place(order(dollar_amount="2.01"))
    assert len(session_state.load("s1")["reviews"]) == 1


def test_invalid_daily_limit_keeps_the_review():
    place(db=FakeDb({"max_orders_per_day": None}))
    assert len(session_state.load("s1")["reviews"]) == 1


def test_a_review_older_than_five_minutes_is_denied(slots):
    tool_input = order()
    seed(tool_input)
    assert_denied(run(event("place_equity_order", tool_input), now=NOW + timedelta(minutes=5, seconds=1)), "review")
    assert slots == []


def test_a_good_till_cancelled_order_is_denied(slots):
    assert_denied(place(order(time_in_force="gtc")), "unsupported")
    assert slots == []


def test_dry_run_still_allows_reviews():
    assert run(event("review_equity_order", order()), FakeDb({"dry_run": True}))[0] == 0


def test_a_closed_market_denies_the_order(slots):
    assert_denied(place(now=datetime(2026, 11, 21, 15, 0, tzinfo=UTC)), "market")
    assert slots == []


def test_an_order_over_the_limit_is_denied(slots):
    assert_denied(place(order(dollar_amount="2.01")), "limit")
    assert slots == []


def test_an_order_at_the_limit_is_allowed():
    assert place(order(dollar_amount="2.00"))[0] == 0


def test_a_share_order_with_a_stale_quote_is_denied(slots):
    assert_denied(place(share_order(), age=timedelta(minutes=5, seconds=1)), "priced")
    assert slots == []


def test_a_share_order_with_no_quote_is_denied(slots):
    tool_input = share_order()
    seed(tool_input)
    state = session_state.load("s1")
    session_state.save("s1", {**state, "quotes": {}})
    assert_denied(run(event("place_equity_order", tool_input)), "priced")
    assert slots == []


def test_a_limit_order_is_priced_at_the_limit_when_higher():
    assert_denied(place(share_order(type="limit", limit_price="2.50"), price="1.50"), "limit")


def test_a_limit_order_is_priced_at_the_quote_when_higher():
    assert_denied(place(share_order(type="limit", limit_price="1.50"), price="2.50"), "limit")


def test_a_limit_order_under_both_prices_is_allowed():
    assert place(share_order(type="limit", limit_price="1.50"), price="1.75")[0] == 0


def test_a_symbol_outside_the_allowlist_is_denied(slots):
    assert_denied(place(db=FakeDb({"allowed_symbols": ["MSFT"]})), "symbol")
    assert slots == []


def test_a_symbol_on_the_allowlist_is_allowed():
    assert place(db=FakeDb({"allowed_symbols": ["AAPL"]}))[0] == 0


def test_an_order_without_a_review_is_denied(slots):
    session_state.save("s1", {})
    assert_denied(run(event("place_equity_order", order())), "review")
    assert slots == []


def test_a_review_for_a_different_amount_is_denied(slots):
    seed(order(dollar_amount="0.50"))
    assert_denied(run(event("place_equity_order", order())), "review")
    assert slots == []


def test_a_review_with_broker_alerts_is_denied(slots):
    assert_denied(place(clear=False), "review")
    assert slots == []


def test_a_review_from_another_session_is_denied():
    seed()
    assert_denied(run(event("place_equity_order", order(), session_id="s2")), "review")


@pytest.mark.parametrize("extra", [{"market_hours": "extended_hours"}, {"tax_lots": []}, {"ref_id": "x"}])
def test_unsupported_order_fields_are_denied(slots, extra):
    assert_denied(place({**order(), **extra}), "unsupported")
    assert slots == []


def test_the_daily_count_at_the_limit_is_denied(monkeypatch):
    monkeypatch.setattr(order_counter, "reserve", lambda *_: False)
    assert_denied(place(), "daily")


def test_a_counter_failure_is_denied(monkeypatch):
    def broken(*_):
        raise RuntimeError("transaction failed")

    monkeypatch.setattr(order_counter, "reserve", broken)
    assert_denied(place(), "guard error")


def test_the_counter_runs_last(monkeypatch, slots):
    order_of_checks = []
    original_is_open = market_hours.is_open
    monkeypatch.setattr(market_hours, "is_open", lambda now: order_of_checks.append("market") or original_is_open(now))
    monkeypatch.setattr(order_counter, "reserve", lambda *_: order_of_checks.append("counter") or True)
    assert place()[0] == 0
    assert order_of_checks == ["market", "counter"]


@pytest.mark.parametrize(
    "config",
    [{"max_order_usd": None}, {"max_order_usd": "2"}, {"max_orders_per_day": None}, {"allowed_symbols": "AAPL"}],
)
def test_invalid_config_denies_orders(slots, config):
    assert_denied(place(db=FakeDb(config)), "guard error")
    assert slots == []


def test_a_missing_config_document_is_denied():
    db = FakeDb()
    db.config = None
    assert_denied(run(event(), db), "guard error")


def test_a_config_read_failure_is_denied():
    assert_denied(run(event(), FakeDb(fail_reads=True)), "guard error")


def test_a_client_failure_exits_2_and_records_the_error(state_dir):
    def broken():
        raise RuntimeError("no credentials")

    assert guard.main(io.StringIO(json.dumps(event())), broken, lambda: NOW) == 2
    assert "guard" in (state_dir / "hook_errors.log").read_text()


def test_corrupt_session_state_is_denied(state_dir):
    (state_dir / "s1.json").write_text("[]")
    assert_denied(run(event("place_equity_order", order())), "guard error")


@pytest.mark.parametrize("payload", ["not json", "[]", "{}", '{"tool_name": 7}'])
def test_malformed_input_exits_2(payload):
    assert guard.main(io.StringIO(payload), FakeDb, lambda: NOW) == 2


@pytest.mark.parametrize("tool_input", ["text", ["list"], 7])
def test_malformed_tool_input_is_denied(tool_input):
    assert_denied(run({**event(), "tool_input": tool_input}), "guard error")


def test_a_failed_denial_log_still_denies(state_dir):
    code, _ = run(event("get_portfolio", {}), FakeDb(fail_writes=True))
    assert code == 2
    assert "write guard denial" in (state_dir / "hook_errors.log").read_text()


def test_read_calls_reuse_the_config_within_a_run(monkeypatch):
    monkeypatch.setenv("RUN_ID", "run-1")
    db = FakeDb()
    assert [run(event(), db)[0] for _ in range(3)] == [0, 0, 0]
    assert db.reads == 1


def test_orders_read_the_config_fresh_within_a_run(monkeypatch):
    monkeypatch.setenv("RUN_ID", "run-1")
    db = FakeDb()
    assert run(event(), db)[0] == 0
    db.config = {**db.config, "enabled": False}
    assert run(event(), db)[0] == 0
    assert_denied(place(db=db), "disabled")


def test_config_is_read_every_call_outside_a_run():
    db = FakeDb()
    run(event(), db)
    run(event(), db)
    assert db.reads == 2


def script(payload, state_dir, **env):
    clean = {key: value for key, value in os.environ.items() if key != "RUN_ID"}
    return subprocess.run(
        [sys.executable, str(TRADING / "hooks" / "guard.py")],
        input=payload, capture_output=True, text=True, timeout=60, check=False,
        env={**clean, "TRADING_STATE_DIR": str(state_dir), **env},
    )  # fmt: skip


def test_script_exits_2_on_malformed_input(tmp_path):
    result = script("not json", tmp_path)
    assert result.returncode == 2
    assert "guard error" in result.stderr


def test_script_exits_2_when_imports_fail(tmp_path):
    copy = tmp_path / "hooks" / "guard.py"
    copy.parent.mkdir()
    shutil.copy(TRADING / "hooks" / "guard.py", copy)
    result = subprocess.run(
        [sys.executable, str(copy)], input=json.dumps(event()),
        capture_output=True, text=True, timeout=60, check=False, cwd=tmp_path,
    )  # fmt: skip
    assert result.returncode == 2
    assert "guard error" in result.stderr


@pytest.fixture
def live_config(emulator_db):
    document = emulator_db.collection("control").document("config")
    document.set(CONFIG)
    return emulator_db, document


def test_script_allows_a_read_call(live_config, tmp_path):
    db, _ = live_config
    result = script(json.dumps(event()), tmp_path)
    assert (result.returncode, result.stderr) == (0, "")
    assert list(db.collection("mcp_logs").stream()) == []


def test_script_denies_and_logs_a_wrong_account(live_config, tmp_path):
    db, _ = live_config
    payload = event("get_portfolio", {"account_number": OTHER_ACCOUNT})
    result = script(json.dumps(payload), tmp_path)
    assert result.returncode == 2
    assert "account" in result.stderr
    entry = db.collection("mcp_logs").document("toolu_1").get().to_dict()
    assert entry["event"] == "GuardDenied"
    assert OTHER_ACCOUNT not in json.dumps(entry, default=str)


def test_script_denies_when_disabled(live_config, tmp_path):
    _, document = live_config
    document.update({"enabled": False})
    assert script(json.dumps(event()), tmp_path).returncode == 2


def test_script_denies_place_during_dry_run_without_taking_a_slot(live_config, tmp_path):
    db, document = live_config
    document.update({"dry_run": True})
    assert script(json.dumps(event("place_equity_order", order())), tmp_path).returncode == 2
    assert list(db.collection("order_counts").stream()) == []


def test_a_full_order_takes_one_real_slot(live_config, monkeypatch):
    db, _ = live_config
    monkeypatch.setattr(order_counter, "reserve", REAL_RESERVE)
    tool_input = order()
    seed(tool_input)
    code = guard.main(io.StringIO(json.dumps(event("place_equity_order", tool_input))), lambda: db, lambda: NOW)
    assert code == 0
    assert db.collection("order_counts").document("2026-11-18").get().to_dict()["count"] == 1


def test_the_real_counter_denies_at_the_limit(live_config, monkeypatch):
    db, document = live_config
    document.update({"max_orders_per_day": 1})
    monkeypatch.setattr(order_counter, "reserve", REAL_RESERVE)
    tool_input = order()
    payload = json.dumps(event("place_equity_order", tool_input))
    codes = []
    for _ in range(2):
        seed(tool_input)
        codes.append(guard.main(io.StringIO(payload), lambda: db, lambda: NOW))
    assert codes == [0, 2]
    assert db.collection("order_counts").document("2026-11-18").get().to_dict()["count"] == 1


@pytest.mark.parametrize("missing", ["session_id", "tool_use_id"])
def test_events_missing_required_fields_are_denied(missing):
    payload = {key: value for key, value in event().items() if key != missing}
    assert guard.main(io.StringIO(json.dumps(payload)), FakeDb, lambda: NOW) == 2


def test_a_review_for_a_previous_agentic_account_is_denied(slots):
    tool_input = order()
    seed(tool_input)
    db = FakeDb({"agentic_account": OTHER_ACCOUNT})
    assert_denied(run(event("place_equity_order", {**tool_input, "account_number": OTHER_ACCOUNT}), db), "review")
    assert slots == []


def ticking(*times):
    remaining = iter(times)
    return lambda: next(remaining)


def test_the_clock_is_read_again_after_the_config_fetch(slots):
    tool_input = share_order()
    seed(tool_input, age=timedelta(seconds=299))
    code = guard.main(
        io.StringIO(json.dumps(event("place_equity_order", tool_input))),
        FakeDb,
        ticking(NOW, NOW + timedelta(seconds=2), NOW + timedelta(seconds=2)),
    )
    assert code == 2
    assert slots == []


def test_the_review_is_checked_again_with_a_fresh_clock_under_the_lock(slots):
    tool_input = order()
    seed(tool_input)
    code = guard.main(
        io.StringIO(json.dumps(event("place_equity_order", tool_input))),
        FakeDb,
        ticking(NOW, NOW, NOW + timedelta(seconds=301)),
    )
    assert code == 2
    assert slots == []
    assert len(session_state.load("s1")["reviews"]) == 1


def hold(quantity="1", age=timedelta(0), symbol="AAPL"):
    state = session_state.load("s1")
    positions = {symbol: {"quantity": quantity, "ts": (NOW - age).isoformat()}}
    session_state.save("s1", {**state, "positions": positions})


def sell(**overrides):
    return order(**{"side": "sell", "dollar_amount": None, "quantity": "0.02", **overrides})


def place_sell(tool_input, quantity="1", age=timedelta(0), price="350.00"):
    seed(tool_input, price=price)
    hold(quantity, age)
    return run(event("place_equity_order", tool_input))


def test_a_sell_above_the_buy_limit_is_allowed_within_the_position(slots):
    assert place_sell(sell(quantity="0.02"))[0] == 0
    assert len(slots) == 1


def test_a_dollar_sell_is_denied_even_within_the_position(slots):
    assert_denied(place_sell(order(side="sell", dollar_amount="5.00")), "unsupported")
    assert slots == []


def test_a_sell_of_the_whole_position_is_allowed_and_clears_it():
    assert place_sell(sell(quantity="0.5"), quantity="0.5")[0] == 0
    assert "AAPL" not in session_state.load("s1")["positions"]


@pytest.mark.parametrize(
    ("tool_input", "quantity"),
    [(sell(quantity="0.6"), "0.5"), (sell(quantity="1.000001"), "1")],
)
def test_a_sell_larger_than_the_position_is_denied(slots, tool_input, quantity):
    assert_denied(place_sell(tool_input, quantity), "larger than the position")
    assert slots == []


def test_a_sell_without_a_recorded_position_is_denied(slots):
    tool_input = sell()
    seed(tool_input, price="350.00")
    assert_denied(run(event("place_equity_order", tool_input)), "larger than the position")
    assert slots == []


def test_a_position_older_than_thirty_minutes_is_denied(slots):
    assert_denied(place_sell(sell(), age=timedelta(minutes=30, seconds=1)), "larger than the position")
    assert place_sell(sell(), age=timedelta(minutes=30))[0] == 0


def test_a_position_for_another_symbol_does_not_cover_the_sell(slots):
    tool_input = sell()
    seed(tool_input, price="350.00")
    hold("5", symbol="MSFT")
    assert_denied(run(event("place_equity_order", tool_input)), "larger than the position")


def test_an_allowed_sell_reduces_the_position_so_it_cannot_be_sold_twice(slots):
    tool_input = sell(quantity="0.3")
    assert place_sell(tool_input, quantity="0.5")[0] == 0
    assert session_state.load("s1")["positions"]["AAPL"]["quantity"] == "0.2"
    seed(tool_input, price="350.00")
    state = session_state.load("s1")
    session_state.save("s1", {**state, "positions": {"AAPL": {"quantity": "0.2", "ts": NOW.isoformat()}}})
    assert_denied(run(event("place_equity_order", tool_input)), "larger than the position")
    assert len(slots) == 1


def test_a_buy_is_still_capped_by_the_order_limit(slots):
    tool_input = order(dollar_amount="2.01")
    seed(tool_input)
    hold("100")
    assert_denied(run(event("place_equity_order", tool_input)), "per-order limit")
    assert slots == []


def test_a_sell_still_needs_a_review_and_a_daily_slot(monkeypatch):
    tool_input = sell()
    session_state.save("s1", {"quotes": {"AAPL": {"price": "350.00", "ts": NOW.isoformat()}}})
    hold("1")
    assert_denied(run(event("place_equity_order", tool_input)), "review")
    monkeypatch.setattr(order_counter, "reserve", lambda *_: False)
    assert_denied(place_sell(tool_input), "daily")


def test_a_sell_is_checked_again_under_the_lock(monkeypatch, slots):
    tool_input = sell(quantity="0.3")
    seed(tool_input, price="350.00")
    hold("0.5")
    original_update = session_state.update

    def concurrent_sell_first(session_id, mutate):
        def shrink_then_mutate(state):
            state["positions"]["AAPL"]["quantity"] = "0.1"
            mutate(state)

        original_update(session_id, shrink_then_mutate)

    monkeypatch.setattr(session_state, "update", concurrent_sell_first)
    assert_denied(run(event("place_equity_order", tool_input)), "larger than the position")
    assert slots == []


def test_a_fresh_snapshot_cannot_restore_shares_already_sold(slots):
    from hooks import log_tool_call

    tool_input = sell(quantity="0.3")
    assert place_sell(tool_input, quantity="0.5")[0] == 0
    stale_snapshot = json.dumps({"data": {"positions": [{"symbol": "AAPL", "quantity": "0.5"}]}})
    log_tool_call.update_session_state(
        event("get_equity_positions", {"account_number": ACCOUNT}, hook_event_name="PostToolUse", tool_response=stale_snapshot),
        NOW,
    )
    after_snapshot = session_state.load("s1")
    assert after_snapshot["positions"]["AAPL"]["quantity"] == "0.2"
    seed(tool_input, price="350.00")
    fresh = session_state.load("s1")
    session_state.save("s1", {**after_snapshot, "quotes": fresh["quotes"], "reviews": fresh["reviews"]})
    assert_denied(run(event("place_equity_order", tool_input)), "larger than the position")
    assert len(slots) == 1
