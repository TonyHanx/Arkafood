import uuid
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.errors import AppError
from app.models import User

JWT_ALGORITHM = "HS256"
EMAIL_TAKEN_MESSAGE = "Ya existe una cuenta con ese correo."
INVALID_CREDENTIALS_MESSAGE = "Correo o contraseña incorrectos."

password_hasher = PasswordHash.recommended()
# Checked when the email is unknown, so that case takes as long as a wrong password
# and the response time does not reveal which emails have an account.
UNKNOWN_USER_HASH = password_hasher.hash("arkafood-unknown-user")


def normalize_email(email: str) -> str:
    return email.strip().lower()


def create_access_token(user_id: uuid.UUID, now: datetime | None = None) -> str:
    settings = get_settings()
    issued_at = now or datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iat": issued_at,
        "exp": issued_at + timedelta(minutes=settings.jwt_expires_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret.get_secret_value(), algorithm=JWT_ALGORITHM)


def read_access_token(token: str) -> uuid.UUID | None:
    """The user id of a valid, unexpired token; None for anything else."""
    try:
        payload = jwt.decode(
            token,
            get_settings().jwt_secret.get_secret_value(),
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "iat", "exp"]},
        )
        return uuid.UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError):
        return None


def register_user(session: Session, email: str, password: str, display_name: str) -> User:
    user = User(
        email=normalize_email(email),
        password_hash=password_hasher.hash(password),
        display_name=display_name,
    )
    try:
        # A savepoint keeps the session usable if the unique email check fails.
        with session.begin_nested():
            session.add(user)
    except IntegrityError as error:
        raise AppError(
            409, "conflict", EMAIL_TAKEN_MESSAGE, {"email": EMAIL_TAKEN_MESSAGE}
        ) from error
    return user


def authenticate(session: Session, email: str, password: str) -> User:
    user = session.scalar(select(User).where(User.email == normalize_email(email)))
    if user is None:
        password_hasher.verify(password, UNKNOWN_USER_HASH)
        raise AppError(401, "unauthorized", INVALID_CREDENTIALS_MESSAGE)
    is_valid, updated_hash = password_hasher.verify_and_update(password, user.password_hash)
    if not is_valid:
        raise AppError(401, "unauthorized", INVALID_CREDENTIALS_MESSAGE)
    if updated_hash is not None:
        user.password_hash = updated_hash
    return user
