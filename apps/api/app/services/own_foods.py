"""Foods a user creates from a label, like "Mi whey" (spec 5). Only the owner sees them."""

from dataclasses import asdict
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import DEFAULT_ERRORS, AppError
from app.models.food import Food, FoodCategory, FoodServing
from app.schemas.foods import FoodDetail, FoodInput
from app.services.foods import FOOD_NOT_FOUND_MESSAGE, find_visible_food, food_detail
from app.services.nutrition import (
    GRAMS_PER_REFERENCE,
    Nutrients,
    is_high_protein,
    kcal_match_macros,
    macro_grams,
    per_100g_from_amount,
    protein_group,
    rounded_for_storage,
)
from app.services.search import build_search_text, normalize_search_text

MAX_KCAL_PER_100G = 900
# Not asked in the form: no screen shows it, and most foods people add come in a package.
OWN_FOOD_STATE = "procesado"

CATALOG_FOOD_MESSAGE = "Los alimentos de la base no se pueden editar."
NAME_TAKEN_MESSAGE = "Ya tienes un alimento con ese nombre."
CATEGORY_MESSAGE = "Elige una categoría de la lista."
FIBER_OVER_CARBS_MESSAGE = (
    "La fibra es parte de los carbohidratos totales: no puede ser mayor que ellos."
)
TOO_MANY_KCAL_MESSAGE = (
    f"Son más de {MAX_KCAL_PER_100G} kcal por cada 100 g, y ningún alimento llega a tanto. "
    "Revisa si sobra un cero."
)
KCAL_MISMATCH_MESSAGE = "Las calorías no cuadran con los macros. Revisa la etiqueta."
REPEATED_SERVING_MESSAGE = "Ya hay una porción con ese nombre."


def create_food(session: Session, owner_id: UUID, data: FoodInput) -> FoodDetail:
    per_100g = _checked_per_100g(session, owner_id, data, editing=None)
    food = Food(owner_id=owner_id, data_origin="usuario", state=OWN_FOOD_STATE, aliases=[])
    _apply(food, data, per_100g)
    session.add(food)
    session.flush()
    return food_detail(session, food, owner_id)


def replace_food(session: Session, owner_id: UUID, food_id: UUID, data: FoodInput) -> FoodDetail:
    """The diary keeps what was logged before: each entry has its own snapshot (spec 4.2)."""
    food = _active_own_food(session, owner_id, food_id)
    per_100g = _checked_per_100g(session, owner_id, data, editing=food)
    # The old servings go first: the new ones reuse their positions.
    food.extra_servings.clear()
    session.flush()
    _apply(food, data, per_100g)
    session.flush()
    return food_detail(session, food, owner_id)


def archive_food(session: Session, owner_id: UUID, food_id: UUID) -> None:
    """Archived, not deleted: diary entries keep pointing to it (spec 5)."""
    _active_own_food(session, owner_id, food_id).is_archived = True
    session.flush()


def restore_food(session: Session, owner_id: UUID, food_id: UUID) -> FoodDetail:
    """Repeating it changes nothing, so a retry after a lost response is safe."""
    food = _own_food(session, owner_id, food_id)
    if food.is_archived:
        _check_name_is_free(session, owner_id, food.name, editing=food)
        food.is_archived = False
        session.flush()
    return food_detail(session, food, owner_id)


def _own_food(session: Session, owner_id: UUID, food_id: UUID) -> Food:
    food = find_visible_food(session, food_id, owner_id)
    if food.owner_id is None:
        raise AppError(403, "forbidden", CATALOG_FOOD_MESSAGE)
    return food


def _active_own_food(session: Session, owner_id: UUID, food_id: UUID) -> Food:
    food = _own_food(session, owner_id, food_id)
    if food.is_archived:
        raise AppError(404, "not_found", FOOD_NOT_FOUND_MESSAGE)
    return food


def _checked_per_100g(
    session: Session, owner_id: UUID, data: FoodInput, editing: Food | None
) -> Nutrients:
    """The label taken to 100 g, once it makes sense. Every problem is reported at once,
    next to its field; the kcal are only compared when the grams are right."""
    label_grams = data.serving_g if data.nutrients_per == "serving" else GRAMS_PER_REFERENCE
    per_100g = per_100g_from_amount(_label_nutrients(data), label_grams)
    problems = _label_problems(data, per_100g, label_grams)
    if session.get(FoodCategory, data.category_id) is None:
        problems["category_id"] = CATEGORY_MESSAGE
    if not problems and not data.confirm_kcal_mismatch and not kcal_match_macros(per_100g):
        problems["confirm_kcal_mismatch"] = KCAL_MISMATCH_MESSAGE
    if problems:
        code, message = DEFAULT_ERRORS[422]
        raise AppError(422, code, message, problems)
    _check_name_is_free(session, owner_id, data.name, editing)
    return rounded_for_storage(per_100g)


def _label_nutrients(data: FoodInput) -> Nutrients:
    return Nutrients(
        kcal=data.kcal,
        protein_g=data.protein_g,
        carbs_g=data.carbs_g,
        fat_g=data.fat_g,
        fiber_g=data.fiber_g,
        alcohol_g=data.alcohol_g,
    )


def _label_problems(data: FoodInput, per_100g: Nutrients, label_grams: Decimal) -> dict[str, str]:
    problems: dict[str, str] = {}
    if data.fiber_g > data.carbs_g:
        problems["fiber_g"] = FIBER_OVER_CARBS_MESSAGE
    if macro_grams(per_100g) > GRAMS_PER_REFERENCE:
        problems["macros"] = _macros_over_message(data, label_grams)
    if per_100g.kcal > MAX_KCAL_PER_100G:
        problems["kcal"] = TOO_MANY_KCAL_MESSAGE
    labels = [normalize_search_text(data.serving_label)]
    for index, serving in enumerate(data.extra_servings):
        label = normalize_search_text(serving.label)
        if label in labels:
            problems[f"extra_servings.{index}.label"] = REPEATED_SERVING_MESSAGE
        labels.append(label)
    return problems


def _macros_over_message(data: FoodInput, label_grams: Decimal) -> str:
    total = data.protein_g + data.carbs_g + data.fat_g + data.alcohol_g
    limit = (
        f"la porción de {_grams_text(label_grams)}" if data.nutrients_per == "serving" else "100 g"
    )
    return (
        f"Proteína, carbohidratos, grasa y alcohol suman {_grams_text(total)}, más que {limit}. "
        "Revisa si sobra un cero."
    )


def _grams_text(grams: Decimal) -> str:
    return f"{grams.normalize():f} g"


def _check_name_is_free(session: Session, owner_id: UUID, name: str, editing: Food | None) -> None:
    same_name = select(Food.id).where(
        Food.owner_id == owner_id,
        Food.is_archived.is_(False),
        Food.search_text == build_search_text(name, []),
    )
    if editing is not None:
        same_name = same_name.where(Food.id != editing.id)
    if session.scalar(same_name.limit(1)) is not None:
        raise AppError(409, "conflict", NAME_TAKEN_MESSAGE, {"name": NAME_TAKEN_MESSAGE})


def _apply(food: Food, data: FoodInput, per_100g: Nutrients) -> None:
    for name, value in asdict(per_100g).items():
        setattr(food, name, value)
    food.name = data.name
    food.category_id = data.category_id
    food.serving_label = data.serving_label
    food.serving_g = data.serving_g
    food.animal_protein_pct = data.animal_protein_pct
    food.protein_group = protein_group(per_100g.protein_g, data.animal_protein_pct)
    food.high_protein = is_high_protein(per_100g, data.serving_g)
    food.search_text = build_search_text(data.name, [])
    food.extra_servings = [
        FoodServing(label=serving.label, grams=serving.grams, position=position)
        for position, serving in enumerate(data.extra_servings, start=1)
    ]
