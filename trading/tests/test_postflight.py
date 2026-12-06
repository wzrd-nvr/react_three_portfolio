import json
import re
from datetime import UTC, datetime
from pathlib import Path

import pytest

from lib import alert, postflight

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "claude_result_ok.json"
STARTED = datetime(2026, 11, 18, 15, 0, tzinfo=UTC)
ACCOUNT = "900000001"
ENDED = datetime(2026, 11, 18, 15, 2, tzinfo=UTC)


class FakeSnapshot:
    def __init__(self, data):
        self.data, self.exists = data, data is not None

    def to_dict(self):
        return self.data


class FakeDocument:
    def __init__(self, db, path):
        self.db, self.path = db, path

    def get(self, retry=None, timeout=None):
        if self.path in self.db.fail_reads:
            raise RuntimeError("firestore down")
        return FakeSnapshot(self.db.docs.get(self.path))

    def set(self, data, merge=False):
        self.db.docs[self.path] = {**self.db.docs.get(self.path, {}), **data} if merge else data


class FakeCollection:
    def __init__(self, db, name):
        self.db, self.name = db, name

    def document(self, doc_id):
        return FakeDocument(self.db, f"{self.name}/{doc_id}")


class FakeDb:
    def __init__(self, rh_ok=True, fail_reads=()):
        self.fail_reads = set(fail_reads)
        self.docs = {
            "runs/run-1": {"started_at": STARTED, "status": "running", **({"rh_ok": True} if rh_ok else {})},
            "control/config": {"enabled": True, "agentic_account": ACCOUNT},
        }

    def collection(self, name):
        return FakeCollection(self, name)


@pytest.fixture(autouse=True)
def sent(monkeypatch):
    monkeypatch.setenv("RUN_ID", "run-1")
    monkeypatch.setenv("MODEL", "sonnet")
    alerts = []
    monkeypatch.setattr(alert, "send", lambda title, message: alerts.append((title, message)) or True)
    return alerts


def output_file(tmp_path, **overrides):
    output = {**json.loads(FIXTURE.read_text()), **overrides}
    path = tmp_path / "out.json"
    path.write_text(json.dumps(output))
    return path


def run(path, db=None):
    db = db or FakeDb()
    assert postflight.main([str(path)], lambda: db, lambda: ENDED) == 0
    return db


def test_a_captured_ok_run_is_recorded_without_alerts(tmp_path, sent):
    db = run(output_file(tmp_path))
    stored = db.docs["runs/run-1"]
    assert stored["status"] == "ok"
    assert stored["ended_at"] == ENDED
    assert stored["started_at"] == STARTED
    assert stored["session_id"] == "00000000-0000-4000-8000-000000000000"
    assert stored["num_turns"] == 7
    assert stored["cost_usd"] == pytest.approx(0.00807775)
    assert stored["result"]["status"] == "ok"
    assert stored["error"] is None
    assert db.docs["public_runs/run-1"] == {
        "started_at": STARTED, "status": "ok", "model": "sonnet", "actions": [],
        "rationale": json.loads(FIXTURE.read_text())["structured_output"]["rationale"],
    }  # fmt: skip
    assert sent == []


@pytest.mark.parametrize(
    "overrides",
    [{"structured_output": None}, {"structured_output": {"status": "done"}}, {"structured_output": "ok"}],
)
def test_missing_structured_output_is_an_error_and_alerts(tmp_path, sent, overrides):
    db = run(output_file(tmp_path, subtype="error_max_turns", **overrides))
    assert db.docs["runs/run-1"]["status"] == "error"
    assert "error_max_turns" in db.docs["runs/run-1"]["error"]
    assert db.docs["public_runs/run-1"]["status"] == "error"
    assert "missing structured_output" in sent[0][1]


def test_is_error_marks_the_run_as_an_error(tmp_path, sent):
    db = run(output_file(tmp_path, is_error=True, subtype="error_during_execution"))
    assert db.docs["runs/run-1"]["status"] == "error"
    assert "error_during_execution" in db.docs["runs/run-1"]["error"]
    assert sent


@pytest.mark.parametrize("content", [None, "", "not json", "[]"])
def test_unreadable_output_is_an_error(tmp_path, sent, content):
    path = tmp_path / "out.json"
    if content is not None:
        path.write_text(content)
    db = run(path)
    assert db.docs["runs/run-1"]["status"] == "error"
    assert db.docs["runs/run-1"]["error"] == "claude produced no readable output"
    assert sent


def test_a_run_without_a_successful_robinhood_call_alerts(tmp_path, sent):
    run(output_file(tmp_path), FakeDb(rh_ok=False))
    assert "no successful Robinhood call" in sent[0][1]


@pytest.mark.parametrize("status", ["approval_required", "rh_unavailable"])
def test_other_agent_statuses_are_recorded_and_alert(tmp_path, sent, status):
    result = {"status": status, "actions": [], "rationale": "x"}
    db = run(output_file(tmp_path, structured_output=result))
    assert db.docs["runs/run-1"]["status"] == status
    assert sent


def test_public_runs_carry_only_safe_action_fields_and_a_masked_rationale(tmp_path):
    result = {
        "status": "ok",
        "actions": [
            {"symbol": "AAPL", "side": "buy", "notional_usd": 1.5, "order_id": "o-1"},
            {"symbol": "MSFT", "side": "sell", "notional_usd": 2},
            {"symbol": "../x", "side": "buy", "notional_usd": 1},
        ],
        "rationale": "Bought AAPL in account 900000002 using token=abc. " + "x" * 600,
    }
    db = run(output_file(tmp_path, structured_output=result))
    public = db.docs["public_runs/run-1"]
    assert public["actions"] == [
        {"symbol": "AAPL", "side": "buy", "notional_usd": 1.5},
        {"symbol": "MSFT", "side": "sell", "notional_usd": 2.0},
    ]
    assert "900000002" not in public["rationale"]
    assert "abc" not in public["rationale"]
    assert len(public["rationale"]) == 500


@pytest.mark.parametrize(
    "action",
    [
        {},
        "AAPL",
        {"symbol": "AAPL", "side": ["buy"], "notional_usd": 1},
        {"symbol": "AAPL", "side": "short", "notional_usd": 1},
        {"symbol": "AAPL", "side": "buy"},
        {"symbol": "AAPL", "side": "buy", "notional_usd": "1"},
        {"symbol": "AAPL", "side": "buy", "notional_usd": True},
        {"symbol": 7, "side": "buy", "notional_usd": 1},
        {"symbol": "AAPL", "side": "buy", "notional_usd": 1, "order_id": 9},
    ],
)
def test_malformed_actions_make_the_result_invalid(tmp_path, sent, action):
    result = {"status": "ok", "actions": [action], "rationale": "x"}
    db = run(output_file(tmp_path, structured_output=result))
    assert db.docs["runs/run-1"]["status"] == "error"
    assert db.docs["public_runs/run-1"]["actions"] == []
    assert "missing structured_output" in sent[0][1]


def test_a_run_id_is_required(monkeypatch, tmp_path):
    monkeypatch.delenv("RUN_ID")
    with pytest.raises(SystemExit):
        postflight.main([str(output_file(tmp_path))], FakeDb, lambda: ENDED)


@pytest.mark.parametrize(
    "result",
    [
        {"status": "ok"},
        {"status": "ok", "actions": [], "rationale": None},
        {"status": "ok", "actions": {}, "rationale": "x"},
        {"status": ["ok"], "actions": [], "rationale": "x"},
        {"status": {"ok": True}, "actions": [], "rationale": "x"},
    ],
)
def test_incomplete_or_mistyped_results_are_errors(tmp_path, sent, result):
    db = run(output_file(tmp_path, structured_output=result))
    assert db.docs["runs/run-1"]["status"] == "error"
    assert "missing structured_output" in sent[0][1]


@pytest.mark.parametrize(
    ("symbol", "kept"),
    [("AAPL", True), ("BRK.B", True), ("900000001", False), ("aapl", False), ("TOOLONG", False), ("A1", False)],
)
def test_only_ticker_shaped_symbols_are_published(tmp_path, symbol, kept):
    result = {"status": "ok", "actions": [{"symbol": symbol, "side": "buy", "notional_usd": 1}], "rationale": "x"}
    db = run(output_file(tmp_path, structured_output=result))
    assert bool(db.docs["public_runs/run-1"]["actions"]) is kept


def test_the_schema_symbol_pattern_matches_the_public_rule():
    pattern = json.loads((FIXTURE.parents[1] / "result.schema.json").read_text())["properties"]["actions"]["items"][
        "properties"
    ]["symbol"]["pattern"]
    for symbol in ("AAPL", "BRK.B", "900000001", "aapl"):
        assert bool(re.fullmatch(pattern.strip("^$"), symbol)) is bool(postflight.TICKER.fullmatch(symbol))


@pytest.mark.parametrize(
    "rationale",
    ["Account 9000-0000-2 checked.", "Account 900 000 002 checked.", "Account 9.0.0.0.0.0.0.0.2 checked."],
)
def test_separated_account_digits_are_masked(tmp_path, rationale):
    result = {"status": "ok", "actions": [], "rationale": rationale}
    public = run(output_file(tmp_path, structured_output=result)).docs["public_runs/run-1"]["rationale"]
    assert public == "Account [REDACTED] checked."


def test_the_configured_account_is_masked_in_any_form(tmp_path):
    db = FakeDb()
    db.docs["control/config"]["agentic_account"] = "ACCT77"
    result = {"status": "ok", "actions": [], "rationale": "Used ACCT77 today."}
    public = run(output_file(tmp_path, structured_output=result), db).docs["public_runs/run-1"]["rationale"]
    assert public == "Used [REDACTED] today."


def test_short_numbers_in_the_rationale_are_kept(tmp_path):
    result = {"status": "ok", "actions": [], "rationale": "Bought $2.50 of AAPL at 351.88 on 2026-12-07."}
    public = run(output_file(tmp_path, structured_output=result)).docs["public_runs/run-1"]["rationale"]
    assert public == result["rationale"]


def test_a_reported_cost_is_not_marked_as_estimated(tmp_path):
    stored = run(output_file(tmp_path)).docs["runs/run-1"]
    assert stored["cost_estimated"] is False


def test_a_missing_cost_counts_the_full_budget(tmp_path, monkeypatch):
    monkeypatch.setenv("MAX_BUDGET_USD", "0.75")
    stored = run(tmp_path / "missing.json").docs["runs/run-1"]
    assert stored["cost_usd"] == 0.75
    assert stored["cost_estimated"] is True


def test_a_recording_failure_alerts_and_exits_1(tmp_path, sent):
    db = FakeDb(fail_reads=["runs/run-1"])
    assert postflight.main([str(output_file(tmp_path))], lambda: db, lambda: ENDED) == 1
    assert sent == [("Trading run postflight failed", "Run run-1: could not record the run (RuntimeError).")]


def test_a_client_failure_alerts_and_exits_1(tmp_path, sent):
    def broken():
        raise RuntimeError("no credentials")

    assert postflight.main([str(output_file(tmp_path))], broken, lambda: ENDED) == 1
    assert sent[0][0] == "Trading run postflight failed"


@pytest.mark.parametrize(
    "rationale",
    [
        f"Account {ACCOUNT} checked.",
        "Account 9_0_0_0_0_0_0_0_1 checked.",
        "Account ９０００００００１ checked.",
        "Account 9 / 0 / 0 / 0 / 0 / 0 / 0 / 0 / 1 checked.",
    ],
)
def test_any_spelling_of_the_configured_account_withholds_the_rationale(tmp_path, rationale):
    result = {"status": "ok", "actions": [], "rationale": rationale}
    public = run(output_file(tmp_path, structured_output=result)).docs["public_runs/run-1"]["rationale"]
    assert public == postflight.WITHHELD


def test_separated_numbers_with_wider_gaps_are_masked(tmp_path):
    result = {"status": "ok", "actions": [], "rationale": "Ref 123 / 456 / 789 noted."}
    public = run(output_file(tmp_path, structured_output=result)).docs["public_runs/run-1"]["rationale"]
    assert public == "Ref [REDACTED] noted."


def test_a_short_configured_account_does_not_withhold_ordinary_text(tmp_path):
    db = FakeDb()
    db.docs["control/config"]["agentic_account"] = "12"
    result = {"status": "ok", "actions": [], "rationale": "Bought 12 shares in 2026."}
    public = run(output_file(tmp_path, structured_output=result), db).docs["public_runs/run-1"]["rationale"]
    assert public == "Bought [REDACTED] shares in 2026."
