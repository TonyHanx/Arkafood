from collections.abc import Iterator
from typing import Annotated

import pytest
from fastapi import Query
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.errors import AppError, validation_message
from app.main import create_app
from app.observability import REQUEST_ID_HEADER


class ItemIn(BaseModel):
    name: str = Field(min_length=2)


@pytest.fixture
def client() -> Iterator[TestClient]:
    app = create_app()

    @app.get("/api/v1/_test/items")
    def list_items(limit: Annotated[int, Query(ge=1)]) -> dict[str, int]:
        return {"limit": limit}

    @app.post("/api/v1/_test/items")
    def create_item(item: ItemIn) -> ItemIn:
        return item

    @app.get("/api/v1/_test/conflict")
    def raise_conflict() -> None:
        raise AppError(409, "conflict", "Ya registraste este alimento hoy.")

    @app.get("/api/v1/_test/crash")
    def crash() -> None:
        raise RuntimeError("boom")

    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client


def test_unknown_route_returns_not_found_in_spanish(client: TestClient) -> None:
    response = client.get("/api/v1/no-existe")

    assert response.status_code == 404
    assert response.json() == {
        "error": {
            "code": "not_found",
            "message": "No encontramos lo que buscas.",
            "details": None,
        }
    }


def test_wrong_method_returns_method_not_allowed(client: TestClient) -> None:
    response = client.post("/api/v1/health")

    assert response.status_code == 405
    assert response.json()["error"]["code"] == "method_not_allowed"
    assert response.headers["allow"] == "GET"


def test_query_validation_reports_each_field(client: TestClient) -> None:
    response = client.get("/api/v1/_test/items", params={"limit": 0})

    assert response.status_code == 422
    assert response.json()["error"] == {
        "code": "validation_error",
        "message": "Revisa los datos enviados.",
        "details": {"limit": "Debe ser mayor o igual que 1."},
    }


def test_missing_field_is_reported_as_required(client: TestClient) -> None:
    response = client.get("/api/v1/_test/items")

    assert response.json()["error"]["details"] == {"limit": "Este campo es obligatorio."}


def test_body_validation_uses_the_field_name(client: TestClient) -> None:
    response = client.post("/api/v1/_test/items", json={"name": "a"})

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {"name": "Debe tener al menos 2 caracteres."}


def test_malformed_json_is_reported_on_the_body(client: TestClient) -> None:
    response = client.post(
        "/api/v1/_test/items",
        content="{no es json",
        headers={"Content-Type": "application/json"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {
        "body": "El cuerpo de la petición no es un JSON válido."
    }


def test_app_error_keeps_its_code_and_message(client: TestClient) -> None:
    response = client.get("/api/v1/_test/conflict")

    assert response.status_code == 409
    assert response.json() == {
        "error": {
            "code": "conflict",
            "message": "Ya registraste este alimento hoy.",
            "details": None,
        }
    }


def test_unexpected_error_hides_details_and_returns_request_id(client: TestClient) -> None:
    response = client.get("/api/v1/_test/crash")

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "boom" not in response.text
    assert response.headers[REQUEST_ID_HEADER]


@pytest.mark.parametrize(
    ("error_type", "context", "message"),
    [
        ("string_too_short", {"min_length": 8}, "Debe tener al menos 8 caracteres."),
        ("string_too_short", {"min_length": 1}, "Este campo es obligatorio."),
        ("decimal_max_places", {"decimal_places": 2}, "Debe tener como máximo 2 decimales."),
        ("decimal_max_places", {"decimal_places": 1}, "Debe tener como máximo 1 decimal."),
    ],
)
def test_messages_agree_in_number(error_type: str, context: dict[str, int], message: str) -> None:
    assert validation_message({"type": error_type, "ctx": context}) == message
