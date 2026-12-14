from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.deps import SESSION_COOKIE
from app.models import User
from app.services.auth import EMAIL_TAKEN_MESSAGE, INVALID_CREDENTIALS_MESSAGE
from tests.conftest import TEST_PASSWORD

AUTH_URL = "/api/v1/auth"
NEW_ACCOUNT = {"email": "Nueva@Correo.com", "password": "otra clave larga", "display_name": " Ana "}


def register(client: TestClient, **overrides: Any) -> Any:
    return client.post(f"{AUTH_URL}/register", json=NEW_ACCOUNT | overrides)


def session_cookie_header(response: Any) -> str:
    headers = [
        value for value in response.headers.get_list("set-cookie") if SESSION_COOKIE in value
    ]
    assert len(headers) == 1
    return headers[0]


def test_register_creates_the_account_and_starts_a_session(client: TestClient) -> None:
    response = register(client)

    assert response.status_code == 201
    user = response.json()["user"]
    assert (user["email"], user["display_name"]) == ("nueva@correo.com", "Ana")
    me = client.get(f"{AUTH_URL}/me").json()
    assert me == {
        "user": user,
        "profile": None,
        "current_targets": None,
        "onboarding_completed": False,
    }


def test_session_cookie_is_http_only_lax_and_lasts_seven_days(client: TestClient) -> None:
    cookie = session_cookie_header(register(client)).lower()

    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "path=/" in cookie
    assert f"max-age={get_settings().jwt_expires_minutes * 60}" in cookie
    assert "secure" not in cookie


def test_session_cookie_is_secure_when_configured(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "cookie_secure", True)

    assert "secure" in session_cookie_header(register(client)).lower()


def test_stores_a_hash_not_the_password(client: TestClient, db_session: Session) -> None:
    register(client)

    stored = db_session.scalar(select(User.password_hash).where(User.email == "nueva@correo.com"))
    assert stored is not None
    assert stored.startswith("$argon2")
    assert NEW_ACCOUNT["password"] not in stored


def test_an_email_can_only_have_one_account(client: TestClient, user: User) -> None:
    response = register(client, email="ARKA@correo.com")

    assert response.status_code == 409
    assert response.json()["error"] == {
        "code": "conflict",
        "message": EMAIL_TAKEN_MESSAGE,
        "details": {"email": EMAIL_TAKEN_MESSAGE},
    }


@pytest.mark.parametrize(
    ("overrides", "field", "message"),
    [
        ({"password": "corta"}, "password", "Debe tener al menos 8 caracteres."),
        (
            {"email": "arka-sin-arroba"},
            "email",
            "Escribe un correo válido, como nombre@correo.com.",
        ),
        ({"display_name": "   "}, "display_name", "Este campo es obligatorio."),
    ],
)
def test_register_explains_invalid_fields(
    client: TestClient, overrides: dict[str, str], field: str, message: str
) -> None:
    response = register(client, **overrides)

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {field: message}


def test_login_starts_a_session(client: TestClient, user: User) -> None:
    response = client.post(
        f"{AUTH_URL}/login", json={"email": "Arka@Correo.com", "password": TEST_PASSWORD}
    )

    assert response.status_code == 200
    assert response.json()["user"]["id"] == str(user.id)
    assert client.get(f"{AUTH_URL}/me").status_code == 200


@pytest.mark.parametrize(
    "credentials",
    [
        {"email": "arka@correo.com", "password": "otra clave"},
        {"email": "nadie@correo.com", "password": TEST_PASSWORD},
    ],
    ids=["wrong password", "unknown email"],
)
def test_login_does_not_say_which_part_is_wrong(
    client: TestClient, user: User, credentials: dict[str, str]
) -> None:
    response = client.post(f"{AUTH_URL}/login", json=credentials)

    assert response.status_code == 401
    assert response.json()["error"]["message"] == INVALID_CREDENTIALS_MESSAGE
    assert SESSION_COOKIE not in client.cookies


def test_login_from_another_site_form_is_rejected(client: TestClient, user: User) -> None:
    # A cross-site HTML form can only send text/plain, never application/json.
    response = client.post(
        f"{AUTH_URL}/login",
        content=f'{{"email": "arka@correo.com", "password": "{TEST_PASSWORD}"}}',
        headers={"Content-Type": "text/plain"},
    )

    assert response.status_code == 422
    assert SESSION_COOKIE not in client.cookies


def test_token_endpoint_issues_a_bearer_token(client: TestClient, user: User) -> None:
    response = client.post(
        f"{AUTH_URL}/token", data={"username": "arka@correo.com", "password": TEST_PASSWORD}
    )

    assert response.status_code == 200
    token = response.json()
    assert token["token_type"] == "bearer"
    assert SESSION_COOKIE not in client.cookies
    me = client.get(f"{AUTH_URL}/me", headers={"Authorization": f"Bearer {token['access_token']}"})
    assert me.json()["user"]["id"] == str(user.id)


def test_token_endpoint_rejects_wrong_credentials(client: TestClient, user: User) -> None:
    response = client.post(
        f"{AUTH_URL}/token", data={"username": "arka@correo.com", "password": "otra clave"}
    )

    assert response.status_code == 401


def test_logout_deletes_the_cookie(client: TestClient, user: User) -> None:
    # Logs in through the API so the cookie belongs to the server, as in a browser.
    client.post(f"{AUTH_URL}/login", json={"email": user.email, "password": TEST_PASSWORD})

    response = client.post(f"{AUTH_URL}/logout")

    assert response.status_code == 204
    assert "max-age=0" in session_cookie_header(response).lower()
    assert client.get(f"{AUTH_URL}/me").status_code == 401


def test_logout_needs_a_session(client: TestClient) -> None:
    assert client.post(f"{AUTH_URL}/logout").status_code == 401


def test_an_invalid_session_asks_to_log_in(client: TestClient) -> None:
    client.cookies.set(SESSION_COOKIE, "no es un token")

    response = client.get(f"{AUTH_URL}/me")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["error"] == {
        "code": "unauthorized",
        "message": "Inicia sesión para continuar.",
        "details": None,
    }


def test_a_deleted_user_loses_the_session(
    user_client: TestClient, user: User, db_session: Session
) -> None:
    db_session.delete(user)
    db_session.flush()

    assert user_client.get(f"{AUTH_URL}/me").status_code == 401
