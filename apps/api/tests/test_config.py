from pathlib import Path

import pytest
from pydantic import ValidationError

from app.config import EXAMPLE_JWT_SECRET, REPO_ROOT, Settings

DATABASE_URL = "postgresql+psycopg://user:password@127.0.0.1:5433/db"
JWT_SECRET = "x" * 32


def make_settings(**overrides: object) -> Settings:
    values = {"database_url": DATABASE_URL, "jwt_secret": JWT_SECRET} | overrides
    return Settings(_env_file=None, **values)


def test_cors_origins_are_read_as_a_comma_separated_list(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173, http://127.0.0.1:5173")

    settings = make_settings()

    assert settings.cors_origins == ["http://localhost:5173", "http://127.0.0.1:5173"]


def test_relative_foods_path_resolves_against_the_api_folder() -> None:
    settings = make_settings(foods_data_path="../../data/alimentos_peru.json")

    assert settings.foods_data_path == (REPO_ROOT / "data" / "alimentos_peru.json").resolve()
    assert settings.foods_data_path.is_file()


def test_absolute_foods_path_is_kept(tmp_path: Path) -> None:
    data_file = tmp_path / "alimentos.json"

    settings = make_settings(foods_data_path=data_file)

    assert settings.foods_data_path == data_file


def test_rejects_a_short_jwt_secret() -> None:
    with pytest.raises(ValidationError, match="al menos 32 caracteres"):
        make_settings(jwt_secret="x" * 31)


def test_production_rejects_the_example_jwt_secret() -> None:
    assert make_settings(jwt_secret=EXAMPLE_JWT_SECRET).app_env == "development"

    with pytest.raises(ValidationError, match="valor de ejemplo"):
        make_settings(jwt_secret=EXAMPLE_JWT_SECRET, app_env="production")
