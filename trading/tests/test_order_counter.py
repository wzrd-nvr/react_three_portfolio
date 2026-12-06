from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime

import pytest

from lib import order_counter

DAY = "2026-11-18"


def count(db):
    snapshot = db.collection("order_counts").document(DAY).get()
    return snapshot.to_dict()["count"] if snapshot.exists else 0


@pytest.mark.parametrize(
    ("moment", "expected"),
    [
        (datetime(2026, 11, 18, 4, 59, tzinfo=UTC), "2026-11-17"),
        (datetime(2026, 11, 18, 5, 0, tzinfo=UTC), "2026-11-18"),
        (datetime(2026, 7, 1, 3, 59, tzinfo=UTC), "2026-06-30"),
        (datetime(2026, 7, 1, 4, 0, tzinfo=UTC), "2026-07-01"),
    ],
)
def test_the_date_follows_eastern_time(moment, expected):
    assert order_counter.et_date(moment) == expected


def test_reserves_until_the_limit_then_denies(emulator_db):
    assert [order_counter.reserve(emulator_db, DAY, 2) for _ in range(3)] == [True, True, False]
    assert count(emulator_db) == 2
    assert emulator_db.collection("order_counts").document(DAY).get().to_dict()["updated_at"]


def test_a_zero_limit_writes_nothing(emulator_db):
    assert order_counter.reserve(emulator_db, DAY, 0) is False
    assert not emulator_db.collection("order_counts").document(DAY).get().exists


def test_days_are_counted_separately(emulator_db):
    assert order_counter.reserve(emulator_db, DAY, 1) is True
    assert order_counter.reserve(emulator_db, "2026-11-19", 1) is True


@pytest.mark.parametrize("stored", [{"count": "1"}, {"count": True}, {"count": -1}, {"count": 1.5}, {}])
def test_an_invalid_stored_count_raises_and_is_not_changed(emulator_db, stored):
    document = emulator_db.collection("order_counts").document(DAY)
    document.set(stored)
    with pytest.raises((ValueError, KeyError)):
        order_counter.reserve(emulator_db, DAY, 3)
    assert document.get().to_dict() == stored


def test_parallel_reservations_never_exceed_the_limit(emulator_db):
    def attempt(_):
        try:
            return order_counter.reserve(emulator_db, DAY, 3)
        except Exception:
            return False

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(attempt, range(8)))
    assert sum(results) == count(emulator_db)
    assert count(emulator_db) <= 3
