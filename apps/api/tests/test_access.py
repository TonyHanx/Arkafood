from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

from app.models import User
from tests.test_profile_api import save_profile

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
    ("GET", "/api/v1/foods/0b1956b2-7d0d-4529-8879-b1b9c4eb51d2"),
]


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

    listed = {
        (method, path.replace("0b1956b2-7d0d-4529-8879-b1b9c4eb51d2", "{food_id}"))
        for method, path in PROTECTED_ROUTES
    }
    assert documented == listed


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
