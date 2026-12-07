import pytest
from fastapi.testclient import TestClient

from app.observability import REQUEST_ID_HEADER


def test_every_response_carries_a_request_id(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert len(response.headers[REQUEST_ID_HEADER]) == 32


def test_a_valid_incoming_request_id_is_kept(client: TestClient) -> None:
    response = client.get("/api/v1/health", headers={REQUEST_ID_HEADER: "abc-123"})

    assert response.headers[REQUEST_ID_HEADER] == "abc-123"


@pytest.mark.parametrize("incoming", ["bad id;<script>", "x" * 65])
def test_an_invalid_incoming_request_id_is_replaced(client: TestClient, incoming: str) -> None:
    response = client.get("/api/v1/health", headers={REQUEST_ID_HEADER: incoming})

    assert response.headers[REQUEST_ID_HEADER] != incoming
    assert len(response.headers[REQUEST_ID_HEADER]) == 32
