import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from lib import alert, postflight

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "claude_result_ok.json"
STARTED = datetime(2026, 11, 18, 15, 0, tzinfo=UTC)
ENDED = datetime(2026, 11, 18, 15, 2, tzinfo=UTC)


class FakeSnapshot:
    def __init__(self, data):
        self.data = data

    def to_dict(self):
        return self.data


class FakeDocument:
    def __init__(self, db, path):
        self.db, self.path = db, path

    def get(self, retry=None, timeout=None):
        return FakeSnapshot(self.db.docs.get(self.path))

    def set(self, data, merge=False):
        self.db.docs[self.path] = {**self.db.docs.get(self.path, {}), **data} if merge else data


class FakeCollection:
    def __init__(self, db, name):
        self.db, self.name = db, name

    def document(self, doc_id):
        return FakeDocument(self.db, f"{self.name}/{doc_id}")


class FakeDb:
    def __init__(self, rh_ok=True):
        self.docs = {"runs/run-1": {"started_at": STARTED, "status": "running", **({"rh_ok": True} if rh_ok else {})}}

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
            {"symbol": "MSFT", "side": "sell", "notional_usd": "2"},
            {"symbol": "../x", "side": "buy", "notional_usd": 1},
            {"symbol": "AAPL", "side": "short", "notional_usd": 1},
            "AAPL",
        ],
        "rationale": "Bought AAPL in account 900000001 using token=abc. " + "x" * 600,
    }
    db = run(output_file(tmp_path, structured_output=result))
    public = db.docs["public_runs/run-1"]
    assert public["actions"] == [
        {"symbol": "AAPL", "side": "buy", "notional_usd": 1.5},
        {"symbol": "MSFT", "side": "sell", "notional_usd": None},
    ]
    assert "900000001" not in public["rationale"]
    assert "abc" not in public["rationale"]
    assert len(public["rationale"]) == 500


def test_a_run_id_is_required(monkeypatch, tmp_path):
    monkeypatch.delenv("RUN_ID")
    with pytest.raises(SystemExit):
        postflight.main([str(output_file(tmp_path))], FakeDb, lambda: ENDED)
