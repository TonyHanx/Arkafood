import uuid
from typing import Annotated, Literal

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.profile import ProfileResponse
from app.schemas.targets import TargetsResponse

INVALID_EMAIL_MESSAGE = "Escribe un correo válido, como nombre@correo.com."
PASSWORD_MIN_LENGTH = 8
# Long enough for any passphrase, short enough that hashing it stays cheap.
PASSWORD_MAX_LENGTH = 128
EMAIL_MAX_LENGTH = 254


def _valid_email(value: str) -> str:
    try:
        return validate_email(value, check_deliverability=False).normalized.lower()
    except EmailNotValidError as error:
        raise ValueError(INVALID_EMAIL_MESSAGE) from error


EmailAddress = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=EMAIL_MAX_LENGTH),
    AfterValidator(_valid_email),
]

DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]

ARKA = {"email": "arka@correo.com", "display_name": "Arka"}


class RegisterRequest(BaseModel):
    email: EmailAddress
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)
    display_name: DisplayName

    model_config = ConfigDict(
        json_schema_extra={"examples": [ARKA | {"password": "una clave larga"}]}
    )


class LoginRequest(BaseModel):
    email: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=EMAIL_MAX_LENGTH)
    ]
    password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"email": ARKA["email"], "password": "una clave larga"}]}
    )


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    display_name: str

    model_config = ConfigDict(from_attributes=True)


USER_EXAMPLE = {"id": "8d6c8f0e-2c4f-4a7a-9d2e-3f1b6a5c9e10"} | ARKA


class SessionResponse(BaseModel):
    user: UserResponse

    model_config = ConfigDict(json_schema_extra={"examples": [{"user": USER_EXAMPLE}]})


class TokenResponse(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"access_token": "eyJhbGciOi...", "token_type": "bearer"}]}
    )

    access_token: str
    token_type: Literal["bearer"] = "bearer"


class MeResponse(BaseModel):
    user: UserResponse
    profile: ProfileResponse | None
    current_targets: TargetsResponse | None
    onboarding_completed: bool

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "user": USER_EXAMPLE,
                    "profile": None,
                    "current_targets": None,
                    "onboarding_completed": False,
                }
            ]
        }
    )
