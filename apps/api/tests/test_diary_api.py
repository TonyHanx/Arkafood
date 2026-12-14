import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, func, select
from sqlalchemy.orm import Session

from app.models import Food, MealEntry, User, WeightLog
from tests.conftest import Clock, create_user, create_user_food, log_in
from tests.test_profile_api import CASE_A_TARGETS, save_profile

DIARY_URL = "/api/v1/diary"
ENTRIES_URL = f"{DIARY_URL}/entries"
TODAY = "2026-09-24"
YESTERDAY = "2026-09-23"
TOMORROW = "2026-09-25"
MEALS = ["breakfast", "mid_morning", "lunch", "afternoon_snack", "dinner"]
ZERO_MACROS = {"kcal": 0, "protein_g": 0, "carbs_g": 0, "fat_g": 0}
ENTRY_NOT_FOUND = "No encontramos ese registro."


def food(session: Session, slug: str) -> Food:
    return session.scalars(select(Food).where(Food.slug == slug)).one()


@pytest.fixture
def pan(catalog_session: Session) -> Food:
    return food(catalog_session, "pan_frances")


@pytest.fixture
def other_client(
    catalog_session: Session, catalog_client: TestClient, test_password_hash: str
) -> Iterator[TestClient]:
    other = create_user(catalog_session, test_password_hash, "beto@correo.com")
    with TestClient(catalog_client.app) as client:
        yield log_in(client, other)


def post_entry(client: TestClient, food_id: object, /, **body: Any) -> Any:
    defaults = {"date": TODAY, "meal": "breakfast", "food_id": str(food_id)}
    if "quantity_g" not in body:
        defaults["servings"] = 1
    return client.post(ENTRIES_URL, json=defaults | body)


def add_entry(client: TestClient, food_id: object, **body: Any) -> dict[str, Any]:
    response = post_entry(client, food_id, **body)
    assert response.status_code == 201, response.text
    return response.json()


def read_day(client: TestClient, day: str = TODAY) -> dict[str, Any]:
    response = client.get(f"{DIARY_URL}/{day}")
    assert response.status_code == 200, response.text
    return response.json()


def meal_kcal(day: dict[str, Any]) -> dict[str, float]:
    return {meal["meal"]: meal["totals"]["kcal"] for meal in day["meals"]}


def error_of(response: Any) -> tuple[int, str]:
    return response.status_code, response.json()["error"]["message"]


def details_of(response: Any) -> dict[str, str]:
    assert response.status_code == 422, response.text
    return response.json()["error"]["details"]


def test_the_day_from_the_spec(catalog_client: TestClient, catalog_session: Session) -> None:
    save_profile(catalog_client, weight_kg=75)
    pan, huevo, lomo = (
        food(catalog_session, slug) for slug in ("pan_frances", "huevo_frito", "lomo_saltado")
    )
    pan_entry = add_entry(catalog_client, pan.id, servings=2)
    add_entry(catalog_client, huevo.id)
    add_entry(catalog_client, lomo.id, meal="lunch")

    day = read_day(catalog_client)

    assert day["date"] == TODAY
    assert day["targets"] == CASE_A_TARGETS
    assert day["totals"] == {
        "kcal": 1316.1,
        "protein_g": 59.1,
        "carbs_g": 144.3,
        "fat_g": 55.3,
        "fiber_g": 9.2,
        "alcohol_g": 0,
    }
    assert day["remaining"] == {
        "kcal": 1963.9,
        "protein_g": 75.9,
        "carbs_g": 335.7,
        "fat_g": 35.7,
    }
    assert day["protein"] == {
        "animal_g": 41.6,
        "plant_g": 17.5,
        "animal_pct": 70,
        "per_meal_reference_g": 30,
        "by_meal": [
            {"meal": "breakfast", "protein_g": 12.7},
            {"meal": "lunch", "protein_g": 46.4},
        ],
        "top_foods": [
            {"food_id": str(lomo.id), "name": lomo.name, "protein_g": 46.4},
            {"food_id": str(huevo.id), "name": "Huevo frito", "protein_g": 6.8},
            {"food_id": str(pan.id), "name": "Pan francés", "protein_g": 5.9},
        ],
    }
    assert [meal["meal"] for meal in day["meals"]] == MEALS
    breakfast = day["meals"][0]
    assert breakfast["totals"] == {
        "kcal": 273.8,
        "protein_g": 12.7,
        "carbs_g": 32.0,
        "fat_g": 10.1,
    }
    assert [entry["food_name"] for entry in breakfast["entries"]] == ["Pan francés", "Huevo frito"]
    assert breakfast["entries"][0] == {
        "id": pan_entry["id"],
        "food_id": str(pan.id),
        "food_name": "Pan francés",
        "quantity_g": 60,
        "servings": 2,
        "serving_label": "1 unidad",
        "serving_g": 30,
        "kcal": 175.8,
        "protein_g": 5.94,
        "carbs_g": 31.62,
        "fat_g": 2.58,
        "fiber_g": 1.38,
        "alcohol_g": 0,
        "animal_protein_g": 0,
    }
    assert day["meals"][1] == {"meal": "mid_morning", "totals": ZERO_MACROS, "entries": []}


def test_an_empty_day_without_a_profile(catalog_client: TestClient) -> None:
    day = read_day(catalog_client)

    assert (day["targets"], day["remaining"]) == (None, None)
    assert day["totals"] == ZERO_MACROS | {"fiber_g": 0, "alcohol_g": 0}
    assert day["protein"] == {
        "animal_g": 0,
        "plant_g": 0,
        "animal_pct": 0,
        "per_meal_reference_g": None,
        "by_meal": [],
        "top_foods": [],
    }
    assert [(meal["meal"], meal["entries"]) for meal in day["meals"]] == [
        (meal, []) for meal in MEALS
    ]


def test_three_panes_instead_of_two(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id, servings=2)
    assert meal_kcal(read_day(catalog_client))["breakfast"] == 175.8

    response = catalog_client.patch(f"{ENTRIES_URL}/{entry['id']}", json={"servings": 3})

    assert response.status_code == 200
    changed = response.json()
    assert (changed["servings"], changed["quantity_g"], changed["kcal"]) == (3, 90, 263.7)
    assert meal_kcal(read_day(catalog_client))["breakfast"] == 263.7


def test_moving_an_entry_updates_both_meals(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id, servings=2)
    add_entry(catalog_client, pan.id, servings=1)

    response = catalog_client.patch(f"{ENTRIES_URL}/{entry['id']}", json={"meal": "lunch"})

    assert response.status_code == 200
    assert (response.json()["meal"], response.json()["servings"]) == ("lunch", 2)
    kcal = meal_kcal(read_day(catalog_client))
    assert (kcal["breakfast"], kcal["lunch"]) == (87.9, 175.8)


def test_moving_an_entry_to_another_day(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id)

    response = catalog_client.patch(f"{ENTRIES_URL}/{entry['id']}", json={"date": YESTERDAY})

    assert response.json()["date"] == YESTERDAY
    assert read_day(catalog_client)["totals"]["kcal"] == 0
    assert read_day(catalog_client, YESTERDAY)["totals"]["kcal"] == 87.9


def test_editing_the_food_never_changes_the_past(
    catalog_client: TestClient, catalog_session: Session, pan: Food
) -> None:
    entry = add_entry(catalog_client, pan.id, servings=2)
    pan.name, pan.kcal, pan.serving_g = "Pan de yema", Decimal(500), Decimal(80)
    pan.serving_label = "1 pan grande"
    catalog_session.flush()

    saved = read_day(catalog_client)["meals"][0]["entries"][0]
    assert (saved["food_name"], saved["serving_label"], saved["kcal"]) == (
        "Pan francés",
        "1 unidad",
        175.8,
    )

    changed = catalog_client.patch(f"{ENTRIES_URL}/{entry['id']}", json={"servings": 3}).json()
    assert (changed["quantity_g"], changed["kcal"]) == (90, 263.7)


def test_logging_by_grams(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id, quantity_g=45.5)

    assert (entry["quantity_g"], entry["servings"], entry["kcal"]) == (45.5, None, 133.32)
    assert (entry["serving_label"], entry["serving_g"]) == ("1 unidad", 30)


def test_switching_between_servings_and_grams(catalog_client: TestClient, pan: Food) -> None:
    url = f"{ENTRIES_URL}/{add_entry(catalog_client, pan.id, servings=2)['id']}"

    by_grams = catalog_client.patch(url, json={"quantity_g": 45}).json()
    by_servings = catalog_client.patch(url, json={"servings": 1.5}).json()

    assert (by_grams["quantity_g"], by_grams["servings"]) == (45, None)
    assert (by_servings["quantity_g"], by_servings["servings"]) == (45, 1.5)


@pytest.mark.parametrize("amount", [{}, {"servings": 1, "quantity_g": 30}])
def test_an_entry_needs_exactly_one_amount(
    catalog_client: TestClient, pan: Food, amount: dict[str, int]
) -> None:
    body = {"date": TODAY, "meal": "breakfast", "food_id": str(pan.id)} | amount

    assert details_of(catalog_client.post(ENTRIES_URL, json=body)) == {
        "quantity_g": "Indica la cantidad en porciones o en gramos, solo una de las dos."
    }


def test_a_change_takes_one_amount_at_most(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id)

    response = catalog_client.patch(
        f"{ENTRIES_URL}/{entry['id']}", json={"servings": 1, "quantity_g": 30}
    )

    assert list(details_of(response)) == ["quantity_g"]


@pytest.mark.parametrize(
    ("body", "field"),
    [
        ({"quantity_g": 0}, "quantity_g"),
        ({"quantity_g": 5000.1}, "quantity_g"),
        ({"quantity_g": 10.25}, "quantity_g"),
        ({"servings": 0}, "servings"),
        ({"servings": 1.255}, "servings"),
        ({"servings": 200}, "servings"),
        ({"meal": "brunch"}, "meal"),
        ({"date": "24/09/2026"}, "date"),
        ({"food_id": "pan"}, "food_id"),
    ],
)
def test_rejects_invalid_entries(
    catalog_client: TestClient, pan: Food, body: dict[str, Any], field: str
) -> None:
    assert list(details_of(post_entry(catalog_client, pan.id, **body))) == [field]


def test_servings_too_small_to_weigh_anything(
    catalog_client: TestClient, catalog_session: Session, pan: Food
) -> None:
    pan.serving_g = Decimal(4)
    catalog_session.flush()

    assert details_of(post_entry(catalog_client, pan.id, servings=0.01)) == {
        "servings": "La cantidad debe estar entre 0.1 y 5,000 g."
    }


def test_the_day_changes_at_midnight_in_lima(
    catalog_client: TestClient, clock: Clock, pan: Food
) -> None:
    # 23:30 in Lima, already the 25th in UTC.
    clock.now = datetime(2026, 9, 25, 4, 30, tzinfo=UTC)
    assert details_of(post_entry(catalog_client, pan.id, date=TOMORROW)) == {
        "date": "No puedes registrar comidas en una fecha futura."
    }

    clock.now = datetime(2026, 9, 25, 5, 0, tzinfo=UTC)
    assert post_entry(catalog_client, pan.id, date=TOMORROW).status_code == 201


def test_an_entry_cannot_move_to_the_future(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id)

    response = catalog_client.patch(f"{ENTRIES_URL}/{entry['id']}", json={"date": TOMORROW})

    assert list(details_of(response)) == ["date"]


def test_a_deleted_entry_stops_counting(
    catalog_client: TestClient, catalog_session: Session, pan: Food
) -> None:
    save_profile(catalog_client, weight_kg=75)
    entry = add_entry(catalog_client, pan.id, servings=2)
    add_entry(catalog_client, pan.id, meal="dinner")

    assert catalog_client.delete(f"{ENTRIES_URL}/{entry['id']}").status_code == 204

    day = read_day(catalog_client)
    assert day["totals"]["kcal"] == 87.9
    assert day["remaining"]["kcal"] == 3192.1
    assert day["meals"][0] == {"meal": "breakfast", "totals": ZERO_MACROS, "entries": []}
    assert day["protein"]["by_meal"] == [{"meal": "dinner", "protein_g": 3.0}]
    assert day["protein"]["top_foods"][0]["protein_g"] == 3.0
    assert catalog_session.scalar(select(func.count()).select_from(MealEntry)) == 2


def test_restoring_gives_back_the_same_day(
    catalog_client: TestClient, catalog_session: Session, pan: Food
) -> None:
    entry = add_entry(catalog_client, pan.id, servings=2)
    add_entry(catalog_client, pan.id, servings=1)
    before = read_day(catalog_client)
    catalog_client.delete(f"{ENTRIES_URL}/{entry['id']}")
    pan.kcal = Decimal(500)
    catalog_session.flush()

    response = catalog_client.post(f"{ENTRIES_URL}/{entry['id']}/restore")

    assert (response.status_code, response.json()) == (200, entry)
    assert read_day(catalog_client) == before


def test_restoring_twice_changes_nothing(catalog_client: TestClient, pan: Food) -> None:
    entry = add_entry(catalog_client, pan.id)

    response = catalog_client.post(f"{ENTRIES_URL}/{entry['id']}/restore")

    assert (response.status_code, response.json()) == (200, entry)


def test_a_deleted_entry_cannot_be_edited_or_deleted_again(
    catalog_client: TestClient, pan: Food
) -> None:
    url = f"{ENTRIES_URL}/{add_entry(catalog_client, pan.id)['id']}"
    catalog_client.delete(url)

    assert error_of(catalog_client.patch(url, json={"servings": 2})) == (404, ENTRY_NOT_FOUND)
    assert error_of(catalog_client.delete(url)) == (404, ENTRY_NOT_FOUND)


def test_another_user_cannot_see_or_touch_an_entry(
    catalog_client: TestClient, other_client: TestClient, pan: Food
) -> None:
    url = f"{ENTRIES_URL}/{add_entry(catalog_client, pan.id, servings=2)['id']}"

    assert read_day(other_client)["totals"]["kcal"] == 0
    assert error_of(other_client.patch(url, json={"servings": 9})) == (404, ENTRY_NOT_FOUND)
    assert error_of(other_client.delete(url)) == (404, ENTRY_NOT_FOUND)
    assert read_day(catalog_client)["totals"]["kcal"] == 175.8


def test_another_user_cannot_restore_an_entry(
    catalog_client: TestClient, other_client: TestClient, pan: Food
) -> None:
    url = f"{ENTRIES_URL}/{add_entry(catalog_client, pan.id)['id']}"
    catalog_client.delete(url)

    assert error_of(other_client.post(f"{url}/restore")) == (404, ENTRY_NOT_FOUND)
    assert read_day(catalog_client)["totals"]["kcal"] == 0


def test_a_missing_entry(catalog_client: TestClient) -> None:
    url = f"{ENTRIES_URL}/{uuid.uuid4()}"

    assert error_of(catalog_client.post(f"{url}/restore")) == (404, ENTRY_NOT_FOUND)


def test_only_visible_and_active_foods_can_be_logged(
    catalog_client: TestClient,
    other_client: TestClient,
    catalog_session: Session,
    catalog_user: User,
    pan: Food,
) -> None:
    own = create_user_food(catalog_session, catalog_user, "Mi whey")
    pan.is_archived = True
    catalog_session.flush()
    not_found = (404, "No encontramos ese alimento.")

    assert post_entry(catalog_client, own.id).status_code == 201
    assert error_of(post_entry(other_client, own.id)) == not_found
    assert error_of(post_entry(catalog_client, pan.id)) == not_found
    assert error_of(post_entry(catalog_client, uuid.uuid4())) == not_found


def test_top_foods_adds_up_entries_and_keeps_five(
    catalog_client: TestClient, catalog_session: Session, pan: Food
) -> None:
    others = catalog_session.scalars(
        select(Food).where(Food.protein_g > 20).order_by(Food.slug).limit(5)
    ).all()
    for other in others:
        add_entry(catalog_client, other.id, quantity_g=10)
    add_entry(catalog_client, pan.id, quantity_g=500)
    add_entry(catalog_client, pan.id, quantity_g=500, meal="dinner")

    top = read_day(catalog_client)["protein"]["top_foods"]

    assert len(top) == 5
    assert (top[0]["name"], top[0]["protein_g"]) == ("Pan francés", 99.0)
    assert top == sorted(top, key=lambda item: -item["protein_g"])


def test_the_reference_uses_the_weight_of_that_day(
    catalog_client: TestClient, catalog_session: Session, catalog_user: User
) -> None:
    for day, kg in ((date(2026, 9, 10), 80), (date(2026, 9, 20), 70)):
        catalog_session.add(WeightLog(user_id=catalog_user.id, date=day, weight_kg=Decimal(kg)))
    catalog_session.flush()

    references = {
        day: read_day(catalog_client, day)["protein"]["per_meal_reference_g"]
        for day in ("2026-09-01", "2026-09-19", "2026-09-20", TODAY)
    }

    assert references == {"2026-09-01": 32, "2026-09-19": 32, "2026-09-20": 28, TODAY: 28}


def test_the_number_of_queries_does_not_grow_with_the_entries(
    catalog_client: TestClient, catalog_session: Session, pan: Food
) -> None:
    def count_queries() -> int:
        # As in a real request: nothing is loaded in the session beforehand.
        catalog_session.expire_all()
        statements: list[str] = []
        connection = catalog_session.connection()

        def record(_conn: Any, _cursor: Any, statement: str, *_: Any) -> None:
            if statement.startswith("SELECT"):
                statements.append(statement)

        event.listen(connection, "before_cursor_execute", record)
        try:
            read_day(catalog_client)
        finally:
            event.remove(connection, "before_cursor_execute", record)
        return len(statements)

    save_profile(catalog_client, weight_kg=75)
    add_entry(catalog_client, pan.id)
    with_one_entry = count_queries()
    for other in catalog_session.scalars(select(Food).limit(10)).all():
        add_entry(catalog_client, other.id)
    catalog_session.expunge_all()

    assert 0 < with_one_entry == count_queries()


def test_deleting_an_account_deletes_its_foods_and_entries(
    catalog_client: TestClient, catalog_session: Session, catalog_user: User
) -> None:
    own = create_user_food(catalog_session, catalog_user, "Mi whey")
    add_entry(catalog_client, own.id)

    catalog_session.delete(catalog_user)
    catalog_session.flush()

    assert catalog_session.scalar(select(func.count()).select_from(MealEntry)) == 0


def test_the_day_must_be_a_date(catalog_client: TestClient) -> None:
    assert details_of(catalog_client.get(f"{DIARY_URL}/ayer")) == {
        "date": "Debe ser una fecha con el formato AAAA-MM-DD."
    }
