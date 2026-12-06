import subprocess
from datetime import UTC, datetime, timedelta

import pytest

from lib import alert, preflight

OPEN = datetime(2026, 11, 18, 15, 0, tzinfo=UTC)
CONFIG = {"enabled": True, "daily_cost_cap_usd": 1.0, "agentic_account": "900000001"}


class FakeSnapshot:
    def __init__(self, data):
        self.data, self.exists = data, data is not None

    def to_dict(self):
        return self.data


class FakeDocument:
    def __init__(self, db, path):
        self.db, self.path = db, path

    def get(self, retry=None, timeout=None):
        return FakeSnapshot(self.db.docs.get(self.path))

    def set(self, data, merge=False):
        self.db.docs[self.path] = {**self.db.docs.get(self.path, {}), **data} if merge else data


class FakeQuery:
    def __init__(self, db, since):
        self.db, self.since = db, since

    def stream(self, timeout=None):
        if self.db.fail_query:
            raise RuntimeError("query failed")
        return [FakeSnapshot(run) for run in self.db.past_runs if run["started_at"] >= self.since]


class FakeCollection:
    def __init__(self, db, name):
        self.db, self.name = db, name

    def document(self, doc_id):
        return FakeDocument(self.db, f"{self.name}/{doc_id}")

    def where(self, filter):
        assert (filter.field_path, filter.op_string) == ("started_at", ">=")
        return FakeQuery(self.db, filter.value)


class FakeDb:
    def __init__(self, config=None, past_runs=(), fail_query=False):
        self.docs = {"control/config": {**CONFIG, **(config or {})}}
        self.past_runs, self.fail_query = list(past_runs), fail_query

    def collection(self, name):
        return FakeCollection(self, name)


@pytest.fixture(autouse=True)
def environment(monkeypatch):
    monkeypatch.setenv("RUN_ID", "run-1")
    sent = []
    monkeypatch.setattr(alert, "send", lambda title, message: sent.append((title, message)) or True)
    return sent


def run(db=None, now=OPEN, connected=True):
    db = db or FakeDb()
    code = preflight.main(lambda: db, lambda: now, lambda: connected)
    return code, db


def test_an_open_market_with_everything_healthy_starts_the_run(environment):
    code, db = run()
    assert code == 0
    assert db.docs["runs/run-1"] == {"started_at": OPEN, "status": "running"}
    assert "public_runs/run-1" not in db.docs
    assert environment == []


@pytest.mark.parametrize(
    ("db", "now", "connected", "status"),
    [
        (FakeDb({"enabled": False}), OPEN, True, "skipped_disabled"),
        (FakeDb({"enabled": "true"}), OPEN, True, "skipped_disabled"),
        (FakeDb(past_runs=[{"started_at": OPEN - timedelta(hours=1), "cost_usd": 1.0}]), OPEN, True, "skipped_cost_cap"),
        (FakeDb(), datetime(2026, 11, 21, 15, 0, tzinfo=UTC), True, "market_closed"),
        (FakeDb(), datetime(2026, 11, 26, 15, 0, tzinfo=UTC), True, "market_closed"),
        (FakeDb(), OPEN, False, "rh_unavailable"),
    ],
    ids=["disabled", "enabled-not-boolean", "cost-cap", "weekend", "holiday", "robinhood-down"],
)
def test_skip_paths_record_the_reason_and_exit_1(db, now, connected, status):
    code, db = run(db, now, connected)
    assert code == 1
    assert db.docs["runs/run-1"]["status"] == status
    assert db.docs["public_runs/run-1"] == {"started_at": now, "status": status, "actions": [], "rationale": "", "model": None}


def test_cost_counts_only_runs_since_eastern_midnight():
    yesterday_evening = datetime(2026, 11, 18, 4, 59, tzinfo=UTC)
    past = [{"started_at": yesterday_evening, "cost_usd": 5.0}, {"started_at": OPEN, "cost_usd": 0.4}, {"started_at": OPEN}]
    assert run(FakeDb(past_runs=past))[0] == 0


def test_costs_that_are_not_numbers_are_ignored():
    past = [{"started_at": OPEN, "cost_usd": "9"}, {"started_at": OPEN, "cost_usd": True}, {"started_at": OPEN, "cost_usd": 0.5}]
    assert run(FakeDb(past_runs=past))[0] == 0


def test_eastern_midnight_tracks_daylight_saving():
    assert preflight.eastern_midnight(datetime(2026, 11, 18, 15, tzinfo=UTC)) == datetime(2026, 11, 18, 5, tzinfo=UTC)
    assert preflight.eastern_midnight(datetime(2026, 7, 1, 15, tzinfo=UTC)) == datetime(2026, 7, 1, 4, tzinfo=UTC)


def test_only_unhealthy_skips_alert(environment):
    run(FakeDb({"enabled": False}))
    run(now=datetime(2026, 11, 21, 15, 0, tzinfo=UTC))
    assert environment == []
    run(connected=False)
    assert [title for title, _ in environment] == ["Trading run rh_unavailable"]


@pytest.mark.parametrize(
    "db",
    [FakeDb({"daily_cost_cap_usd": None}), FakeDb({"daily_cost_cap_usd": "1"}), FakeDb(fail_query=True)],
    ids=["missing-cap", "text-cap", "query-failure"],
)
def test_failures_skip_with_an_error_and_alert(environment, db):
    code, db = run(db)
    assert code == 1
    assert db.docs["runs/run-1"]["status"] == "error"
    assert db.docs["runs/run-1"]["error"].startswith("preflight failed")
    assert environment


def test_a_missing_config_is_an_error():
    db = FakeDb()
    del db.docs["control/config"]
    assert run(db)[1].docs["runs/run-1"]["status"] == "error"


def test_a_run_id_is_required(monkeypatch):
    monkeypatch.delenv("RUN_ID")
    with pytest.raises(SystemExit):
        preflight.main(FakeDb, lambda: OPEN, lambda: True)


def completed(stdout, code=0):
    return subprocess.CompletedProcess([], code, stdout=stdout, stderr="")


@pytest.mark.parametrize(
    ("result", "expected"),
    [
        (completed("robinhood:\n  Status: ✔ Connected\n  Type: http\n"), True),
        (completed("robinhood:\n  Status: ✘ Failed to connect\n"), False),
        (completed("robinhood:\n  Status: ! Needs authentication\n"), False),
        (completed("No MCP server found with name: robinhood", code=1), False),
        (completed("robinhood:\n  Status: ✔ Connected\n", code=1), False),
    ],
)
def test_robinhood_health_reads_the_status_line(monkeypatch, result, expected):
    monkeypatch.setattr(subprocess, "run", lambda *args, **kwargs: result)
    assert preflight.robinhood_connected() is expected


@pytest.mark.parametrize("error", [OSError("no claude"), subprocess.TimeoutExpired("claude", 60)])
def test_robinhood_health_fails_closed(monkeypatch, error):
    def broken(*args, **kwargs):
        raise error

    monkeypatch.setattr(subprocess, "run", broken)
    assert preflight.robinhood_connected() is False
