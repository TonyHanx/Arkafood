"""Loads the Peruvian food dataset into the database (spec section 5, seed rules)."""

from collections.abc import Container
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from typing import Any
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.errors import validation_message
from app.models.food import Food, FoodCategory, RecipeComponent
from app.schemas.food_dataset import DatasetCategory, DatasetComponent, DatasetFood, FoodDataset
from app.services.search import build_search_text

ComponentRow = tuple[int, UUID, Decimal]


class InvalidDatasetError(Exception):
    def __init__(self, problems: dict[str, str]) -> None:
        super().__init__("El dataset de alimentos no es válido.")
        self.problems = problems


@dataclass
class SeedSummary:
    inserted: int = 0
    updated: int = 0
    unchanged: int = 0
    archived: int = 0


def load_food_dataset(path: Path) -> FoodDataset:
    """Validates the whole file before anything touches the database."""
    try:
        return FoodDataset.model_validate_json(path.read_bytes())
    except ValidationError as error:
        raise InvalidDatasetError(_dataset_problems(error)) from error


def _dataset_problems(error: ValidationError) -> dict[str, str]:
    """Problems keyed by their place in the JSON, such as "alimentos.12.kcal"."""
    problems: dict[str, str] = {}
    for detail in error.errors():
        location = ".".join(str(part) for part in detail["loc"]) or "dataset"
        problems.setdefault(location, validation_message(dict(detail)))
    return problems


def seed_food_catalog(session: Session, dataset: FoodDataset) -> SeedSummary:
    """Upserts global foods by slug and archives the ones the dataset no longer has.

    It only flushes: the caller owns the transaction, so a failure applies nothing.
    """
    _upsert_categories(session, dataset.categories)
    existing = _dataset_foods_by_slug(session)
    foods_by_slug: dict[str, Food] = {}
    inserted: set[str] = set()
    changed: set[str] = set()

    for item in dataset.foods:
        food = existing.get(item.slug)
        if food is None:
            food = Food(slug=item.slug, components=[], **_food_values(item))
            session.add(food)
            inserted.add(item.slug)
        elif _assign_changes(food, _food_values(item)):
            changed.add(item.slug)
        foods_by_slug[item.slug] = food
    session.flush()

    components_by_recipe = {recipe.slug: recipe.components for recipe in dataset.recipes}
    for slug, food in foods_by_slug.items():
        desired = _component_rows(components_by_recipe.get(slug, []), foods_by_slug)
        if _replace_components(session, food, desired):
            changed.add(slug)

    archived = _archive_missing(existing, foods_by_slug.keys())
    session.flush()

    updated = len(changed - inserted)
    return SeedSummary(
        inserted=len(inserted),
        updated=updated,
        unchanged=len(dataset.foods) - len(inserted) - updated,
        archived=archived,
    )


def _upsert_categories(session: Session, categories: list[DatasetCategory]) -> None:
    existing = {category.id: category for category in session.scalars(select(FoodCategory))}
    for item in categories:
        values = {"name": item.name, "sort_order": item.sort_order}
        category = existing.get(item.id)
        if category is None:
            session.add(FoodCategory(id=item.id, **values))
        else:
            _assign_changes(category, values)
    session.flush()


def _dataset_foods_by_slug(session: Session) -> dict[str, Food]:
    """Dataset foods are global and have a slug; foods created by users never have one."""
    foods = session.scalars(
        select(Food)
        .where(Food.slug.is_not(None), Food.owner_id.is_(None))
        .options(selectinload(Food.components))
    )
    return {food.slug: food for food in foods if food.slug is not None}


def _food_values(item: DatasetFood) -> dict[str, Any]:
    return {
        "name": item.name,
        "category_id": item.category_id,
        "state": item.state,
        "kcal": item.kcal,
        "protein_g": item.protein_g,
        "carbs_g": item.carbs_g,
        "fat_g": item.fat_g,
        "fiber_g": item.fiber_g,
        "alcohol_g": item.alcohol_g,
        "serving_label": item.serving_label,
        "serving_g": item.serving_g,
        "animal_protein_pct": item.animal_protein_pct,
        "protein_group": item.protein_group,
        "high_protein": item.high_protein,
        "aliases": item.aliases,
        "data_origin": item.data_origin,
        "notes": item.notes,
        "search_text": build_search_text(item.name, item.aliases),
        "is_archived": False,
    }


def _assign_changes(target: Any, values: dict[str, Any]) -> bool:
    changed = False
    for name, value in values.items():
        if getattr(target, name) != value:
            setattr(target, name, value)
            changed = True
    return changed


def _component_rows(
    components: list[DatasetComponent], foods_by_slug: dict[str, Food]
) -> list[ComponentRow]:
    return [
        (position, foods_by_slug[component.food_slug].id, component.grams)
        for position, component in enumerate(components, start=1)
    ]


def _replace_components(session: Session, food: Food, desired: list[ComponentRow]) -> bool:
    current = [(row.position, row.component_id, row.grams) for row in food.components]
    if current == desired:
        return False
    if food.components:
        food.components.clear()
        # Flush the deletes first: the new rows reuse the same (recipe_id, position) keys.
        session.flush()
    food.components.extend(
        RecipeComponent(position=position, component_id=component_id, grams=grams)
        for position, component_id, grams in desired
    )
    return True


def _archive_missing(existing: dict[str, Food], dataset_slugs: Container[str]) -> int:
    missing = [
        food
        for slug, food in existing.items()
        if slug not in dataset_slugs and not food.is_archived
    ]
    for food in missing:
        food.is_archived = True
    return len(missing)
