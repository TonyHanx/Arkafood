import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Food, User
from tests.conftest import count_selects, create_user, create_user_food, log_in
from tests.test_diary_api import add_entry, details_of, error_of, food, post_entry, read_day

FOODS_URL = "/api/v1/foods"
NOT_FOUND = (404, "No encontramos ese alimento.")
CATALOG_FOOD = (403, "Los alimentos de la base no se pueden editar.")
KCAL_MISMATCH = "Las calorías no cuadran con los macros. Revisa la etiqueta."
NAME_TAKEN = "Ya tienes un alimento con ese nombre."


def whey(**changes: Any) -> dict[str, Any]:
    """The label of a 33 g scoop of whey protein."""
    return {
        "name": "Mi whey",
        "category_id": "suplementos",
        "serving_label": "1 scoop",
        "serving_g": 33,
        "nutrients_per": "serving",
        "kcal": 120,
        "protein_g": 24,
        "carbs_g": 3,
        "fat_g": 1.5,
        "animal_protein_pct": 100,
    } | changes


def create(client: TestClient, **changes: Any) -> dict[str, Any]:
    response = client.post(FOODS_URL, json=whey(**changes))
    assert response.status_code == 201, response.text
    return response.json()


def search_names(client: TestClient, **params: Any) -> list[str]:
    response = client.get(FOODS_URL, params={"limit": 50} | params)
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


@pytest.fixture
def other_client(
    catalog_session: Session, catalog_client: TestClient, test_password_hash: str
) -> Iterator[TestClient]:
    other = create_user(catalog_session, test_password_hash, "beto@correo.com")
    with TestClient(catalog_client.app) as client:
        yield log_in(client, other)


@pytest.fixture
def pan(catalog_session: Session) -> Food:
    return food(catalog_session, "pan_frances")


def test_a_label_per_serving_is_kept_per_100_g(catalog_client: TestClient) -> None:
    created = create(catalog_client, extra_servings=[{"label": "1 cucharada", "grams": 10}])

    assert created["per_100g"] == {
        "kcal": 363.6,
        "protein_g": 72.73,
        "carbs_g": 9.09,
        "fat_g": 4.55,
        "fiber_g": 0.0,
        "alcohol_g": 0.0,
    }
    assert created["per_serving"]["protein_g"] == 24.0
    assert created["protein_group"] == "animal"
    assert created["high_protein"] is True
    assert created["data_origin"] == "usuario"
    assert created["state"] == "procesado"
    assert created["is_favorite"] is False
    assert [(s["label"], s["grams"]) for s in created["extra_servings"]] == [("1 cucharada", 10.0)]
    assert catalog_client.get(f"{FOODS_URL}/{created['id']}").json() == created


def test_a_label_per_100_g_is_kept_as_it_is(catalog_client: TestClient) -> None:
    created = create(
        catalog_client,
        nutrients_per="100g",
        kcal=380,
        protein_g=13,
        carbs_g=67,
        fat_g=7,
        fiber_g=10,
        animal_protein_pct=0,
        name="Avena",
        category_id="cereales",
    )

    assert created["per_100g"]["kcal"] == 380.0
    assert created["per_100g"]["fiber_g"] == 10.0
    assert created["protein_group"] == "vegetal"
    assert created["high_protein"] is False


def test_only_its_owner_sees_a_food(catalog_client: TestClient, other_client: TestClient) -> None:
    created = create(catalog_client)

    assert "Mi whey" in search_names(catalog_client, q="mi whey")
    assert "Mi whey" not in search_names(other_client, q="mi whey")
    assert error_of(other_client.get(f"{FOODS_URL}/{created['id']}")) == NOT_FOUND


@pytest.mark.parametrize(
    ("typo", "field", "message"),
    [
        (
            {"protein_g": 240},
            "macros",
            "Proteína, carbohidratos, grasa y alcohol suman 244.5 g, más que la porción "
            "de 33 g. Revisa si sobra un cero.",
        ),
        ({"carbs_g": 30}, "macros", None),
        ({"fat_g": 15}, "macros", None),
        (
            {"kcal": 1200},
            "kcal",
            "Son más de 900 kcal por cada 100 g, y ningún alimento llega a tanto. "
            "Revisa si sobra un cero.",
        ),
        ({"kcal": 12}, "confirm_kcal_mismatch", KCAL_MISMATCH),
    ],
)
def test_a_zero_too_many_or_too_few_is_caught(
    catalog_client: TestClient, typo: dict[str, Any], field: str, message: str | None
) -> None:
    details = details_of(catalog_client.post(FOODS_URL, json=whey(**typo)))

    assert list(details) == [field]
    if message is not None:
        assert details[field] == message


def test_the_macros_of_a_label_per_100_g_cannot_pass_100_g(catalog_client: TestClient) -> None:
    label = whey(nutrients_per="100g", kcal=360, protein_g=72, carbs_g=9, fat_g=5)

    assert catalog_client.post(FOODS_URL, json=label).status_code == 201
    details = details_of(
        catalog_client.post(FOODS_URL, json=label | {"protein_g": 720, "name": "Otro whey"})
    )
    assert details == {
        "macros": "Proteína, carbohidratos, grasa y alcohol suman 734 g, más que 100 g. "
        "Revisa si sobra un cero."
    }


def test_the_fiber_is_part_of_the_carbs(catalog_client: TestClient) -> None:
    chia = {
        "name": "Chía",
        "category_id": "frutos_secos_semillas",
        "nutrients_per": "100g",
        "kcal": 486,
        "protein_g": 16.5,
        "carbs_g": 42.1,
        "fat_g": 30.7,
        "animal_protein_pct": 0,
    }

    assert create(catalog_client, **chia, fiber_g=34.4)["per_100g"]["fiber_g"] == 34.4
    details = details_of(
        catalog_client.post(FOODS_URL, json=whey(**chia | {"fiber_g": 42.2, "name": "Chía 2"}))
    )
    assert details == {
        "fiber_g": "La fibra es parte de los carbohidratos totales: no puede ser mayor que ellos."
    }


def test_kcal_that_do_not_match_can_be_saved_on_purpose(catalog_client: TestClient) -> None:
    created = create(catalog_client, kcal=12, confirm_kcal_mismatch=True)

    assert created["per_100g"]["kcal"] == 36.4


def test_the_kcal_are_only_compared_when_the_rest_is_right(catalog_client: TestClient) -> None:
    details = details_of(
        catalog_client.post(FOODS_URL, json=whey(kcal=12, protein_g=240, category_id="nada"))
    )

    assert set(details) == {"macros", "category_id"}


def test_every_problem_comes_next_to_its_field(catalog_client: TestClient) -> None:
    body = whey(
        name=" ",
        serving_g=0,
        nutrients_per="taza",
        kcal=-1,
        animal_protein_pct=101,
        extra_servings=[{"label": "", "grams": 6000}],
    )

    details = details_of(catalog_client.post(FOODS_URL, json=body))

    assert set(details) == {
        "name",
        "serving_g",
        "nutrients_per",
        "kcal",
        "animal_protein_pct",
        "extra_servings.0.label",
        "extra_servings.0.grams",
    }


def test_servings_need_different_names(catalog_client: TestClient) -> None:
    servings = [
        {"label": "1 cucharada", "grams": 10},
        {"label": "1 Cucharada", "grams": 12},
        {"label": "1 SCOOP", "grams": 30},
    ]

    details = details_of(catalog_client.post(FOODS_URL, json=whey(extra_servings=servings)))

    assert details == {
        "extra_servings.1.label": "Ya hay una porción con ese nombre.",
        "extra_servings.2.label": "Ya hay una porción con ese nombre.",
    }


def test_a_food_has_8_extra_servings_at_most(catalog_client: TestClient) -> None:
    servings = [{"label": f"{n} cucharadas", "grams": n * 10} for n in range(1, 10)]

    assert "extra_servings" in details_of(
        catalog_client.post(FOODS_URL, json=whey(extra_servings=servings))
    )
    assert len(create(catalog_client, extra_servings=servings[:8])["extra_servings"]) == 8


def test_your_active_foods_need_different_names(
    catalog_client: TestClient, other_client: TestClient
) -> None:
    created = create(catalog_client)

    response = catalog_client.post(FOODS_URL, json=whey(name="  MI WHÉY "))

    assert response.status_code == 409
    assert response.json()["error"]["details"] == {"name": NAME_TAKEN}
    assert other_client.post(FOODS_URL, json=whey()).status_code == 201
    catalog_client.delete(f"{FOODS_URL}/{created['id']}")
    assert catalog_client.post(FOODS_URL, json=whey()).status_code == 201


def test_a_food_with_the_name_of_a_catalog_food(catalog_client: TestClient) -> None:
    assert create(catalog_client, name="Pan francés")["name"] == "Pan francés"


def test_editing_replaces_the_food_and_keeps_the_diary(catalog_client: TestClient) -> None:
    created = create(catalog_client, extra_servings=[{"label": "1 cucharada", "grams": 10}])
    entry = add_entry(catalog_client, created["id"])

    response = catalog_client.put(
        f"{FOODS_URL}/{created['id']}",
        json=whey(
            name="Mi whey isolate",
            kcal=110,
            protein_g=27,
            carbs_g=1,
            fat_g=0,
            extra_servings=[{"label": "Medio scoop", "grams": 16.5}],
        ),
    )

    assert response.status_code == 200, response.text
    edited = response.json()
    assert edited["name"] == "Mi whey isolate"
    assert edited["per_100g"]["protein_g"] == 81.82
    assert [s["label"] for s in edited["extra_servings"]] == ["Medio scoop"]
    logged = read_day(catalog_client)["meals"][0]["entries"][0]
    assert (logged["food_name"], logged["kcal"]) == ("Mi whey", entry["kcal"])


def test_editing_keeps_its_own_name(catalog_client: TestClient) -> None:
    created = create(catalog_client)

    response = catalog_client.put(f"{FOODS_URL}/{created['id']}", json=whey(kcal=125))

    assert response.status_code == 200, response.text


def test_editing_to_the_name_of_another_food(catalog_client: TestClient) -> None:
    create(catalog_client)
    other = create(catalog_client, name="Mi caseína")

    response = catalog_client.put(f"{FOODS_URL}/{other['id']}", json=whey())

    assert response.status_code == 409


def test_editing_checks_the_label_too(catalog_client: TestClient) -> None:
    created = create(catalog_client)

    response = catalog_client.put(f"{FOODS_URL}/{created['id']}", json=whey(kcal=12))

    assert details_of(response) == {"confirm_kcal_mismatch": KCAL_MISMATCH}


def test_only_your_active_foods_can_be_edited_or_deleted(
    catalog_client: TestClient, other_client: TestClient, pan: Food
) -> None:
    created = create(catalog_client)
    mine = f"{FOODS_URL}/{created['id']}"
    catalog = f"{FOODS_URL}/{pan.id}"

    assert error_of(catalog_client.put(catalog, json=whey())) == CATALOG_FOOD
    assert error_of(catalog_client.delete(catalog)) == CATALOG_FOOD
    assert error_of(catalog_client.post(f"{catalog}/restore")) == CATALOG_FOOD
    assert error_of(other_client.put(mine, json=whey())) == NOT_FOUND
    assert error_of(other_client.delete(mine)) == NOT_FOUND
    assert error_of(other_client.post(f"{mine}/restore")) == NOT_FOUND
    assert catalog_client.delete(mine).status_code == 204
    assert error_of(catalog_client.put(mine, json=whey())) == NOT_FOUND
    assert error_of(catalog_client.delete(mine)) == NOT_FOUND
    assert error_of(catalog_client.delete(f"{FOODS_URL}/{uuid.uuid4()}")) == NOT_FOUND


def test_deleting_archives_and_restoring_gives_it_back(catalog_client: TestClient) -> None:
    created = create(catalog_client)
    url = f"{FOODS_URL}/{created['id']}"
    add_entry(catalog_client, created["id"])

    assert catalog_client.delete(url).status_code == 204
    assert "Mi whey" not in search_names(catalog_client, mine=True)
    assert catalog_client.get(url).json()["is_archived"] is True
    assert error_of(post_entry(catalog_client, created["id"])) == NOT_FOUND
    assert read_day(catalog_client)["meals"][0]["entries"][0]["food_name"] == "Mi whey"

    restored = catalog_client.post(f"{url}/restore")
    assert restored.status_code == 200
    assert restored.json()["is_archived"] is False
    assert catalog_client.post(f"{url}/restore").json() == restored.json()
    assert post_entry(catalog_client, created["id"]).status_code == 201


def test_restoring_when_the_name_was_taken_again(catalog_client: TestClient) -> None:
    created = create(catalog_client)
    catalog_client.delete(f"{FOODS_URL}/{created['id']}")
    create(catalog_client)

    response = catalog_client.post(f"{FOODS_URL}/{created['id']}/restore")

    assert response.status_code == 409
    assert response.json()["error"]["details"] == {"name": NAME_TAKEN}


def test_mine_lists_only_your_active_foods(
    catalog_client: TestClient, other_client: TestClient
) -> None:
    create(catalog_client)
    archived = create(catalog_client, name="Mi caseína")
    catalog_client.delete(f"{FOODS_URL}/{archived['id']}")
    create(other_client, name="Whey de Beto")

    assert search_names(catalog_client, mine=True) == ["Mi whey"]


def test_favorites_belong_to_each_user(
    catalog_client: TestClient, other_client: TestClient, pan: Food
) -> None:
    url = f"{FOODS_URL}/{pan.id}/favorite"

    assert catalog_client.put(url).status_code == 204
    assert catalog_client.put(url).status_code == 204

    assert search_names(catalog_client, favorite=True) == ["Pan francés"]
    assert catalog_client.get(f"{FOODS_URL}/{pan.id}").json()["is_favorite"] is True
    assert search_names(other_client, favorite=True) == []
    assert other_client.get(f"{FOODS_URL}/{pan.id}").json()["is_favorite"] is False
    found = catalog_client.get(FOODS_URL, params={"q": "pan frances"}).json()["items"]
    assert {item["name"]: item["is_favorite"] for item in found}["Pan francés"] is True

    assert catalog_client.delete(url).status_code == 204
    assert catalog_client.delete(url).status_code == 204
    assert search_names(catalog_client, favorite=True) == []


def test_favorites_of_hidden_or_archived_foods(
    catalog_client: TestClient, other_client: TestClient
) -> None:
    created = create(catalog_client)
    url = f"{FOODS_URL}/{created['id']}/favorite"
    catalog_client.put(url)

    assert error_of(other_client.put(url)) == NOT_FOUND
    assert error_of(other_client.delete(url)) == NOT_FOUND
    catalog_client.delete(f"{FOODS_URL}/{created['id']}")
    assert search_names(catalog_client, favorite=True) == []
    assert error_of(catalog_client.put(url)) == NOT_FOUND
    assert catalog_client.delete(url).status_code == 204
    assert error_of(catalog_client.put(f"{FOODS_URL}/{uuid.uuid4()}/favorite")) == NOT_FOUND


def test_logging_with_an_extra_serving(catalog_client: TestClient) -> None:
    created = create(catalog_client, extra_servings=[{"label": "1 cucharada", "grams": 10}])
    spoon = created["extra_servings"][0]["id"]

    entry = add_entry(catalog_client, created["id"], servings=2, serving_id=spoon)

    assert (entry["serving_label"], entry["serving_g"], entry["quantity_g"]) == (
        "1 cucharada",
        10.0,
        20.0,
    )
    assert entry["kcal"] == 72.72
    edited = catalog_client.patch(f"/api/v1/diary/entries/{entry['id']}", json={"servings": 3})
    assert edited.json()["quantity_g"] == 30.0


def test_the_extra_serving_must_be_of_that_food(
    catalog_client: TestClient, catalog_session: Session, catalog_user: User
) -> None:
    created = create(catalog_client, extra_servings=[{"label": "1 cucharada", "grams": 10}])
    other_food = create_user_food(catalog_session, catalog_user, "Mi caseína")

    for serving_id in (created["extra_servings"][0]["id"], str(uuid.uuid4())):
        response = post_entry(catalog_client, other_food.id, serving_id=serving_id)
        assert details_of(response) == {"serving_id": "Elige una porción de este alimento."}


def test_deleting_an_owner_deletes_their_servings_and_favorites(
    catalog_client: TestClient, catalog_session: Session, catalog_user: User, pan: Food
) -> None:
    created = create(catalog_client, extra_servings=[{"label": "1 cucharada", "grams": 10}])
    catalog_client.put(f"{FOODS_URL}/{pan.id}/favorite")

    catalog_session.delete(catalog_user)
    catalog_session.flush()

    assert catalog_session.scalar(select(Food).where(Food.id == created["id"])) is None
    assert catalog_session.get(Food, pan.id) is not None


def test_the_number_of_queries_does_not_grow_with_the_results(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    for number in range(3):
        created = create(
            catalog_client,
            name=f"Whey {number}",
            extra_servings=[{"label": "1 cucharada", "grams": 10}],
        )
        catalog_client.put(f"{FOODS_URL}/{created['id']}/favorite")

    def search(limit: int) -> int:
        return count_selects(catalog_session, lambda: search_names(catalog_client, limit=limit))

    assert 0 < search(1) == search(50)
