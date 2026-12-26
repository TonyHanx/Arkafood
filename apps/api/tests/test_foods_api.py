import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Food, User
from tests.conftest import create_user, create_user_food

FOODS_URL = "/api/v1/foods"


def search(client: TestClient, **params: Any) -> dict[str, Any]:
    response = client.get(FOODS_URL, params=params)
    assert response.status_code == 200, response.text
    return response.json()


def names(page: dict[str, Any]) -> list[str]:
    return [item["name"] for item in page["items"]]


def food_with_slug(session: Session, slug: str) -> Food:
    food = session.scalar(select(Food).where(Food.slug == slug))
    assert food is not None
    return food


def test_lists_categories_in_order(catalog_client: TestClient) -> None:
    response = catalog_client.get(f"{FOODS_URL}/categories")

    assert response.status_code == 200
    categories = response.json()
    assert len(categories) == 20
    assert categories[0] == {"id": "platos_fondo", "name": "Platos de fondo", "sort_order": 0}
    orders = [category["sort_order"] for category in categories]
    assert orders == sorted(orders)


def test_without_query_lists_the_catalog_by_category_and_name(catalog_client: TestClient) -> None:
    page = search(catalog_client)

    assert (page["total"], page["limit"], page["offset"]) == (222, 20, 0)
    assert len(page["items"]) == 20
    assert {item["category_id"] for item in page["items"]} == {"platos_fondo"}
    assert names(page) == sorted(names(page))


def test_paginates_with_offset(catalog_client: TestClient) -> None:
    page = search(catalog_client, offset=220)

    assert page["total"] == 222
    assert len(page["items"]) == 2


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("aji de gallina", {"Ají de gallina con arroz y papa"}),
        ("chaufa", {"Arroz chaufa de pollo"}),
        ("aguacate", {"Palta"}),
        (
            "cebiche",
            {
                "Ceviche de pescado con camote, choclo y cancha",
                "Ceviche de pescado (solo, sin guarnición)",
            },
        ),
        ("chela", {"Cerveza rubia"}),
        ("lomo zaltado", {"Lomo saltado con arroz y papas fritas"}),
        ("pan frances", {"Pan francés"}),
    ],
)
def test_search_acceptance_criteria(
    catalog_client: TestClient, query: str, expected: set[str]
) -> None:
    top_three = names(search(catalog_client, q=query))[:3]

    assert expected <= set(top_three)


def test_search_ignores_accents_case_and_signs(catalog_client: TestClient) -> None:
    page = search(catalog_client, q="¡AJÍ de Gallina!")

    assert names(page)[0] == "Ají de gallina con arroz y papa"


def test_search_tolerates_typos_below_the_default_threshold(catalog_client: TestClient) -> None:
    # "cebiche mixto" scores 0.57: it only matches because search lowers the threshold to 0.4.
    page = search(catalog_client, q="cebiche mixto")

    assert any(name.startswith("Ceviche") for name in names(page)[:3])


def test_search_puts_names_starting_with_the_query_first(catalog_client: TestClient) -> None:
    # By similarity and category alone, "Ají de gallina con arroz y papa" would come first.
    top = names(search(catalog_client, q="arroz"))[:5]

    assert all(name.startswith("Arroz") for name in top)


def test_search_without_matches_is_empty(catalog_client: TestClient) -> None:
    page = search(catalog_client, q="xyzwq")

    assert page["items"] == []
    assert page["total"] == 0


def test_filters_by_category(catalog_client: TestClient) -> None:
    page = search(catalog_client, category="menestras", limit=50)

    assert page["total"] == 8
    assert {item["category_id"] for item in page["items"]} == {"menestras"}


def test_unknown_category_returns_nothing(catalog_client: TestClient) -> None:
    assert search(catalog_client, category="inventada")["total"] == 0


def test_results_say_how_much_of_the_protein_is_animal(catalog_client: TestClient) -> None:
    """The diary shows it as soon as a food is added, before the API answers."""
    items = search(catalog_client, q="lomo saltado")["items"]

    assert (items[0]["name"], items[0]["animal_protein_pct"]) == (
        "Lomo saltado con arroz y papas fritas",
        75,
    )


def test_filters_high_protein(catalog_client: TestClient, catalog_session: Session) -> None:
    expected = catalog_session.scalar(
        select(func.count()).select_from(Food).where(Food.high_protein.is_(True))
    )

    page = search(catalog_client, high_protein="true", limit=50)

    assert page["total"] == expected
    assert all(item["high_protein"] for item in page["items"])


def test_combines_query_and_filters(catalog_client: TestClient) -> None:
    page = search(catalog_client, q="pollo", category="platos_fondo", high_protein="true")

    assert page["total"] > 0
    assert all(
        item["category_id"] == "platos_fondo" and item["high_protein"] for item in page["items"]
    )


def test_search_skips_archived_foods(catalog_client: TestClient, catalog_session: Session) -> None:
    food_with_slug(catalog_session, "palta").is_archived = True
    catalog_session.flush()

    assert "Palta" not in names(search(catalog_client, q="palta"))


def test_results_carry_serving_nutrients(catalog_client: TestClient) -> None:
    lomo = search(catalog_client, q="lomo saltado")["items"][0]

    assert lomo["serving_label"] == "1 plato"
    assert lomo["serving_g"] == 598.0
    assert lomo["per_100g"]["kcal"] == 174.3
    assert lomo["per_serving"]["kcal"] == 1042.31
    assert lomo["per_serving"]["protein_g"] == 46.4


@pytest.mark.parametrize(
    ("params", "field"),
    [
        ({"limit": 51}, "limit"),
        ({"limit": 0}, "limit"),
        ({"offset": -1}, "offset"),
        ({"q": "x" * 101}, "q"),
        ({"high_protein": "quizas"}, "high_protein"),
    ],
)
def test_rejects_invalid_parameters(
    catalog_client: TestClient, params: dict[str, Any], field: str
) -> None:
    response = catalog_client.get(FOODS_URL, params=params)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert field in response.json()["error"]["details"]


def test_recipe_detail(catalog_client: TestClient, catalog_session: Session) -> None:
    lomo = food_with_slug(catalog_session, "lomo_saltado")

    response = catalog_client.get(f"{FOODS_URL}/{lomo.id}")

    assert response.status_code == 200
    detail = response.json()
    assert detail["name"] == "Lomo saltado con arroz y papas fritas"
    assert (detail["serving_g"], detail["per_serving"]["kcal"]) == (598.0, 1042.31)
    assert detail["per_serving"]["protein_g"] == 46.4
    assert (detail["data_origin"], detail["protein_group"]) == ("receta", "mixta")
    assert detail["animal_protein_pct"] == 75
    assert not detail["is_archived"]
    components = detail["components"]
    assert [component["position"] for component in components] == list(range(1, 10))
    assert components[0]["name"] == "Bistec de res a la plancha"
    assert components[0]["grams"] == 120.0
    assert components[-1]["name"] == "Arroz blanco graneado (con ajo y aceite)"
    assert sum(component["grams"] for component in components) == 598.0


def test_plain_food_detail_has_no_components(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    palta = food_with_slug(catalog_session, "palta")

    detail = catalog_client.get(f"{FOODS_URL}/{palta.id}").json()

    assert detail["name"] == "Palta"
    assert detail["components"] == []


def test_archived_food_detail_is_still_available(
    catalog_client: TestClient, catalog_session: Session
) -> None:
    palta = food_with_slug(catalog_session, "palta")
    palta.is_archived = True
    catalog_session.flush()

    response = catalog_client.get(f"{FOODS_URL}/{palta.id}")

    assert response.status_code == 200
    assert response.json()["is_archived"] is True


def test_unknown_food_is_not_found(catalog_client: TestClient) -> None:
    response = catalog_client.get(f"{FOODS_URL}/{uuid.uuid4()}")

    assert response.status_code == 404
    assert response.json() == {
        "error": {"code": "not_found", "message": "No encontramos ese alimento.", "details": None}
    }


def test_malformed_food_id_is_a_validation_error(catalog_client: TestClient) -> None:
    response = catalog_client.get(f"{FOODS_URL}/abc")

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {"food_id": "Debe ser un identificador válido."}


def test_openapi_documents_the_error_envelope(client: TestClient) -> None:
    spec = client.get("/openapi.json").json()
    paths = spec["paths"]

    def schema_ref(path: str, status: str) -> str:
        response = paths[path]["get"]["responses"][status]
        return response["content"]["application/json"]["schema"]["$ref"]

    assert schema_ref(FOODS_URL, "422").endswith("/ErrorResponse")
    assert schema_ref(f"{FOODS_URL}/{{food_id}}", "404").endswith("/ErrorResponse")
    assert "HTTPValidationError" not in spec["components"]["schemas"]


def test_results_say_which_foods_are_yours(
    catalog_client: TestClient, catalog_session: Session, catalog_user: User
) -> None:
    """The quantity sheet offers "Editar" only for a food of yours."""
    mine = create_user_food(catalog_session, catalog_user, "Lomo saltado de Arka")

    origins = {
        item["name"]: item["data_origin"]
        for item in search(catalog_client, q="lomo saltado", limit=50)["items"]
    }

    assert origins[mine.name] == "usuario"
    assert origins["Lomo saltado con arroz y papas fritas"] == "receta"


def test_users_see_global_foods_and_only_their_own(
    catalog_client: TestClient,
    catalog_session: Session,
    catalog_user: User,
    test_password_hash: str,
) -> None:
    other_user = create_user(catalog_session, test_password_hash, "beto@correo.com")
    mine = create_user_food(catalog_session, catalog_user, "Mazamorra de prueba de Arka")
    theirs = create_user_food(catalog_session, other_user, "Mazamorra de prueba de Beto")

    found = names(search(catalog_client, q="mazamorra de prueba", limit=50))

    assert mine.name in found
    assert theirs.name not in found
    assert catalog_client.get(f"{FOODS_URL}/{mine.id}").status_code == 200
    assert catalog_client.get(f"{FOODS_URL}/{theirs.id}").status_code == 404
