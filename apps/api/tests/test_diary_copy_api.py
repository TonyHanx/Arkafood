from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from tests.test_diary_api import (
    DIARY_URL,
    ENTRIES_URL,
    TODAY,
    TOMORROW,
    YESTERDAY,
    add_entry,
    details_of,
    error_of,
    food,
    read_day,
)
from tests.test_own_foods_api import FOODS_URL, create, whey

NOTHING_TO_COPY = (404, "No hay registros para copiar.")
SNAPSHOT_FIELDS = ("date", "id")


def copy(client: TestClient, day: str = TODAY, /, **body: Any) -> Any:
    return client.post(f"{DIARY_URL}/{day}/copy", json={"from_date": YESTERDAY} | body)


def copied(client: TestClient, day: str = TODAY, /, **body: Any) -> list[dict[str, Any]]:
    response = copy(client, day, **body)
    assert response.status_code == 201, response.text
    return response.json()


def without_identity(entry: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in entry.items() if key not in SNAPSHOT_FIELDS}


def meal_names(day: dict[str, Any]) -> dict[str, list[str]]:
    return {
        meal["meal"]: [entry["food_name"] for entry in meal["entries"]]
        for meal in day["meals"]
        if meal["entries"]
    }


def test_yesterdays_breakfast_is_repeated_in_one_request(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    pan, huevo, lomo = (
        food(catalog_session, slug) for slug in ("pan_frances", "huevo_frito", "lomo_saltado")
    )
    breakfast = [
        add_entry(catalog_client, pan.id, date=YESTERDAY, servings=2),
        add_entry(catalog_client, huevo.id, date=YESTERDAY, quantity_g=120),
    ]
    add_entry(catalog_client, lomo.id, date=YESTERDAY, meal="lunch")

    entries = copied(catalog_client, meal="breakfast")

    assert [without_identity(entry) for entry in entries] == [
        without_identity(entry) for entry in breakfast
    ]
    assert {entry["date"] for entry in entries} == {TODAY}
    assert {entry["id"] for entry in entries}.isdisjoint(entry["id"] for entry in breakfast)
    assert meal_names(read_day(catalog_client)) == {"breakfast": ["Pan francés", "Huevo frito"]}
    assert meal_names(read_day(catalog_client, YESTERDAY))["breakfast"] == [
        "Pan francés",
        "Huevo frito",
    ]


def test_a_whole_day_keeps_each_entry_in_its_meal_and_order(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    slugs = ("pan_frances", "huevo_frito", "palta", "lomo_saltado")
    pan, huevo, palta, lomo = (food(catalog_session, slug) for slug in slugs)
    for food_id, meal in ((pan.id, "breakfast"), (lomo.id, "lunch"), (huevo.id, "breakfast")):
        add_entry(catalog_client, food_id, date=YESTERDAY, meal=meal)
    add_entry(catalog_client, palta.id, date=TODAY, meal="dinner")

    copied(catalog_client)

    assert meal_names(read_day(catalog_client)) == {
        "breakfast": ["Pan francés", "Huevo frito"],
        "lunch": ["Lomo saltado con arroz y papas fritas"],
        "dinner": ["Palta"],
    }


def test_a_copy_repeats_what_was_eaten_even_if_the_food_changed(
    catalog_client: TestClient,
) -> None:
    own = create(catalog_client)
    logged = add_entry(catalog_client, own["id"], date=YESTERDAY)
    edited = catalog_client.put(
        f"{FOODS_URL}/{own['id']}", json=whey(kcal=130, name="Whey isolate")
    )
    assert edited.status_code == 200, edited.text
    assert catalog_client.delete(f"{FOODS_URL}/{own['id']}").status_code == 204

    [entry] = copied(catalog_client)

    assert without_identity(entry) == without_identity(logged)
    assert entry["food_name"] == "Mi whey"


def test_an_older_day_can_be_copied_to_a_past_day(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    add_entry(catalog_client, food(catalog_session, "palta").id, date="2026-09-01")

    [entry] = copied(catalog_client, YESTERDAY, from_date="2026-09-01")

    assert entry["date"] == YESTERDAY


def test_there_has_to_be_something_to_copy(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    pan = food(catalog_session, "pan_frances")
    entry = add_entry(catalog_client, pan.id, date=YESTERDAY, meal="lunch")

    assert error_of(copy(catalog_client, meal="breakfast")) == NOTHING_TO_COPY
    assert catalog_client.delete(f"{ENTRIES_URL}/{entry['id']}").status_code == 204
    assert error_of(copy(catalog_client)) == NOTHING_TO_COPY
    assert error_of(copy(catalog_client, from_date="2026-08-01")) == NOTHING_TO_COPY


def test_the_entries_of_other_users_are_not_copied(
    catalog_client: TestClient, catalog_session: Session, other_client: TestClient
) -> None:
    add_entry(other_client, food(catalog_session, "pan_frances").id, date=YESTERDAY)

    assert error_of(copy(catalog_client)) == NOTHING_TO_COPY
    assert read_day(catalog_client)["meals"][0]["entries"] == []


def test_a_copy_goes_to_another_day_that_is_not_in_the_future(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    add_entry(catalog_client, food(catalog_session, "pan_frances").id)

    assert details_of(copy(catalog_client, TOMORROW, from_date=TODAY)) == {
        "date": "No puedes registrar comidas en una fecha futura."
    }
    assert details_of(copy(catalog_client, TODAY, from_date=TODAY)) == {
        "from_date": "Elige otro día para copiar."
    }
    assert details_of(copy(catalog_client, meal="brunch")) == {
        "meal": "Elige uno de los valores permitidos."
    }
