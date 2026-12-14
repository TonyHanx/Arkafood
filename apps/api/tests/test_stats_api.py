from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, select
from sqlalchemy.orm import Session

from app.models import Food, MealEntry, NutritionTarget, User
from tests.conftest import Clock, create_user, log_in
from tests.test_diary_api import add_entry, food
from tests.test_profile_api import CASE_A_TARGETS, save_profile

DAILY_URL = "/api/v1/stats/daily"
SUMMARY_URL = "/api/v1/stats/summary"
TODAY = date(2026, 9, 24)
NO_TOTALS = {"kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0, "fiber_g": 0, "alcohol_g": 0}


def days_ago(days: int) -> date:
    return TODAY - timedelta(days=days)


class Diary:
    """Writes entries with exact nutrients, so every expected average can be worked out
    by hand."""

    def __init__(self, session: Session, user: User) -> None:
        self.session = session
        self.user = user
        self.food = session.scalars(select(Food).limit(1)).one()

    def log(self, day: date, kcal: str, protein_g: str = "0", **values: Any) -> None:
        nutrients = dict.fromkeys(
            ("carbs_g", "fat_g", "fiber_g", "alcohol_g", "animal_protein_g"), Decimal(0)
        )
        self.session.add(
            MealEntry(
                user_id=self.user.id,
                date=day,
                meal="lunch",
                food_id=self.food.id,
                food_name=self.food.name,
                quantity_g=Decimal(100),
                serving_label=self.food.serving_label,
                serving_g=self.food.serving_g,
                **nutrients | {"kcal": Decimal(kcal), "protein_g": Decimal(protein_g)} | values,
            )
        )
        self.session.flush()

    def start_targets(self, day: date, kcal: int, protein_g: int) -> None:
        self.session.add(
            NutritionTarget(
                user_id=self.user.id,
                effective_from=day,
                kcal=kcal,
                protein_g=protein_g,
                carbs_g=300,
                fat_g=80,
                fiber_g=28,
                is_custom=True,
                floor_applied=False,
            )
        )
        self.session.flush()


@pytest.fixture
def diary(catalog_session: Session, catalog_user: User) -> Diary:
    return Diary(catalog_session, catalog_user)


@pytest.fixture
def other_client(
    catalog_session: Session, catalog_client: TestClient, test_password_hash: str
) -> Iterator[TestClient]:
    other = create_user(catalog_session, test_password_hash, "beto@correo.com")
    with TestClient(catalog_client.app) as client:
        yield log_in(client, other)


def daily(client: TestClient, first: date, last: date) -> list[dict[str, Any]]:
    response = client.get(DAILY_URL, params={"from": str(first), "to": str(last)})
    assert response.status_code == 200, response.text
    return response.json()


def summary(client: TestClient, days: int = 7) -> dict[str, Any]:
    response = client.get(SUMMARY_URL, params={"days": days})
    assert response.status_code == 200, response.text
    return response.json()


def details_of(response: Any) -> dict[str, str]:
    assert response.status_code == 422, response.text
    return response.json()["error"]["details"]


def test_the_day_from_the_spec(catalog_client: TestClient, catalog_session: Session) -> None:
    save_profile(catalog_client, weight_kg=75)
    pan, huevo, lomo = (
        food(catalog_session, slug) for slug in ("pan_frances", "huevo_frito", "lomo_saltado")
    )
    add_entry(catalog_client, pan.id, servings=2)
    add_entry(catalog_client, huevo.id)
    add_entry(catalog_client, lomo.id, meal="lunch")

    assert daily(catalog_client, TODAY, TODAY) == [
        {
            "date": "2026-09-24",
            "has_entries": True,
            "targets": CASE_A_TARGETS,
            "totals": {
                "kcal": 1316.1,
                "protein_g": 59.1,
                "carbs_g": 144.3,
                "fat_g": 55.3,
                "fiber_g": 9.2,
                "alcohol_g": 0,
            },
            "animal_g": 41.6,
            "plant_g": 17.5,
        }
    ]


def test_days_without_entries_are_marked(catalog_client: TestClient, diary: Diary) -> None:
    diary.log(days_ago(2), "1000")
    diary.log(days_ago(2), "500.5")
    diary.log(days_ago(1), "900", deleted_at=datetime.now(UTC))

    days = daily(catalog_client, days_ago(2), TODAY)

    assert [(day["date"], day["has_entries"], day["totals"]["kcal"]) for day in days] == [
        ("2026-09-22", True, 1500.5),
        ("2026-09-23", False, 0),
        ("2026-09-24", False, 0),
    ]
    assert days[1]["totals"] == NO_TOTALS


def test_each_day_has_the_targets_of_its_time(catalog_client: TestClient, diary: Diary) -> None:
    diary.start_targets(days_ago(3), 2000, 100)
    diary.start_targets(days_ago(1), 2500, 120)

    days = daily(catalog_client, days_ago(5), TODAY)

    assert [day["targets"]["kcal"] for day in days] == [2000, 2000, 2000, 2000, 2500, 2500]


def test_days_before_the_onboarding_have_no_targets(catalog_client: TestClient) -> None:
    assert daily(catalog_client, TODAY, TODAY)[0]["targets"] is None


def seed_month(diary: Diary) -> None:
    """Targets go from 2,000 kcal and 100 g to 2,500 kcal and 150 g four days ago."""
    diary.start_targets(days_ago(40), 2000, 100)
    diary.start_targets(days_ago(4), 2500, 150)
    diary.log(days_ago(31), "9000", "900")
    diary.log(days_ago(30), "1800", "100")
    diary.log(days_ago(10), "2201", "99.9999")
    diary.log(days_ago(7), "2200", "130", carbs_g=Decimal("200"))
    diary.log(days_ago(5), "1500", "60")
    diary.log(days_ago(5), "299.9", "20")
    diary.log(days_ago(4), "2250", "150", carbs_g=Decimal("100"))
    diary.log(days_ago(1), "1000", "160", fiber_g=Decimal("10"))
    diary.log(days_ago(1), "5000", "500", deleted_at=datetime.now(UTC))
    diary.log(TODAY, "100", "1")


def test_averages_of_the_last_7_days(catalog_client: TestClient, diary: Diary) -> None:
    seed_month(diary)

    assert summary(catalog_client) == {
        "start_date": "2026-09-17",
        "end_date": "2026-09-23",
        "logged_days": 4,
        "averages": {
            "kcal": 1812.5,  # (2200 + 1799.9 + 2250 + 1000) / 4 = 1812.475
            "protein_g": 130,
            "carbs_g": 75,
            "fat_g": 0,
            "fiber_g": 2.5,
            "alcohol_g": 0,
        },
        "kcal_on_target": {"days": 2, "pct": 50},
        "protein_on_target": {"days": 3, "pct": 75},
    }


def test_averages_of_the_last_30_days(catalog_client: TestClient, diary: Diary) -> None:
    seed_month(diary)

    month = summary(catalog_client, 30)

    assert (month["start_date"], month["end_date"]) == ("2026-08-25", "2026-09-23")
    assert month["logged_days"] == 6
    assert month["averages"]["kcal"] == 1875.2  # 11250.9 / 6 = 1875.15
    assert month["averages"]["protein_g"] == 120  # 719.9999 / 6
    assert month["kcal_on_target"] == {"days": 3, "pct": 50}
    assert month["protein_on_target"] == {"days": 4, "pct": 67}


def test_nothing_logged_gives_no_averages(catalog_client: TestClient, diary: Diary) -> None:
    diary.start_targets(days_ago(40), 2000, 100)
    diary.log(TODAY, "2000", "100")

    week = summary(catalog_client)

    assert week["logged_days"] == 0
    assert week["averages"] is None
    assert week["kcal_on_target"] is None
    assert week["protein_on_target"] is None


def test_the_summary_ends_yesterday_in_lima(
    catalog_client: TestClient, diary: Diary, clock: Clock
) -> None:
    diary.log(TODAY, "2000")
    clock.now = datetime(2026, 9, 25, 4, 59, tzinfo=UTC)
    assert summary(catalog_client)["logged_days"] == 0

    clock.now += timedelta(minutes=1)

    assert summary(catalog_client)["logged_days"] == 1


def test_stats_never_include_another_person(
    catalog_client: TestClient, other_client: TestClient, diary: Diary
) -> None:
    diary.start_targets(days_ago(40), 2000, 100)
    diary.log(days_ago(1), "2000", "100")

    assert summary(catalog_client)["logged_days"] == 1
    assert summary(other_client)["logged_days"] == 0
    day = daily(other_client, days_ago(1), days_ago(1))[0]
    assert (day["has_entries"], day["targets"]) == (False, None)


def test_a_long_range_takes_the_same_queries_as_a_short_one(
    catalog_client: TestClient, catalog_session: Session, diary: Diary
) -> None:
    seed_month(diary)

    def count_queries(first: date) -> int:
        # As in a real request: nothing is loaded in the session beforehand.
        catalog_session.expire_all()
        statements: list[str] = []
        connection = catalog_session.connection()

        def record(_conn: Any, _cursor: Any, statement: str, *_: Any) -> None:
            if statement.startswith("SELECT"):
                statements.append(statement)

        event.listen(connection, "before_cursor_execute", record)
        try:
            daily(catalog_client, first, TODAY)
        finally:
            event.remove(connection, "before_cursor_execute", record)
        return len(statements)

    assert count_queries(TODAY) == count_queries(days_ago(91))


@pytest.mark.parametrize(
    ("params", "expected"),
    [
        (
            {"from": "2026-06-24", "to": "2026-09-24"},
            {"from": "Pide como máximo 92 días."},
        ),
        (
            {"from": "2026-09-24", "to": "2026-09-23"},
            {"from": "Debe ser igual o anterior a la fecha final."},
        ),
        ({"to": "2026-09-23"}, {"from": "Este campo es obligatorio."}),
    ],
)
def test_ranges_are_checked(
    catalog_client: TestClient, params: dict[str, str], expected: dict[str, str]
) -> None:
    assert details_of(catalog_client.get(DAILY_URL, params=params)) == expected


def test_92_days_fit(catalog_client: TestClient) -> None:
    assert len(daily(catalog_client, days_ago(91), TODAY)) == 92


@pytest.mark.parametrize("days", [0, 8, "siete"])
def test_the_summary_covers_7_or_30_days(catalog_client: TestClient, days: object) -> None:
    response = catalog_client.get(SUMMARY_URL, params={"days": days})

    assert details_of(response) == {"days": "Elige uno de los valores permitidos."}
