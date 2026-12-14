from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app.errors import validation_error

REVERSED_RANGE_MESSAGE = "Debe ser igual o anterior a la fecha final."


def local_today(now: datetime, timezone: str) -> date:
    """The user's calendar day; the server's UTC date never decides it (spec 4.5)."""
    return now.astimezone(ZoneInfo(timezone)).date()


def check_range(first: date, last: date) -> None:
    if first > last:
        raise validation_error("from", REVERSED_RANGE_MESSAGE)


def days_between(first: date, last: date) -> list[date]:
    """Both ends included."""
    return [first + timedelta(days=offset) for offset in range((last - first).days + 1)]
