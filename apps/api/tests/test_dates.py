from datetime import UTC, date, datetime

import pytest

from app.services.dates import local_today


@pytest.mark.parametrize(
    ("now", "today"),
    [
        (datetime(2026, 9, 25, 4, 59, tzinfo=UTC), date(2026, 9, 24)),
        (datetime(2026, 9, 25, 5, 0, tzinfo=UTC), date(2026, 9, 25)),
    ],
)
def test_the_day_changes_at_lima_midnight_not_utc(now: datetime, today: date) -> None:
    assert local_today(now, "America/Lima") == today
