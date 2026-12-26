from collections.abc import Sequence
from dataclasses import dataclass, fields
from typing import Any
from uuid import UUID

from sqlalchemy import ColumnElement, func, or_, select, text
from sqlalchemy.orm import Session, selectinload

from app.errors import AppError
from app.models.food import Food, FoodCategory, FoodFavorite, RecipeComponent
from app.schemas.foods import (
    ExtraServing,
    FoodCategoryResponse,
    FoodComponent,
    FoodDetail,
    FoodPage,
    FoodSummary,
    NutrientValues,
)
from app.services.nutrition import Nutrients, scale_nutrients
from app.services.search import normalize_search_text

FOOD_NOT_FOUND_MESSAGE = "No encontramos ese alimento."

# The <% / %> operators compare against this setting, whose default (0.6) is too strict
# for typos like "lomo zaltado". SET LOCAL keeps it inside the current transaction.
SET_WORD_SIMILARITY_THRESHOLD = text("SET LOCAL pg_trgm.word_similarity_threshold = 0.4")


@dataclass(frozen=True)
class FoodFilters:
    viewer_id: UUID
    query: str | None = None
    category_id: str | None = None
    high_protein: bool | None = None
    favorites_only: bool = False
    own_only: bool = False


def list_categories(session: Session) -> list[FoodCategoryResponse]:
    categories = session.scalars(select(FoodCategory).order_by(FoodCategory.sort_order))
    return [
        FoodCategoryResponse(id=category.id, name=category.name, sort_order=category.sort_order)
        for category in categories
    ]


def search_foods(session: Session, filters: FoodFilters, *, limit: int, offset: int) -> FoodPage:
    """Spec section 5: a match contains the query or is similar enough to it; results
    starting with the query come first, then those with a word starting with it."""
    conditions = _filter_conditions(filters)
    ordering: list[Any] = [FoodCategory.sort_order, Food.name]
    query = normalize_search_text(filters.query or "")
    if query:
        session.execute(SET_WORD_SIMILARITY_THRESHOLD)
        conditions.append(or_(Food.search_text.contains(query), Food.search_text.op("%>")(query)))
        ordering = [
            Food.search_text.startswith(query).desc(),
            Food.search_text.contains(f" {query}").desc(),
            func.word_similarity(query, Food.search_text).desc(),
            *ordering,
        ]

    total = session.scalar(select(func.count()).select_from(Food).where(*conditions)) or 0
    foods = session.scalars(
        select(Food)
        .join(Food.category)
        .options(selectinload(Food.extra_servings))
        .where(*conditions)
        .order_by(*ordering)
        .limit(limit)
        .offset(offset)
    ).all()
    favorites = favorite_ids(session, filters.viewer_id, foods)
    items = [FoodSummary(**summary_fields(food, food.id in favorites)) for food in foods]
    return FoodPage(items=items, total=total, limit=limit, offset=offset)


def get_food_detail(session: Session, food_id: UUID, viewer_id: UUID) -> FoodDetail:
    """Archived foods are still returned: diary entries keep pointing to them. Another
    user's food answers 404, so its existence is not revealed."""
    food = session.get(
        Food,
        food_id,
        options=[selectinload(Food.components).joinedload(RecipeComponent.component)],
    )
    if food is None or not _is_visible(food, viewer_id):
        raise AppError(404, "not_found", FOOD_NOT_FOUND_MESSAGE)
    return food_detail(session, food, viewer_id)


def food_detail(session: Session, food: Food, viewer_id: UUID) -> FoodDetail:
    return FoodDetail(
        **summary_fields(food, food.id in favorite_ids(session, viewer_id, [food])),
        state=food.state,
        notes=food.notes,
        is_archived=food.is_archived,
        components=[
            FoodComponent(
                position=component.position,
                food_id=component.component_id,
                name=component.component.name,
                grams=float(component.grams),
            )
            for component in food.components
        ],
    )


def find_visible_food(session: Session, food_id: UUID, viewer_id: UUID) -> Food:
    food = session.get(Food, food_id)
    if food is None or not _is_visible(food, viewer_id):
        raise AppError(404, "not_found", FOOD_NOT_FOUND_MESSAGE)
    return food


def find_loggable_food(session: Session, food_id: UUID, viewer_id: UUID) -> Food:
    food = find_visible_food(session, food_id, viewer_id)
    if not is_loggable(food, viewer_id):
        raise AppError(404, "not_found", FOOD_NOT_FOUND_MESSAGE)
    return food


def is_loggable(food: Food, viewer_id: UUID) -> bool:
    """Archived foods keep their detail, but they no longer enter the diary."""
    return _is_visible(food, viewer_id) and not food.is_archived


def favorite_ids(session: Session, viewer_id: UUID, foods: Sequence[Food]) -> set[UUID]:
    if not foods:
        return set()
    return set(
        session.scalars(
            select(FoodFavorite.food_id).where(
                FoodFavorite.user_id == viewer_id,
                FoodFavorite.food_id.in_([food.id for food in foods]),
            )
        )
    )


def food_nutrients(food: Food) -> Nutrients:
    return Nutrients(**{field.name: getattr(food, field.name) for field in fields(Nutrients)})


def _is_visible(food: Food, viewer_id: UUID) -> bool:
    return food.owner_id is None or food.owner_id == viewer_id


def _filter_conditions(filters: FoodFilters) -> list[ColumnElement[bool]]:
    conditions = [
        Food.is_archived.is_(False),
        or_(Food.owner_id.is_(None), Food.owner_id == filters.viewer_id),
    ]
    if filters.category_id is not None:
        conditions.append(Food.category_id == filters.category_id)
    if filters.high_protein is not None:
        conditions.append(Food.high_protein.is_(filters.high_protein))
    if filters.favorites_only:
        favorites = select(FoodFavorite.food_id).where(FoodFavorite.user_id == filters.viewer_id)
        conditions.append(Food.id.in_(favorites))
    if filters.own_only:
        conditions.append(Food.owner_id == filters.viewer_id)
    return conditions


def summary_fields(food: Food, is_favorite: bool) -> dict[str, Any]:
    per_100g = food_nutrients(food)
    return {
        "id": food.id,
        "name": food.name,
        "category_id": food.category_id,
        "serving_label": food.serving_label,
        "serving_g": float(food.serving_g),
        "high_protein": food.high_protein,
        "protein_group": food.protein_group,
        "animal_protein_pct": food.animal_protein_pct,
        "per_100g": _nutrient_values(per_100g),
        "per_serving": _nutrient_values(scale_nutrients(per_100g, food.serving_g)),
        "is_favorite": is_favorite,
        "extra_servings": [
            ExtraServing(id=serving.id, label=serving.label, grams=float(serving.grams))
            for serving in food.extra_servings
        ],
        "data_origin": food.data_origin,
    }


def _nutrient_values(nutrients: Nutrients) -> NutrientValues:
    return NutrientValues(
        kcal=float(nutrients.kcal),
        protein_g=float(nutrients.protein_g),
        carbs_g=float(nutrients.carbs_g),
        fat_g=float(nutrients.fat_g),
        fiber_g=float(nutrients.fiber_g),
        alcohol_g=float(nutrients.alcohol_g),
    )
