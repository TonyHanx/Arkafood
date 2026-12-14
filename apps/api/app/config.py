from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

API_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = API_DIR.parents[1]
JWT_SECRET_MIN_LENGTH = 32
EXAMPLE_JWT_SECRET = "cambia-esto-por-un-valor-aleatorio-largo"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: Literal["development", "test", "production"] = "development"
    database_url: str
    database_url_test: str | None = None
    cors_origins: Annotated[list[str], NoDecode] = []
    cookie_secure: bool = False
    jwt_secret: SecretStr
    jwt_expires_minutes: int = Field(default=10080, gt=0)
    foods_data_path: Path = Path("../../data/alimentos_peru.json")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_comma_separated(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @model_validator(mode="after")
    def check_jwt_secret(self) -> "Settings":
        secret = self.jwt_secret.get_secret_value()
        if len(secret) < JWT_SECRET_MIN_LENGTH:
            raise ValueError(
                f"JWT_SECRET debe tener al menos {JWT_SECRET_MIN_LENGTH} caracteres aleatorios."
            )
        if self.app_env == "production" and secret == EXAMPLE_JWT_SECRET:
            raise ValueError("JWT_SECRET de producción no puede ser el valor de ejemplo.")
        return self

    @field_validator("foods_data_path")
    @classmethod
    def resolve_against_api_dir(cls, path: Path) -> Path:
        return path if path.is_absolute() else (API_DIR / path).resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()
