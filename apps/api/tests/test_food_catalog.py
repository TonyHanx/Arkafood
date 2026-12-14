import json
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import User
from app.models.food import Food, FoodCategory, RecipeComponent
from app.schemas.food_dataset import FoodDataset
from app.scripts import seed_foods
from app.services.food_catalog import (
    InvalidDatasetError,
    SeedSummary,
    load_food_dataset,
    seed_food_catalog,
)
from tests.conftest import create_user_food

FOODS = 222
CATEGORIES = 20
COMPONENTS = 277
UNUSED_FOOD = "kiwicha"


def table_counts(session: Session) -> tuple[int, int, int]:
    def count(model: type[FoodCategory | Food | RecipeComponent]) -> int:
        return session.scalar(select(func.count()).select_from(model)) or 0

    return count(FoodCategory), count(Food), count(RecipeComponent)


class ForbiddenSessionFactory:
    def begin(self) -> None:
        pytest.fail("The seed must not open a session when the dataset is invalid.")


def food_by_slug(session: Session, slug: str) -> Food:
    session.expire_all()
    food = session.scalar(select(Food).where(Food.slug == slug))
    assert food is not None
    return food


def test_first_seed_loads_the_whole_dataset(db_session: Session, food_dataset: FoodDataset):
    summary = seed_food_catalog(db_session, food_dataset)

    assert summary == SeedSummary(inserted=FOODS)
    assert table_counts(db_session) == (CATEGORIES, FOODS, COMPONENTS)


def test_seeding_twice_changes_nothing(db_session: Session, food_dataset: FoodDataset):
    seed_food_catalog(db_session, food_dataset)

    summary = seed_food_catalog(db_session, food_dataset)

    assert summary == SeedSummary(unchanged=FOODS)
    assert table_counts(db_session) == (CATEGORIES, FOODS, COMPONENTS)


def test_stores_search_text_with_aliases(db_session: Session, food_dataset: FoodDataset):
    seed_food_catalog(db_session, food_dataset)

    lomo = food_by_slug(db_session, "lomo_saltado")
    assert lomo.search_text == (
        "lomo saltado con arroz y papas fritas lomo saltado saltado de carne lomito saltado"
    )


def test_counts_a_changed_food_as_updated(db_session: Session, food_dataset: FoodDataset):
    seed_food_catalog(db_session, food_dataset)
    foods = [
        food.model_copy(update={"kcal": Decimal("170.0")}) if food.slug == "palta" else food
        for food in food_dataset.foods
    ]

    summary = seed_food_catalog(db_session, food_dataset.model_copy(update={"foods": foods}))

    assert summary == SeedSummary(updated=1, unchanged=FOODS - 1)
    assert food_by_slug(db_session, "palta").kcal == Decimal("170.0")


def test_replaces_the_components_of_a_recipe(db_session: Session, food_dataset: FoodDataset):
    seed_food_catalog(db_session, food_dataset)
    recipes = [
        recipe.model_copy(update={"components": recipe.components[:-1]})
        if recipe.slug == "lomo_saltado"
        else recipe
        for recipe in food_dataset.recipes
    ]

    summary = seed_food_catalog(db_session, food_dataset.model_copy(update={"recipes": recipes}))

    assert summary == SeedSummary(updated=1, unchanged=FOODS - 1)
    assert len(food_by_slug(db_session, "lomo_saltado").components) == 8


def test_archives_missing_foods_and_restores_them(db_session: Session, food_dataset: FoodDataset):
    seed_food_catalog(db_session, food_dataset)
    foods = [food for food in food_dataset.foods if food.slug != UNUSED_FOOD]

    archived = seed_food_catalog(db_session, food_dataset.model_copy(update={"foods": foods}))

    assert archived == SeedSummary(unchanged=FOODS - 1, archived=1)
    assert food_by_slug(db_session, UNUSED_FOOD).is_archived

    restored = seed_food_catalog(db_session, food_dataset)

    assert restored == SeedSummary(updated=1, unchanged=FOODS - 1)
    assert not food_by_slug(db_session, UNUSED_FOOD).is_archived


def raw_dataset() -> dict[str, Any]:
    return json.loads(get_settings().foods_data_path.read_text(encoding="utf-8"))


def write_dataset(tmp_path: Path, raw: dict[str, Any]) -> Path:
    path = tmp_path / "alimentos.json"
    path.write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")
    return path


@pytest.mark.parametrize(
    ("field", "value", "location", "message"),
    [
        ("kcal", 950, "alimentos.0.kcal", "Debe ser menor o igual que 900."),
        ("proteina_g", -1, "alimentos.0.proteina_g", "Debe ser mayor o igual que 0."),
        ("proteina_g", 1.234, "alimentos.0.proteina_g", "Debe tener como máximo 2 decimales."),
        ("estado", "hervido", "alimentos.0.estado", "Elige uno de los valores permitidos."),
    ],
)
def test_rejects_out_of_range_values(
    tmp_path: Path, field: str, value: Any, location: str, message: str
):
    raw = raw_dataset()
    raw["alimentos"][0][field] = value

    with pytest.raises(InvalidDatasetError) as error:
        load_food_dataset(write_dataset(tmp_path, raw))

    assert error.value.problems[location] == message


def test_rejects_broken_references(tmp_path: Path):
    raw = raw_dataset()
    raw["alimentos"][0]["categoria"] = "inventada"
    raw["recetas"][0]["componentes"][0]["alimento_id"] = "no_existe"

    with pytest.raises(InvalidDatasetError) as error:
        load_food_dataset(write_dataset(tmp_path, raw))

    problem = error.value.problems["dataset"]
    assert "usa una categoría que no existe: inventada" in problem
    assert "usa un componente que no existe: no_existe" in problem


def test_seed_command_applies_nothing_when_the_dataset_is_invalid(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
):
    raw = raw_dataset()
    raw["alimentos"][0]["kcal"] = 950
    settings = get_settings().model_copy(update={"foods_data_path": write_dataset(tmp_path, raw)})
    monkeypatch.setattr(seed_foods, "get_settings", lambda: settings)
    monkeypatch.setattr(seed_foods, "SessionLocal", ForbiddenSessionFactory())

    assert seed_foods.main() == 1
    assert "alimentos.0.kcal: Debe ser menor o igual que 900." in capsys.readouterr().err


def test_seed_command_summary() -> None:
    summary = SeedSummary(inserted=1, updated=2, unchanged=3, archived=4)

    assert seed_foods.format_summary("v1", summary) == (
        "Base de alimentos v1: 1 insertados, 2 actualizados, 3 sin cambios y 4 archivados."
    )


def test_seed_leaves_user_foods_alone(
    db_session: Session, food_dataset: FoodDataset, user: User
) -> None:
    seed_food_catalog(db_session, food_dataset)
    whey = create_user_food(db_session, user, "Whey de mi marca")

    summary = seed_food_catalog(db_session, food_dataset)

    assert summary.archived == 0
    db_session.refresh(whey)
    assert (whey.is_archived, whey.owner_id) == (False, user.id)
