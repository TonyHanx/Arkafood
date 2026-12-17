from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Food
from tests.conftest import count_selects
from tests.test_diary_api import (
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

SAVED_URL = "/api/v1/saved-meals"
NOT_FOUND = (404, "No encontramos esa comida guardada.")
NAME_TAKEN = "Ya tienes una comida guardada con ese nombre."
NOTHING_TO_SAVE = (404, "Esa comida no tiene alimentos para guardar.")
NOTHING_TO_LOG = (409, "Ninguno de sus alimentos sigue disponible.")


def save(client: TestClient, name: str = "Desayuno de gym", **body: Any) -> Any:
    return client.post(
        SAVED_URL, json={"name": name, "date": YESTERDAY, "meal": "breakfast"} | body
    )


def saved(client: TestClient, name: str = "Desayuno de gym", **body: Any) -> dict[str, Any]:
    response = save(client, name, **body)
    assert response.status_code == 201, response.text
    return response.json()


def log(client: TestClient, meal_id: str, **body: Any) -> Any:
    return client.post(
        f"{SAVED_URL}/{meal_id}/log", json={"date": TODAY, "meal": "breakfast"} | body
    )


def logged(client: TestClient, meal_id: str, **body: Any) -> dict[str, Any]:
    response = log(client, meal_id, **body)
    assert response.status_code == 201, response.text
    return response.json()


def listed(client: TestClient) -> list[dict[str, Any]]:
    response = client.get(SAVED_URL)
    assert response.status_code == 200, response.text
    return response.json()


def item_amounts(meal: dict[str, Any]) -> list[tuple[str, float, float | None, str]]:
    return [
        (item["food_name"], item["quantity_g"], item["servings"], item["serving_label"])
        for item in meal["items"]
    ]


@pytest.fixture
def pan(catalog_session: Session) -> Food:
    return food(catalog_session, "pan_frances")


@pytest.fixture
def huevo(catalog_session: Session) -> Food:
    return food(catalog_session, "huevo_frito")


def test_a_meal_is_saved_with_the_amounts_as_written(
    catalog_client: TestClient, pan: Food, huevo: Food
) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY, servings=2)
    add_entry(catalog_client, huevo.id, date=YESTERDAY, quantity_g=120)
    add_entry(catalog_client, huevo.id, date=YESTERDAY, meal="lunch")

    meal = saved(catalog_client)

    assert meal["name"] == "Desayuno de gym"
    assert item_amounts(meal) == [
        ("Pan francés", 60.0, 2.0, "1 unidad"),
        ("Huevo frito", 120.0, None, "1 unidad"),
    ]
    assert [item["kcal"] for item in meal["items"]] == [175.8, 235.2]
    assert meal["totals"] == {"kcal": 411.0, "protein_g": 22.3, "carbs_g": 32.6, "fat_g": 20.6}
    assert listed(catalog_client) == [meal]


def test_logging_repeats_the_amounts_with_the_current_values(
    catalog_client: TestClient, pan: Food
) -> None:
    own = create(catalog_client, extra_servings=[{"label": "1 cucharada", "grams": 10}])
    spoon = own["extra_servings"][0]
    add_entry(catalog_client, own["id"], date=YESTERDAY, servings=3, serving_id=spoon["id"])
    add_entry(catalog_client, pan.id, date=YESTERDAY, servings=2)
    meal = saved(catalog_client)
    new_label = whey(
        name="Whey isolate",
        nutrients_per="100g",
        kcal=380,
        protein_g=75,
        carbs_g=8,
        fat_g=5,
        extra_servings=[{"label": "1 cucharada", "grams": 12}],
    )
    edited = catalog_client.put(f"{FOODS_URL}/{own['id']}", json=new_label)
    assert edited.status_code == 200, edited.text

    result = logged(catalog_client, meal["id"], meal="lunch")

    assert result["skipped"] == []
    entries = result["entries"]
    assert [(entry["meal"], entry["date"]) for entry in entries] == [("lunch", TODAY)] * 2
    assert [
        (entry["food_name"], entry["servings"], entry["serving_label"], entry["serving_g"])
        for entry in entries
    ] == [("Whey isolate", 3.0, "1 cucharada", 10.0), ("Pan francés", 2.0, "1 unidad", 30.0)]
    assert entries[0]["kcal"] == 114.0
    assert [entry["food_name"] for entry in read_day(catalog_client)["meals"][2]["entries"]] == [
        "Whey isolate",
        "Pan francés",
    ]


def test_archived_foods_are_shown_but_not_logged(catalog_client: TestClient, pan: Food) -> None:
    own = create(catalog_client)
    add_entry(catalog_client, own["id"], date=YESTERDAY)
    add_entry(catalog_client, pan.id, date=YESTERDAY, servings=2)
    meal = saved(catalog_client)
    catalog_client.delete(f"{FOODS_URL}/{own['id']}")

    [listed_meal] = listed(catalog_client)
    result = logged(catalog_client, meal["id"])

    assert [item["available"] for item in listed_meal["items"]] == [False, True]
    assert listed_meal["totals"]["kcal"] == 175.8
    assert [entry["food_name"] for entry in result["entries"]] == ["Pan francés"]
    assert result["skipped"] == [{"food_id": own["id"], "food_name": "Mi whey"}]
    catalog_client.post(f"{FOODS_URL}/{own['id']}/restore")
    assert listed(catalog_client)[0]["totals"]["kcal"] == 295.8


def test_a_meal_of_archived_foods_only_cannot_be_logged(catalog_client: TestClient) -> None:
    own = create(catalog_client)
    add_entry(catalog_client, own["id"], date=YESTERDAY)
    meal = saved(catalog_client)
    catalog_client.delete(f"{FOODS_URL}/{own['id']}")

    assert error_of(log(catalog_client, meal["id"])) == NOTHING_TO_LOG
    assert read_day(catalog_client)["meals"][0]["entries"] == []


def test_saving_leaves_out_archived_foods_and_needs_one_food(
    catalog_client: TestClient, pan: Food
) -> None:
    own = create(catalog_client)
    add_entry(catalog_client, own["id"], date=YESTERDAY)
    catalog_client.delete(f"{FOODS_URL}/{own['id']}")

    assert error_of(save(catalog_client)) == NOTHING_TO_SAVE
    assert error_of(save(catalog_client, meal="lunch")) == NOTHING_TO_SAVE

    entry = add_entry(catalog_client, pan.id, date=YESTERDAY)
    assert item_amounts(saved(catalog_client)) == [("Pan francés", 30.0, 1.0, "1 unidad")]
    catalog_client.delete(f"/api/v1/diary/entries/{entry['id']}")
    assert error_of(save(catalog_client, "Otro desayuno")) == NOTHING_TO_SAVE


def test_your_saved_meals_need_different_names(catalog_client: TestClient, pan: Food) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    first = saved(catalog_client, "Desayuno de gym")
    second = saved(catalog_client, "Lonchera")

    response = save(catalog_client, " desayuno de GYM ")
    renamed = catalog_client.patch(f"{SAVED_URL}/{second['id']}", json={"name": "Désayuno de gym"})
    kept = catalog_client.patch(f"{SAVED_URL}/{first['id']}", json={"name": "Desayuno de Gym"})

    assert response.status_code == 409
    assert response.json()["error"]["details"] == {"name": NAME_TAKEN}
    assert renamed.status_code == 409
    assert kept.status_code == 200
    assert kept.json()["name"] == "Desayuno de Gym"


def test_deleting_and_restoring_a_saved_meal(catalog_client: TestClient, pan: Food) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    meal = saved(catalog_client)
    url = f"{SAVED_URL}/{meal['id']}"

    assert catalog_client.delete(url).status_code == 204
    assert listed(catalog_client) == []
    assert error_of(catalog_client.delete(url)) == NOT_FOUND
    assert error_of(catalog_client.patch(url, json={"name": "Otro"})) == NOT_FOUND
    assert error_of(log(catalog_client, meal["id"])) == NOT_FOUND

    restored = catalog_client.post(f"{url}/restore")
    again = catalog_client.post(f"{url}/restore")

    assert restored.status_code == again.status_code == 200
    assert restored.json() == again.json() == meal
    assert listed(catalog_client) == [meal]


def test_restoring_when_the_name_was_taken_again(catalog_client: TestClient, pan: Food) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    meal = saved(catalog_client)
    catalog_client.delete(f"{SAVED_URL}/{meal['id']}")
    saved(catalog_client)

    response = catalog_client.post(f"{SAVED_URL}/{meal['id']}/restore")

    assert error_of(response) == (409, NAME_TAKEN)


def test_saved_meals_belong_to_their_user(
    catalog_client: TestClient, other_client: TestClient, pan: Food
) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    meal = saved(catalog_client)
    url = f"{SAVED_URL}/{meal['id']}"

    assert listed(other_client) == []
    assert error_of(other_client.patch(url, json={"name": "Mío"})) == NOT_FOUND
    assert error_of(other_client.delete(url)) == NOT_FOUND
    assert error_of(other_client.post(f"{url}/restore")) == NOT_FOUND
    assert error_of(log(other_client, meal["id"])) == NOT_FOUND
    assert error_of(save(other_client)) == NOTHING_TO_SAVE
    assert listed(catalog_client) == [meal]


def test_the_name_and_the_day_are_checked(catalog_client: TestClient, pan: Food) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    meal = saved(catalog_client)

    assert details_of(save(catalog_client, "   ")) == {"name": "Este campo es obligatorio."}
    assert details_of(save(catalog_client, "x" * 61)) == {
        "name": "Debe tener como máximo 60 caracteres."
    }
    assert details_of(log(catalog_client, meal["id"], date=TOMORROW)) == {
        "date": "No puedes registrar comidas en una fecha futura."
    }
    assert details_of(catalog_client.post(f"{SAVED_URL}/abc/log", json={})) == {
        "meal_id": "Debe ser un identificador válido.",
        "date": "Este campo es obligatorio.",
        "meal": "Este campo es obligatorio.",
    }


def test_the_list_is_in_alphabetical_order(catalog_client: TestClient, pan: Food) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    for name in ("Cena ligera", "Ávena con plátano", "almuerzo"):
        saved(catalog_client, name)

    assert [meal["name"] for meal in listed(catalog_client)] == [
        "almuerzo",
        "Ávena con plátano",
        "Cena ligera",
    ]


def test_the_number_of_queries_does_not_grow_with_the_meals(
    catalog_client: TestClient, catalog_session: Session, pan: Food, huevo: Food
) -> None:
    add_entry(catalog_client, pan.id, date=YESTERDAY)
    add_entry(catalog_client, huevo.id, date=YESTERDAY)
    saved(catalog_client, "Primera")

    def list_queries() -> int:
        return count_selects(catalog_session, lambda: listed(catalog_client))

    one_meal = list_queries()
    for number in range(3):
        saved(catalog_client, f"Otra {number}")

    assert 0 < one_meal == list_queries()
