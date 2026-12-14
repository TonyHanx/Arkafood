from datetime import date, datetime
from zoneinfo import ZoneInfo


def local_today(now: datetime, timezone: str) -> date:
    """The user's calendar day; the server's UTC date never decides it (spec 4.5)."""
    return now.astimezone(ZoneInfo(timezone)).date()
