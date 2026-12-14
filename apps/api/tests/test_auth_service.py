import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from sqlalchemy.orm import Session

from app.config import get_settings
from app.errors import AppError
from app.models import User
from app.services.auth import (
    INVALID_CREDENTIALS_MESSAGE,
    JWT_ALGORITHM,
    authenticate,
    create_access_token,
    normalize_email,
    read_access_token,
)
from tests.conftest import TEST_PASSWORD


def signed(payload: dict[str, object], secret: str | None = None) -> str:
    key = secret or get_settings().jwt_secret.get_secret_value()
    return jwt.encode(payload, key, algorithm=JWT_ALGORITHM)


def test_a_fresh_token_names_its_user() -> None:
    user_id = uuid.uuid4()

    assert read_access_token(create_access_token(user_id)) == user_id


def test_tokens_last_the_configured_time() -> None:
    issued = datetime.now(UTC)
    token = create_access_token(uuid.uuid4(), issued)

    payload = jwt.decode(token, options={"verify_signature": False})

    lifetime = timedelta(seconds=payload["exp"] - payload["iat"])
    assert lifetime == timedelta(minutes=get_settings().jwt_expires_minutes)


@pytest.mark.parametrize(
    "token",
    [
        create_access_token(uuid.uuid4(), datetime.now(UTC) - timedelta(days=8)),
        signed({"sub": str(uuid.uuid4()), "iat": 1, "exp": 4102444800}, "x" * 32),
        signed({"iat": 1, "exp": 4102444800}),
        signed({"sub": "no-es-un-uuid", "iat": 1, "exp": 4102444800}),
        "no es un token",
    ],
    ids=["expired", "other secret", "without sub", "bad sub", "garbage"],
)
def test_rejects_invalid_tokens(token: str) -> None:
    assert read_access_token(token) is None


def test_normalizes_emails() -> None:
    assert normalize_email("  Arka@Correo.COM ") == "arka@correo.com"


def test_authenticates_ignoring_email_case(db_session: Session, user: User) -> None:
    assert authenticate(db_session, "ARKA@correo.com", TEST_PASSWORD) == user


@pytest.mark.parametrize(
    ("email", "password"),
    [("arka@correo.com", "otra clave"), ("nadie@correo.com", TEST_PASSWORD)],
    ids=["wrong password", "unknown email"],
)
def test_wrong_credentials_get_the_same_answer(
    db_session: Session, user: User, email: str, password: str
) -> None:
    with pytest.raises(AppError) as error:
        authenticate(db_session, email, password)

    assert (error.value.status_code, error.value.message) == (401, INVALID_CREDENTIALS_MESSAGE)
