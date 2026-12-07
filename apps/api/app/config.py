from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

API_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = API_DIR.parents[1]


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
    foods_data_path: Path = Path("../../data/alimentos_peru.json")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_comma_separated(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("foods_data_path")
    @classmethod
    def resolve_against_api_dir(cls, path: Path) -> Path:
        return path if path.is_absolute() else (API_DIR / path).resolve()


@lru_cache
def get_settings() -> Settings:
    return Settings()
