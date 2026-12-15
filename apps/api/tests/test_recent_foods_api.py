from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Food
from tests.conftest import count_selects, create_user, log_in
from tests.test_diary_api import TODAY, YESTERDAY, add_entry, food

RECENT_URL = "/api/v1/foods/recent"
LAST_DAY_IN = "2026-06-27"
FIRST_DAY_OUT = "2026-06-26"


@pytest.fixture
def foods(catalog_session: Session) -> dict[str, Food]:
    slugs = ("pan_frances", "huevo_frito", "lomo_saltado", "palta", "arroz_graneado")
    return {slug: food(catalog_session, slug) for slug in slugs}


@pytest.fixture
def other_client(
    catalog_session: Session, catalog_client: TestClient, test_password_hash: str
) -> Iterator[TestClient]:
    other = create_user(catalog_session, test_password_hash, "beto@correo.com")
    with TestClient(catalog_client.app) as client:
        yield log_in(client, other)


def recent(client: TestClient, **params: Any) -> list[dict[str, Any]]:
    response = client.get(RECENT_URL, params=params)
    assert response.status_code == 200, response.text
    return response.json()


def slugs_of(items: list[dict[str, Any]], foods: dict[str, Food]) -> list[str]:
    by_id = {str(item.id): slug for slug, item in foods.items()}
    return [by_id[item["id"]] for item in items]


def test_the_last_logged_comes_first_and_only_once(
    catalog_client: TestClient, foods: dict[str, Food]
) -> None:
    add_entry(catalog_client, foods["pan_frances"].id, servings=2)
    add_entry(catalog_client, foods["huevo_frito"].id, date=YESTERDAY)
    add_entry(catalog_client, foods["pan_frances"].id, quantity_g=45)
    add_entry(catalog_client, foods["lomo_saltado"].id, servings=0.5, meal="lunch")

    items = recent(catalog_client)

    assert slugs_of(items, foods) == ["lomo_saltado", "pan_frances", "huevo_frito"]
    assert items[0]["last_amount"] == {
        "quantity_g": 299.0,
        "servings": 0.5,
        "serving_label": "1 plato",
        "serving_g": 598.0,
    }
    assert items[1]["last_amount"]["quantity_g"] == 45.0
    assert items[1]["last_amount"]["servings"] is None
    assert items[1]["name"] == "Pan francés"
    assert items[1]["is_favorite"] is False


def test_only_the_last_90_days_count(catalog_client: TestClient, foods: dict[str, Food]) -> None:
    add_entry(catalog_client, foods["pan_frances"].id, date=FIRST_DAY_OUT)
    add_entry(catalog_client, foods["huevo_frito"].id, date=LAST_DAY_IN)

    assert slugs_of(recent(catalog_client), foods) == ["huevo_frito"]


def test_deleted_entries_and_archived_foods_stay_out(
    catalog_client: TestClient, catalog_session: Session, foods: dict[str, Food]
) -> None:
    deleted = add_entry(catalog_client, foods["pan_frances"].id)
    catalog_client.delete(f"/api/v1/diary/entries/{deleted['id']}")
    add_entry(catalog_client, foods["palta"].id)
    add_entry(catalog_client, foods["huevo_frito"].id)
    foods["palta"].is_archived = True
    catalog_session.flush()

    assert slugs_of(recent(catalog_client), foods) == ["huevo_frito"]


def test_each_user_sees_their_own(
    catalog_client: TestClient, other_client: TestClient, foods: dict[str, Food]
) -> None:
    add_entry(catalog_client, foods["pan_frances"].id)
    add_entry(other_client, foods["huevo_frito"].id)

    assert slugs_of(recent(catalog_client), foods) == ["pan_frances"]
    assert slugs_of(recent(other_client), foods) == ["huevo_frito"]


def test_favorites_are_marked(catalog_client: TestClient, foods: dict[str, Food]) -> None:
    add_entry(catalog_client, foods["pan_frances"].id)
    catalog_client.put(f"/api/v1/foods/{foods['pan_frances'].id}/favorite")

    assert recent(catalog_client)[0]["is_favorite"] is True


def test_the_limit(catalog_client: TestClient, foods: dict[str, Food]) -> None:
    for item in foods.values():
        add_entry(catalog_client, item.id, date=TODAY)

    assert slugs_of(recent(catalog_client, limit=2), foods) == ["arroz_graneado", "palta"]
    assert len(recent(catalog_client)) == 5
    assert catalog_client.get(RECENT_URL, params={"limit": 51}).status_code == 422


def test_the_number_of_queries_does_not_grow_with_the_foods(
    catalog_client: TestClient, catalog_session: Session, foods: dict[str, Food]
) -> None:
    for item in foods.values():
        add_entry(catalog_client, item.id)
        catalog_client.put(f"/api/v1/foods/{item.id}/favorite")

    def queries(limit: int) -> int:
        return count_selects(catalog_session, lambda: recent(catalog_client, limit=limit))

    assert 0 < queries(1) == queries(5)
