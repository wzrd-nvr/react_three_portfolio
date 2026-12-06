from datetime import UTC, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest

from lib.market_hours import is_open

ET = ZoneInfo("America/New_York")


@pytest.mark.parametrize(
    ("moment", "expected"),
    [
        (datetime(2026, 11, 18, 12, 0, tzinfo=ET), True),
        (datetime(2026, 11, 18, 9, 29, 59, tzinfo=ET), False),
        (datetime(2026, 11, 18, 9, 30, 0, tzinfo=ET), True),
        (datetime(2026, 11, 18, 15, 59, 59, tzinfo=ET), True),
        (datetime(2026, 11, 18, 16, 0, 0, tzinfo=ET), False),
        (datetime(2026, 11, 21, 12, 0, tzinfo=ET), False),
        (datetime(2026, 11, 26, 12, 0, tzinfo=ET), False),
        (datetime(2026, 11, 27, 12, 59, 59, tzinfo=ET), True),
        (datetime(2026, 11, 27, 13, 0, 0, tzinfo=ET), False),
    ],
    ids=[
        "midday", "before-open", "at-open", "before-close", "at-close",
        "weekend", "thanksgiving", "half-day-before-close", "half-day-at-close",
    ],
)  # fmt: skip
def test_regular_session(moment, expected):
    assert is_open(moment) is expected


def test_any_timezone_gives_the_same_answer():
    moment = datetime(2026, 11, 18, 14, 30, tzinfo=UTC)
    assert is_open(moment) is True
    assert is_open(moment.astimezone(timezone(timedelta(hours=9)))) is True


def test_naive_times_are_rejected():
    with pytest.raises(ValueError):
        is_open(datetime(2026, 11, 18, 12, 0))
