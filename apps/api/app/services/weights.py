import uuid
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import AppError, validation_error
from app.models import WeightLog
from app.schemas.weights import WeightDeleted, WeightPoint, WeightSaved
from app.services.dates import check_range
from app.services.nutrition import API_NUTRIENT_PLACES, average_weight, round_half_up
from app.services.profiles import (
    first_day_of_weight_window,
    record_weight,
    require_profile,
    require_target_weight,
    weights_between,
)
from app.services.targets import current_targets, refresh_suggested_targets

WEIGHT_NOT_FOUND_MESSAGE = "No encontramos un peso en esa fecha."
ONLY_WEIGHT_MESSAGE = "Es tu único peso registrado. Puedes corregirlo, pero no eliminarlo."
FUTURE_WEIGHT_MESSAGE = "No puedes registrar tu peso en una fecha futura."
DEFAULT_DAYS = 90


def list_weights(
    session: Session, user_id: uuid.UUID, first: date | None, last: date | None, today: date
) -> list[WeightPoint]:
    last = last or today
    first = first or last - timedelta(days=DEFAULT_DAYS - 1)
    check_range(first, last)
    # The first average also needs the weights of the days before the range.
    weights = weights_between(session, user_id, first_day_of_weight_window(first), last)
    return [
        WeightPoint(
            date=day,
            weight_kg=float(weight_kg),
            average_kg=_average_kg(weights, day),
        )
        for day, weight_kg in weights.items()
        if day >= first
    ]


def save_weight(
    session: Session, user_id: uuid.UUID, day: date, weight_kg: Decimal, today: date
) -> WeightSaved:
    if day > today:
        raise validation_error("date", FUTURE_WEIGHT_MESSAGE)
    require_profile(session, user_id)
    record_weight(session, user_id, day, weight_kg)
    session.flush()
    return WeightSaved(
        date=day,
        weight_kg=float(weight_kg),
        new_target_kcal=_refresh_targets(session, user_id, day, today),
    )


def delete_weight(session: Session, user_id: uuid.UUID, day: date, today: date) -> WeightDeleted:
    """Without any weight there would be nothing to compute the targets from, so the only
    one stays."""
    log = session.scalar(
        select(WeightLog).where(WeightLog.user_id == user_id, WeightLog.date == day)
    )
    if log is None:
        raise AppError(404, "not_found", WEIGHT_NOT_FOUND_MESSAGE)
    count = session.scalar(
        select(func.count()).select_from(WeightLog).where(WeightLog.user_id == user_id)
    )
    if count == 1:
        raise AppError(409, "conflict", ONLY_WEIGHT_MESSAGE)
    session.delete(log)
    session.flush()
    return WeightDeleted(new_target_kcal=_refresh_targets(session, user_id, day, today))


def _refresh_targets(
    session: Session, user_id: uuid.UUID, changed_day: date, today: date
) -> int | None:
    """Recomputes the suggested targets and returns the new kcal, only when they changed."""
    if not _counts_for_targets(session, user_id, changed_day, today):
        return None
    before = current_targets(session, user_id, today)
    previous_kcal = before.kcal if before else None
    profile = require_profile(session, user_id)
    weight_kg = require_target_weight(session, user_id, today)
    kcal = refresh_suggested_targets(session, profile, weight_kg, today).kcal
    return kcal if kcal != previous_kcal else None


def _counts_for_targets(
    session: Session, user_id: uuid.UUID, changed_day: date, today: date
) -> bool:
    """Correcting an old weight must not move today's targets (spec 4.3)."""
    if changed_day >= first_day_of_weight_window(today):
        return True
    latest = session.scalar(select(func.max(WeightLog.date)).where(WeightLog.user_id == user_id))
    return latest is None or latest <= changed_day


def _average_kg(weights: dict[date, Decimal], day: date) -> float:
    average = average_weight(weights, day)
    assert average is not None
    return float(round_half_up(average, API_NUTRIENT_PLACES))
