from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends
from fastapi.security import APIKeyCookie, OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.errors import AppError
from app.models import User
from app.services.auth import read_access_token

SESSION_COOKIE = "arkafood_session"
SESSION_REQUIRED_MESSAGE = "Inicia sesión para continuar."

bearer_token = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)
session_cookie = APIKeyCookie(name=SESSION_COOKIE, auto_error=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


DbSession = Annotated[Session, Depends(get_db)]


def get_now() -> datetime:
    """The current instant. Tests replace it to fix "today"."""
    return datetime.now(UTC)


Now = Annotated[datetime, Depends(get_now)]


def get_current_user(
    db: DbSession,
    bearer: Annotated[str | None, Depends(bearer_token)],
    cookie: Annotated[str | None, Depends(session_cookie)],
) -> User:
    """Accepts the web's session cookie or an Authorization: Bearer header."""
    token = bearer or cookie
    user_id = read_access_token(token) if token else None
    user = db.get(User, user_id) if user_id else None
    if user is None:
        raise AppError(
            401,
            "unauthorized",
            SESSION_REQUIRED_MESSAGE,
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
