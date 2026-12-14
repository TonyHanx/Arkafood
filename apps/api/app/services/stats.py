import uuid
from collections.abc import Callable
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import Row, func, select
from sqlalchemy.orm import Session

from app.errors import validation_error
from app.models import MealEntry, NutritionTarget
from app.schemas.diary import DayTargets
from app.schemas.foods import NutrientValues
from app.schemas.stats import DaysOnTarget, DayStats, StatsSummary
from app.services.dates import check_range, days_between
from app.services.diary import ENTRY_NUTRIENTS, NUTRIENTS, rounded_total
from app.services.nutrition import (
    is_near_kcal_target,
    mean,
    percentage,
    reaches_protein_target,
)
from app.services.targets import targets_by_day

MAX_DAYS = 92
TOO_MANY_DAYS_MESSAGE = f"Pide como máximo {MAX_DAYS} días."

DayTotals = Row[tuple[date, Decimal]]


def daily_stats(session: Session, user_id: uuid.UUID, first: date, last: date) -> list[DayStats]:
    check_range(first, last)
    if (last - first).days >= MAX_DAYS:
        raise validation_error("from", TOO_MANY_DAYS_MESSAGE)
    days = days_between(first, last)
    totals = _totals_by_day(session, user_id, first, last)
    targets = targets_by_day(session, user_id, days)
    return [_day_stats(day, totals.get(day), targets.get(day)) for day in days]


def summary(session: Session, user_id: uuid.UUID, length: int, today: date) -> StatsSummary:
    """The `length` days before today: a day in progress would pull the averages down. Days
    without entries do not count either, because nobody ate 0 kcal."""
    first, last = today - timedelta(days=length), today - timedelta(days=1)
    totals = _totals_by_day(session, user_id, first, last)
    targets = targets_by_day(session, user_id, totals)
    logged = list(totals.values())
    return StatsSummary(
        start_date=first,
        end_date=last,
        logged_days=len(logged),
        averages=_averages(logged),
        kcal_on_target=_on_target(
            logged, targets, lambda day, goal: is_near_kcal_target(day.kcal, goal.kcal)
        ),
        protein_on_target=_on_target(
            logged,
            targets,
            lambda day, goal: reaches_protein_target(day.protein_g, goal.protein_g),
        ),
    )


def _totals_by_day(
    session: Session, user_id: uuid.UUID, first: date, last: date
) -> dict[date, DayTotals]:
    rows = session.execute(
        select(
            MealEntry.date,
            *(func.sum(getattr(MealEntry, name)).label(name) for name in ENTRY_NUTRIENTS),
        )
        .where(
            MealEntry.user_id == user_id,
            MealEntry.date.between(first, last),
            MealEntry.deleted_at.is_(None),
        )
        .group_by(MealEntry.date)
        .order_by(MealEntry.date)
    )
    return {row.date: row for row in rows}


def _day_stats(day: date, totals: DayTotals | None, targets: NutritionTarget | None) -> DayStats:
    def total(name: str) -> Decimal:
        return getattr(totals, name) if totals else Decimal(0)

    animal_g = total("animal_protein_g")
    return DayStats(
        date=day,
        has_entries=totals is not None,
        targets=DayTargets.model_validate(targets) if targets else None,
        totals=NutrientValues(**{name: rounded_total(total(name)) for name in NUTRIENTS}),
        animal_g=rounded_total(animal_g),
        plant_g=rounded_total(total("protein_g") - animal_g),
    )


def _averages(logged: list[DayTotals]) -> NutrientValues | None:
    if not logged:
        return None
    return NutrientValues(
        **{name: rounded_total(mean([getattr(day, name) for day in logged])) for name in NUTRIENTS}
    )


def _on_target(
    logged: list[DayTotals],
    targets: dict[date, NutritionTarget],
    met: Callable[[DayTotals, NutritionTarget], bool],
) -> DaysOnTarget | None:
    if not targets:
        return None
    days = sum(met(day, targets[day.date]) for day in logged)
    return DaysOnTarget(days=days, pct=percentage(Decimal(days), Decimal(len(logged))))
