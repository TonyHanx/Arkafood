from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

from app.models import User
from tests.test_profile_api import save_profile

ANY_ID = "0b1956b2-7d0d-4529-8879-b1b9c4eb51d2"
PROTECTED_ROUTES = [
    ("POST", "/api/v1/auth/logout"),
    ("GET", "/api/v1/auth/me"),
    ("GET", "/api/v1/profile"),
    ("PUT", "/api/v1/profile"),
    ("POST", "/api/v1/targets/preview"),
    ("GET", "/api/v1/targets/current"),
    ("PUT", "/api/v1/targets/current"),
    ("POST", "/api/v1/targets/reset"),
    ("GET", "/api/v1/foods/categories"),
    ("GET", "/api/v1/foods"),
    ("GET", "/api/v1/foods/recent"),
    ("POST", "/api/v1/foods"),
    ("GET", f"/api/v1/foods/{ANY_ID}"),
    ("PUT", f"/api/v1/foods/{ANY_ID}"),
    ("DELETE", f"/api/v1/foods/{ANY_ID}"),
    ("POST", f"/api/v1/foods/{ANY_ID}/restore"),
    ("PUT", f"/api/v1/foods/{ANY_ID}/favorite"),
    ("DELETE", f"/api/v1/foods/{ANY_ID}/favorite"),
    ("GET", "/api/v1/diary/2026-09-24"),
    ("POST", "/api/v1/diary/entries"),
    ("PATCH", f"/api/v1/diary/entries/{ANY_ID}"),
    ("DELETE", f"/api/v1/diary/entries/{ANY_ID}"),
    ("POST", f"/api/v1/diary/entries/{ANY_ID}/restore"),
    ("POST", "/api/v1/diary/2026-09-24/copy"),
    ("GET", "/api/v1/saved-meals"),
    ("POST", "/api/v1/saved-meals"),
    ("PATCH", f"/api/v1/saved-meals/{ANY_ID}"),
    ("DELETE", f"/api/v1/saved-meals/{ANY_ID}"),
    ("POST", f"/api/v1/saved-meals/{ANY_ID}/restore"),
    ("POST", f"/api/v1/saved-meals/{ANY_ID}/log"),
    ("GET", "/api/v1/weights"),
    ("PUT", "/api/v1/weights/2026-09-24"),
    ("DELETE", "/api/v1/weights/2026-09-24"),
    ("GET", "/api/v1/stats/daily"),
    ("GET", "/api/v1/stats/summary"),
]
PATH_PARAMETERS = {
    f"foods/{ANY_ID}": "foods/{food_id}",
    f"entries/{ANY_ID}": "entries/{entry_id}",
    f"saved-meals/{ANY_ID}": "saved-meals/{meal_id}",
    "diary/2026-09-24": "diary/{date}",
    "weights/2026-09-24": "weights/{date}",
}


def path_template(path: str) -> str:
    for value, template in PATH_PARAMETERS.items():
        path = path.replace(value, template)
    return path


@pytest.mark.parametrize(("method", "path"), PROTECTED_ROUTES)
def test_protected_routes_need_a_session(client: TestClient, method: str, path: str) -> None:
    response = client.request(method, path, json={})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_the_openapi_list_covers_every_protected_route(client: TestClient) -> None:
    spec = client.get("/openapi.json").json()
    documented = {
        (method.upper(), path)
        for path, operations in spec["paths"].items()
        for method, operation in operations.items()
        if operation.get("security")
    }

    assert documented == {(method, path_template(path)) for method, path in PROTECTED_ROUTES}


def test_users_only_see_their_own_profile_and_targets(
    client_for: Callable[[User], TestClient], make_user: Callable[[str], User]
) -> None:
    ana = client_for(make_user("ana@correo.com"))
    beto = client_for(make_user("beto@correo.com"))
    save_profile(ana, weight_kg=75)

    assert ana.get("/api/v1/profile").status_code == 200
    assert beto.get("/api/v1/profile").status_code == 404
    assert beto.get("/api/v1/targets/current").status_code == 404
    assert beto.get("/api/v1/auth/me").json()["onboarding_completed"] is False
