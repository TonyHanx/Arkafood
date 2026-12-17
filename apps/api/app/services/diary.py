import uuid
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import asdict, dataclass
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import AppError, validation_error
from app.models import Food, FoodServing, MealEntry, NutritionTarget
from app.models.meal_entry import MAX_QUANTITY_G, MEALS, Meal
from app.schemas.diary import (
    DayProtein,
    DayTargets,
    DiaryCopy,
    DiaryDay,
    DiaryEntry,
    DiaryEntryResponse,
    DiaryMeal,
    EntryCreate,
    EntryUpdate,
    FoodProtein,
    MacroTotals,
    MealProtein,
)
from app.schemas.foods import NutrientValues
from app.services.foods import find_loggable_food, food_nutrients
from app.services.nutrition import (
    API_NUTRIENT_PLACES,
    EntryNutrients,
    entry_nutrients,
    meal_protein_reference,
    percentage,
    rescale_entry,
    round_half_up,
    servings_to_grams,
)
from app.services.profiles import weight_on
from app.services.targets import current_targets

ENTRY_NOT_FOUND_MESSAGE = "No encontramos ese registro."
FUTURE_DATE_MESSAGE = "No puedes registrar comidas en una fecha futura."
QUANTITY_RANGE_MESSAGE = f"La cantidad debe estar entre 0.1 y {MAX_QUANTITY_G:,} g."
OTHER_FOOD_SERVING_MESSAGE = "Elige una porción de este alimento."
SAME_DAY_MESSAGE = "Elige otro día para copiar."
NOTHING_TO_COPY_MESSAGE = "No hay registros para copiar."

DAY_TOTAL_PLACES = Decimal("0.1")
TOP_FOODS = 5
MACROS = tuple(MacroTotals.model_fields)
NUTRIENTS = tuple(NutrientValues.model_fields)
ENTRY_NUTRIENTS = (*NUTRIENTS, "animal_protein_g")


def get_day(session: Session, user_id: uuid.UUID, day: date) -> DiaryDay:
    entries = list(
        session.scalars(
            select(MealEntry)
            .where(
                MealEntry.user_id == user_id,
                MealEntry.date == day,
                MealEntry.deleted_at.is_(None),
            )
            .order_by(MealEntry.created_at, MealEntry.id)
        )
    )
    targets = current_targets(session, user_id, day)
    return DiaryDay(
        date=day,
        targets=DayTargets.model_validate(targets) if targets else None,
        totals=NutrientValues(**_totals(entries, NUTRIENTS)),
        remaining=_remaining(entries, targets) if targets else None,
        protein=_day_protein(entries, weight_on(session, user_id, day)),
        meals=[
            DiaryMeal(
                meal=meal,
                totals=MacroTotals(**_totals(meal_entries, MACROS)),
                entries=[DiaryEntry(**_entry_fields(entry)) for entry in meal_entries],
            )
            for meal in MEALS
            for meal_entries in [[entry for entry in entries if entry.meal == meal]]
        ],
    )


def create_entry(
    session: Session, user_id: uuid.UUID, data: EntryCreate, today: date
) -> DiaryEntryResponse:
    check_not_future(data.date, today)
    food = find_loggable_food(session, data.food_id, user_id)
    serving_label, serving_g = _serving(session, food, data.serving_id)
    entry = new_entry(
        user_id,
        data.date,
        data.meal,
        food,
        LoggedAmount(
            quantity_g=_quantity(data.servings, data.quantity_g, serving_g),
            servings=data.servings,
            serving_label=serving_label,
            serving_g=serving_g,
        ),
    )
    session.add(entry)
    session.flush()
    return entry_response(entry)


def copy_entries(
    session: Session, user_id: uuid.UUID, day: date, data: DiaryCopy, today: date
) -> list[DiaryEntryResponse]:
    """Repeats the snapshots as they are, even of archived foods: it is what was eaten."""
    check_not_future(day, today)
    if data.from_date == day:
        raise validation_error("from_date", SAME_DAY_MESSAGE)
    query = select(MealEntry).where(
        MealEntry.user_id == user_id,
        MealEntry.date == data.from_date,
        MealEntry.deleted_at.is_(None),
    )
    if data.meal is not None:
        query = query.where(MealEntry.meal == data.meal)
    sources = list(session.scalars(query.order_by(MealEntry.created_at, MealEntry.id)))
    if not sources:
        raise AppError(404, "not_found", NOTHING_TO_COPY_MESSAGE)
    copies = [_copy(entry, day) for entry in sources]
    session.add_all(copies)
    session.flush()
    return [entry_response(entry) for entry in copies]


def update_entry(
    session: Session, user_id: uuid.UUID, entry_id: uuid.UUID, data: EntryUpdate, today: date
) -> DiaryEntryResponse:
    entry = _active_entry(session, user_id, entry_id)
    if data.date is not None:
        check_not_future(data.date, today)
        entry.date = data.date
    if data.meal is not None:
        entry.meal = data.meal
    if data.servings is not None or data.quantity_g is not None:
        _change_quantity(entry, data.servings, data.quantity_g)
    session.flush()
    return entry_response(entry)


def delete_entry(session: Session, user_id: uuid.UUID, entry_id: uuid.UUID, now: datetime) -> None:
    """Soft delete: the row stays, so a restore gives back exactly the same entry."""
    _active_entry(session, user_id, entry_id).deleted_at = now
    session.flush()


def restore_entry(session: Session, user_id: uuid.UUID, entry_id: uuid.UUID) -> DiaryEntryResponse:
    """Repeating it changes nothing, so a retry after a lost response is safe."""
    entry = _own_entry(session, user_id, entry_id)
    entry.deleted_at = None
    session.flush()
    return entry_response(entry)


def _own_entry(session: Session, user_id: uuid.UUID, entry_id: uuid.UUID) -> MealEntry:
    """Also finds deleted entries. Another user's entry answers 404, like a missing one."""
    entry = session.get(MealEntry, entry_id)
    if entry is None or entry.user_id != user_id:
        raise AppError(404, "not_found", ENTRY_NOT_FOUND_MESSAGE)
    return entry


def _active_entry(session: Session, user_id: uuid.UUID, entry_id: uuid.UUID) -> MealEntry:
    entry = _own_entry(session, user_id, entry_id)
    if entry.deleted_at is not None:
        raise AppError(404, "not_found", ENTRY_NOT_FOUND_MESSAGE)
    return entry


def check_not_future(day: date, today: date) -> None:
    if day > today:
        raise validation_error("date", FUTURE_DATE_MESSAGE)


@dataclass(frozen=True)
class LoggedAmount:
    """How much was logged, as it was written: "2 × 1 unidad (30 g)" or "150 g"."""

    quantity_g: Decimal
    servings: Decimal | None
    serving_label: str
    serving_g: Decimal


def new_entry(
    user_id: uuid.UUID, day: date, meal: Meal, food: Food, amount: LoggedAmount
) -> MealEntry:
    """An entry with the food's current values: from here on, its snapshot."""
    nutrients = entry_nutrients(food_nutrients(food), food.animal_protein_pct, amount.quantity_g)
    return MealEntry(
        user_id=user_id,
        date=day,
        meal=meal,
        food_id=food.id,
        food_name=food.name,
        quantity_g=amount.quantity_g,
        servings=amount.servings,
        serving_label=amount.serving_label,
        serving_g=amount.serving_g,
        **asdict(nutrients),
    )


def _copy(entry: MealEntry, day: date) -> MealEntry:
    return MealEntry(
        user_id=entry.user_id,
        date=day,
        meal=entry.meal,
        food_id=entry.food_id,
        food_name=entry.food_name,
        quantity_g=entry.quantity_g,
        servings=entry.servings,
        serving_label=entry.serving_label,
        serving_g=entry.serving_g,
        **{name: getattr(entry, name) for name in ENTRY_NUTRIENTS},
    )


def _serving(session: Session, food: Food, serving_id: uuid.UUID | None) -> tuple[str, Decimal]:
    """The serving the entry keeps in its snapshot: the typical one or an extra one."""
    if serving_id is None:
        return food.serving_label, food.serving_g
    serving = session.get(FoodServing, serving_id)
    if serving is None or serving.food_id != food.id:
        raise validation_error("serving_id", OTHER_FOOD_SERVING_MESSAGE)
    return serving.label, serving.grams


def _quantity(servings: Decimal | None, quantity_g: Decimal | None, serving_g: Decimal) -> Decimal:
    if servings is None:
        assert quantity_g is not None
        return quantity_g
    grams = servings_to_grams(servings, serving_g)
    if not 0 < grams <= MAX_QUANTITY_G:
        raise validation_error("servings", QUANTITY_RANGE_MESSAGE)
    return grams


def _change_quantity(
    entry: MealEntry, servings: Decimal | None, quantity_g: Decimal | None
) -> None:
    """Rescales the snapshot instead of reading the food again (spec 4.2)."""
    new_quantity = _quantity(servings, quantity_g, entry.serving_g)
    snapshot = EntryNutrients(**{name: getattr(entry, name) for name in ENTRY_NUTRIENTS})
    for name, value in asdict(rescale_entry(snapshot, entry.quantity_g, new_quantity)).items():
        setattr(entry, name, value)
    entry.quantity_g = new_quantity
    entry.servings = servings


def _sum(entries: Iterable[MealEntry], nutrient: str) -> Decimal:
    return sum((getattr(entry, nutrient) for entry in entries), Decimal(0))


def rounded_total(value: Decimal) -> float:
    return float(round_half_up(value, DAY_TOTAL_PLACES))


def _totals(entries: list[MealEntry], nutrients: Iterable[str]) -> dict[str, float]:
    return {name: rounded_total(_sum(entries, name)) for name in nutrients}


def _remaining(entries: list[MealEntry], targets: NutritionTarget) -> MacroTotals:
    return MacroTotals(
        **{name: rounded_total(getattr(targets, name) - _sum(entries, name)) for name in MACROS}
    )


def _day_protein(entries: list[MealEntry], weight_kg: Decimal | None) -> DayProtein:
    total = _sum(entries, "protein_g")
    animal = _sum(entries, "animal_protein_g")
    by_meal = defaultdict(list)
    by_food = defaultdict(list)
    for entry in entries:
        by_meal[entry.meal].append(entry)
        by_food[entry.food_id].append(entry)
    foods = [
        (_sum(food_entries, "protein_g"), food_entries[-1].food_name, food_id)
        for food_id, food_entries in by_food.items()
    ]
    top_foods = sorted(
        (food for food in foods if food[0] > 0), key=lambda food: (-food[0], food[1])
    )
    return DayProtein(
        animal_g=rounded_total(animal),
        plant_g=rounded_total(total - animal),
        animal_pct=percentage(animal, total),
        per_meal_reference_g=(
            rounded_total(meal_protein_reference(weight_kg)) if weight_kg is not None else None
        ),
        by_meal=[
            MealProtein(meal=meal, protein_g=rounded_total(_sum(by_meal[meal], "protein_g")))
            for meal in MEALS
            if meal in by_meal
        ],
        top_foods=[
            FoodProtein(food_id=food_id, name=name, protein_g=rounded_total(protein))
            for protein, name, food_id in top_foods[:TOP_FOODS]
        ],
    )


def _entry_fields(entry: MealEntry) -> dict[str, object]:
    return {
        "id": entry.id,
        "food_id": entry.food_id,
        "food_name": entry.food_name,
        "quantity_g": float(entry.quantity_g),
        "servings": float(entry.servings) if entry.servings is not None else None,
        "serving_label": entry.serving_label,
        "serving_g": float(entry.serving_g),
    } | {
        name: float(round_half_up(getattr(entry, name), API_NUTRIENT_PLACES))
        for name in ENTRY_NUTRIENTS
    }


def entry_response(entry: MealEntry) -> DiaryEntryResponse:
    return DiaryEntryResponse(**_entry_fields(entry), date=entry.date, meal=entry.meal)
