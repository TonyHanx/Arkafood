import uuid
from bisect import bisect_right
from collections.abc import Iterable
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import AppError
from app.models import NutritionTarget, Profile
from app.schemas.targets import CustomTargetsRequest, TargetsPreview
from app.services.nutrition import (
    SuggestedTargets,
    TargetInputs,
    calculate_targets,
    fiber_reference,
)

NO_TARGETS_MESSAGE = "Todavía no tienes metas. Completa tu perfil para calcularlas."
TARGET_VALUES = ("kcal", "protein_g", "carbs_g", "fat_g", "fiber_g")
PROFILE_INPUTS = (
    "sex",
    "birth_date",
    "height_cm",
    "activity_level",
    "goal",
    "goal_rate_kg_week",
    "protein_g_per_kg",
    "fat_pct",
)


def target_inputs(source: object, weight_kg: Decimal) -> TargetInputs:
    """Inputs from a saved profile or from a request with the same fields."""
    return TargetInputs(
        **{name: getattr(source, name) for name in PROFILE_INPUTS}, weight_kg=weight_kg
    )


def preview_response(targets: SuggestedTargets) -> TargetsPreview:
    return TargetsPreview(
        bmr=float(targets.bmr),
        tdee=float(targets.tdee),
        adjustment=float(targets.adjustment),
        kcal=targets.kcal,
        protein_g=targets.protein_g,
        carbs_g=targets.carbs_g,
        fat_g=targets.fat_g,
        fiber_g=targets.fiber_g,
        floor_applied=targets.floor_applied,
        warning=targets.warning,
    )


def current_targets(session: Session, user_id: uuid.UUID, today: date) -> NutritionTarget | None:
    """The latest row that started on or before today. Days before the first row use the
    oldest one (spec 4.3)."""
    rows = select(NutritionTarget).where(NutritionTarget.user_id == user_id)
    in_effect = session.scalar(
        rows.where(NutritionTarget.effective_from <= today)
        .order_by(NutritionTarget.effective_from.desc())
        .limit(1)
    )
    if in_effect is not None:
        return in_effect
    return session.scalar(rows.order_by(NutritionTarget.effective_from).limit(1))


def targets_by_day(
    session: Session, user_id: uuid.UUID, days: Iterable[date]
) -> dict[date, NutritionTarget]:
    """`current_targets` for many days with one query. Empty for someone without targets."""
    history = list(
        session.scalars(
            select(NutritionTarget)
            .where(NutritionTarget.user_id == user_id)
            .order_by(NutritionTarget.effective_from)
        )
    )
    if not history:
        return {}
    starts = [row.effective_from for row in history]
    return {day: history[max(bisect_right(starts, day) - 1, 0)] for day in days}


def require_current_targets(session: Session, user_id: uuid.UUID, today: date) -> NutritionTarget:
    targets = current_targets(session, user_id, today)
    if targets is None:
        raise AppError(404, "not_found", NO_TARGETS_MESSAGE)
    return targets


def save_targets(
    session: Session,
    user_id: uuid.UUID,
    today: date,
    values: dict[str, int],
    *,
    is_custom: bool,
    floor_applied: bool,
) -> NutritionTarget:
    """Creates today's row or updates it, so the history keeps one row per day."""
    row = session.scalar(
        select(NutritionTarget).where(
            NutritionTarget.user_id == user_id, NutritionTarget.effective_from == today
        )
    )
    if row is None:
        row = NutritionTarget(user_id=user_id, effective_from=today)
        session.add(row)
    for name, value in values.items():
        setattr(row, name, value)
    row.is_custom = is_custom
    row.floor_applied = floor_applied
    session.flush()
    return row


def reset_to_suggested_targets(
    session: Session, profile: Profile, weight_kg: Decimal, today: date
) -> NutritionTarget:
    suggested = calculate_targets(target_inputs(profile, weight_kg), today)
    return _save_suggested(session, profile.user_id, today, suggested)


def refresh_suggested_targets(
    session: Session, profile: Profile, weight_kg: Decimal, today: date
) -> NutritionTarget:
    """Recomputes the targets after a profile or weight change, unless they are custom.
    A change that leaves them equal adds no row to the history."""
    current = current_targets(session, profile.user_id, today)
    if current is not None and current.is_custom:
        return current
    suggested = calculate_targets(target_inputs(profile, weight_kg), today)
    if current is not None and _matches(current, suggested):
        return current
    return _save_suggested(session, profile.user_id, today, suggested)


def _save_suggested(
    session: Session, user_id: uuid.UUID, today: date, suggested: SuggestedTargets
) -> NutritionTarget:
    values = {name: getattr(suggested, name) for name in TARGET_VALUES}
    return save_targets(
        session, user_id, today, values, is_custom=False, floor_applied=suggested.floor_applied
    )


def _matches(row: NutritionTarget, suggested: SuggestedTargets) -> bool:
    return row.floor_applied == suggested.floor_applied and all(
        getattr(row, name) == getattr(suggested, name) for name in TARGET_VALUES
    )


def set_custom_targets(
    session: Session, user_id: uuid.UUID, request: CustomTargetsRequest, today: date
) -> NutritionTarget:
    values = request.model_dump() | {"fiber_g": fiber_reference(request.kcal)}
    return save_targets(session, user_id, today, values, is_custom=True, floor_applied=False)
