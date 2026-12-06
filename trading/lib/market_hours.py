from datetime import datetime


def is_open(now: datetime) -> bool:
    # Imported here because pandas is slow to load and only orders need it.
    import exchange_calendars
    import pandas as pd

    if now.tzinfo is None:
        raise ValueError("now must be timezone-aware")
    return bool(exchange_calendars.get_calendar("XNYS").is_open_on_minute(pd.Timestamp(now).tz_convert("UTC")))
