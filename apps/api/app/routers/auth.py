from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response
from fastapi.security import OAuth2PasswordRequestForm

from app.config import get_settings
from app.deps import SESSION_COOKIE, CurrentUser, DbSession, Now, get_current_user
from app.errors import VALIDATION_MESSAGES, error_response_doc
from app.models import User
from app.schemas.auth import (
    LoginRequest,
    MeResponse,
    RegisterRequest,
    SessionResponse,
    TokenResponse,
    UserResponse,
)
from app.services import auth, profiles
from app.services.auth import EMAIL_TAKEN_MESSAGE, INVALID_CREDENTIALS_MESSAGE

router = APIRouter(prefix="/auth", tags=["auth"])

SESSION_REQUIRED_DOC = {401: error_response_doc(401)}


def _credentials_doc(email_field: str) -> dict[int | str, dict[str, Any]]:
    return {
        401: error_response_doc(401, INVALID_CREDENTIALS_MESSAGE),
        422: error_response_doc(422, details={email_field: VALIDATION_MESSAGES["missing"]}),
    }


def _cookie_options() -> dict[str, object]:
    return {
        "path": "/",
        "secure": get_settings().cookie_secure,
        "httponly": True,
        "samesite": "lax",
    }


def _start_session(response: Response, user: User) -> SessionResponse:
    response.set_cookie(
        SESSION_COOKIE,
        auth.create_access_token(user.id),
        max_age=get_settings().jwt_expires_minutes * 60,
        **_cookie_options(),
    )
    return SessionResponse(user=UserResponse.model_validate(user))


@router.post(
    "/register",
    status_code=201,
    response_model=SessionResponse,
    summary="Crear una cuenta e iniciar sesión",
    responses={
        409: error_response_doc(409, EMAIL_TAKEN_MESSAGE, {"email": EMAIL_TAKEN_MESSAGE}),
        422: error_response_doc(422, details={"password": "Debe tener al menos 8 caracteres."}),
    },
)
def register(body: RegisterRequest, response: Response, db: DbSession) -> SessionResponse:
    user = auth.register_user(db, body.email, body.password, body.display_name)
    db.commit()
    return _start_session(response, user)


@router.post(
    "/login",
    response_model=SessionResponse,
    summary="Iniciar sesión con la cookie de la web",
    responses=_credentials_doc("email"),
)
def login(body: LoginRequest, response: Response, db: DbSession) -> SessionResponse:
    user = auth.authenticate(db, body.email, body.password)
    db.commit()
    return _start_session(response, user)


@router.post(
    "/token",
    response_model=TokenResponse,
    summary="Token Bearer para /docs y la app móvil",
    description="Formulario OAuth2: el correo va en `username`.",
    responses=_credentials_doc("username"),
)
def issue_token(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DbSession
) -> TokenResponse:
    user = auth.authenticate(db, form.username, form.password)
    db.commit()
    return TokenResponse(access_token=auth.create_access_token(user.id))


@router.post(
    "/logout",
    status_code=204,
    summary="Cerrar sesión",
    description="Borra la cookie. Un token Bearer ya emitido sigue valiendo hasta que vence.",
    dependencies=[Depends(get_current_user)],
    responses=SESSION_REQUIRED_DOC,
)
def logout(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, **_cookie_options())


@router.get(
    "/me",
    response_model=MeResponse,
    summary="Usuario, perfil y metas vigentes",
    responses=SESSION_REQUIRED_DOC,
)
def read_me(user: CurrentUser, db: DbSession, now: Now) -> MeResponse:
    return profiles.session_summary(db, user, now)
