from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.errors import AppError
from app.models import Food, MealEntry, SavedMeal, SavedMealItem
from app.schemas.diary import MacroTotals
from app.schemas.saved_meals import (
    SavedMealCreate,
    SavedMealItemResponse,
    SavedMealLog,
    SavedMealLogResult,
    SavedMealRename,
    SavedMealResponse,
    SkippedFood,
)
from app.services.diary import (
    LoggedAmount,
    check_not_future,
    entry_response,
    new_entry,
    rounded_total,
)
from app.services.foods import food_nutrients, is_loggable
from app.services.nutrition import (
    API_NUTRIENT_PLACES,
    EntryNutrients,
    entry_nutrients,
    round_half_up,
)
from app.services.search import normalize_search_text

SAVED_MEAL_NOT_FOUND_MESSAGE = "No encontramos esa comida guardada."
NAME_TAKEN_MESSAGE = "Ya tienes una comida guardada con ese nombre."
NOTHING_TO_SAVE_MESSAGE = "Esa comida no tiene alimentos para guardar."
NOTHING_TO_LOG_MESSAGE = "Ninguno de sus alimentos sigue disponible."


def list_saved_meals(session: Session, user_id: UUID) -> list[SavedMealResponse]:
    meals = session.scalars(
        select(SavedMeal)
        .where(SavedMeal.user_id == user_id, SavedMeal.deleted_at.is_(None))
        .options(selectinload(SavedMeal.items).selectinload(SavedMealItem.food))
    )
    by_name = sorted(meals, key=lambda meal: (normalize_search_text(meal.name), meal.created_at))
    return [_response(meal, user_id) for meal in by_name]


def create_saved_meal(session: Session, user_id: UUID, data: SavedMealCreate) -> SavedMealResponse:
    """Leaves out archived foods: they could not be logged again anyway."""
    _check_name_is_free(session, user_id, data.name, editing=None)
    rows = session.execute(
        select(MealEntry, Food)
        .join(Food, Food.id == MealEntry.food_id)
        .where(
            MealEntry.user_id == user_id,
            MealEntry.date == data.date,
            MealEntry.meal == data.meal,
            MealEntry.deleted_at.is_(None),
        )
        .order_by(MealEntry.created_at, MealEntry.id)
    ).all()
    loggable = [(entry, food) for entry, food in rows if is_loggable(food, user_id)]
    items = [
        SavedMealItem(
            position=position,
            food=food,
            quantity_g=entry.quantity_g,
            servings=entry.servings,
            serving_label=entry.serving_label,
            serving_g=entry.serving_g,
        )
        for position, (entry, food) in enumerate(loggable)
    ]
    if not items:
        raise AppError(404, "not_found", NOTHING_TO_SAVE_MESSAGE)
    meal = SavedMeal(user_id=user_id, name=data.name, items=items)
    session.add(meal)
    session.flush()
    return _response(meal, user_id)


def rename_saved_meal(
    session: Session, user_id: UUID, meal_id: UUID, data: SavedMealRename
) -> SavedMealResponse:
    meal = _active_meal(session, user_id, meal_id)
    _check_name_is_free(session, user_id, data.name, editing=meal)
    meal.name = data.name
    session.flush()
    return _response(meal, user_id)


def delete_saved_meal(session: Session, user_id: UUID, meal_id: UUID, now: datetime) -> None:
    _active_meal(session, user_id, meal_id).deleted_at = now
    session.flush()


def restore_saved_meal(session: Session, user_id: UUID, meal_id: UUID) -> SavedMealResponse:
    """Repeating it changes nothing. Gives 409 if another meal took the name meanwhile."""
    meal = _own_meal(session, user_id, meal_id)
    if meal.deleted_at is not None:
        _check_name_is_free(session, user_id, meal.name, editing=meal)
        meal.deleted_at = None
        session.flush()
    return _response(meal, user_id)


def log_saved_meal(
    session: Session, user_id: UUID, meal_id: UUID, data: SavedMealLog, today: date
) -> SavedMealLogResult:
    """Logs each food with its current values, and says which archived ones stayed out."""
    check_not_future(data.date, today)
    meal = _active_meal(session, user_id, meal_id)
    available = [item for item in meal.items if is_loggable(item.food, user_id)]
    if not available:
        raise AppError(409, "conflict", NOTHING_TO_LOG_MESSAGE)
    entries = [
        new_entry(user_id, data.date, data.meal, item.food, _amount(item)) for item in available
    ]
    session.add_all(entries)
    session.flush()
    return SavedMealLogResult(
        entries=[entry_response(entry) for entry in entries],
        skipped=[
            SkippedFood(food_id=item.food_id, food_name=item.food.name)
            for item in meal.items
            if item not in available
        ],
    )


def _own_meal(session: Session, user_id: UUID, meal_id: UUID) -> SavedMeal:
    """Also finds deleted meals. Another user's meal answers 404, like a missing one."""
    meal = session.get(SavedMeal, meal_id)
    if meal is None or meal.user_id != user_id:
        raise AppError(404, "not_found", SAVED_MEAL_NOT_FOUND_MESSAGE)
    return meal


def _active_meal(session: Session, user_id: UUID, meal_id: UUID) -> SavedMeal:
    meal = _own_meal(session, user_id, meal_id)
    if meal.deleted_at is not None:
        raise AppError(404, "not_found", SAVED_MEAL_NOT_FOUND_MESSAGE)
    return meal


def _check_name_is_free(
    session: Session, user_id: UUID, name: str, editing: SavedMeal | None
) -> None:
    """Names compare like the search does: "Almuerzo" and "almuerzo " are the same."""
    others = select(SavedMeal.name).where(
        SavedMeal.user_id == user_id, SavedMeal.deleted_at.is_(None)
    )
    if editing is not None:
        others = others.where(SavedMeal.id != editing.id)
    wanted = normalize_search_text(name)
    if any(normalize_search_text(other) == wanted for other in session.scalars(others)):
        raise AppError(409, "conflict", NAME_TAKEN_MESSAGE, {"name": NAME_TAKEN_MESSAGE})


def _amount(item: SavedMealItem) -> LoggedAmount:
    return LoggedAmount(
        quantity_g=item.quantity_g,
        servings=item.servings,
        serving_label=item.serving_label,
        serving_g=item.serving_g,
    )


def _response(meal: SavedMeal, user_id: UUID) -> SavedMealResponse:
    lines = [(item, is_loggable(item.food, user_id), _nutrients(item)) for item in meal.items]
    return SavedMealResponse(
        id=meal.id,
        name=meal.name,
        items=[_item(item, available, nutrients) for item, available, nutrients in lines],
        totals=MacroTotals(
            **{
                name: rounded_total(
                    sum((getattr(n, name) for _, available, n in lines if available), Decimal(0))
                )
                for name in MacroTotals.model_fields
            }
        ),
    )


def _nutrients(item: SavedMealItem) -> EntryNutrients:
    return entry_nutrients(food_nutrients(item.food), item.food.animal_protein_pct, item.quantity_g)


def _item(item: SavedMealItem, available: bool, nutrients: EntryNutrients) -> SavedMealItemResponse:
    return SavedMealItemResponse(
        food_id=item.food_id,
        food_name=item.food.name,
        quantity_g=float(item.quantity_g),
        servings=float(item.servings) if item.servings is not None else None,
        serving_label=item.serving_label,
        serving_g=float(item.serving_g),
        kcal=float(round_half_up(nutrients.kcal, API_NUTRIENT_PLACES)),
        protein_g=float(round_half_up(nutrients.protein_g, API_NUTRIENT_PLACES)),
        available=available,
    )
