import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import AppError, validation_error
from app.models import Profile, User, WeightLog
from app.models.user import DEFAULT_TIMEZONE
from app.schemas.auth import MeResponse, UserResponse
from app.schemas.profile import ProfileResponse, ProfileUpdate
from app.schemas.targets import TargetsResponse
from app.services.dates import local_today
from app.services.nutrition import WEIGHT_WINDOW_DAYS, age_on, average_weight
from app.services.targets import PROFILE_INPUTS, current_targets, refresh_suggested_targets

PROFILE_NOT_FOUND_MESSAGE = "Todavía no completas tu perfil."
WEIGHT_REQUIRED_MESSAGE = "Ingresa tu peso de hoy."
AGE_OUT_OF_RANGE_MESSAGE = "Debes tener entre 14 y 100 años."
MIN_AGE, MAX_AGE = 14, 100


def user_today(session: Session, user_id: uuid.UUID, now: datetime) -> date:
    profile = session.get(Profile, user_id)
    return local_today(now, profile.timezone if profile else DEFAULT_TIMEZONE)


def check_age(birth_date: date, today: date) -> None:
    if not MIN_AGE <= age_on(birth_date, today) <= MAX_AGE:
        raise validation_error("birth_date", AGE_OUT_OF_RANGE_MESSAGE)


def require_profile(session: Session, user_id: uuid.UUID) -> Profile:
    profile = session.get(Profile, user_id)
    if profile is None:
        raise AppError(404, "not_found", PROFILE_NOT_FOUND_MESSAGE)
    return profile


def current_weight(session: Session, user_id: uuid.UUID) -> Decimal | None:
    return session.scalar(
        select(WeightLog.weight_kg)
        .where(WeightLog.user_id == user_id)
        .order_by(WeightLog.date.desc())
        .limit(1)
    )


def weight_on(session: Session, user_id: uuid.UUID, day: date) -> Decimal | None:
    """The weight on that day: the last one until then, or the first one for earlier days."""
    logs = select(WeightLog.weight_kg).where(WeightLog.user_id == user_id)
    until_then = session.scalar(
        logs.where(WeightLog.date <= day).order_by(WeightLog.date.desc()).limit(1)
    )
    if until_then is not None:
        return until_then
    return session.scalar(logs.order_by(WeightLog.date).limit(1))


def weights_between(
    session: Session, user_id: uuid.UUID, first: date, last: date
) -> dict[date, Decimal]:
    rows = session.execute(
        select(WeightLog.date, WeightLog.weight_kg)
        .where(WeightLog.user_id == user_id, WeightLog.date.between(first, last))
        .order_by(WeightLog.date)
    )
    return {day: weight_kg for day, weight_kg in rows}


def first_day_of_weight_window(day: date) -> date:
    return day - timedelta(days=WEIGHT_WINDOW_DAYS - 1)


def require_target_weight(session: Session, user_id: uuid.UUID, day: date) -> Decimal:
    """The weight for the targets that start on `day`: the 7-day average, or the last weight
    when none was logged in those days."""
    window = weights_between(session, user_id, first_day_of_weight_window(day), day)
    weight = average_weight(window, day) or weight_on(session, user_id, day)
    if weight is None:
        raise validation_error("weight_kg", WEIGHT_REQUIRED_MESSAGE)
    return weight


def record_weight(session: Session, user_id: uuid.UUID, day: date, weight_kg: Decimal) -> None:
    log = session.scalar(
        select(WeightLog).where(WeightLog.user_id == user_id, WeightLog.date == day)
    )
    if log is None:
        session.add(WeightLog(user_id=user_id, date=day, weight_kg=weight_kg))
    else:
        log.weight_kg = weight_kg


def save_profile(session: Session, user: User, data: ProfileUpdate, now: datetime) -> Profile:
    """Saves the profile and, when given, today's weight; then refreshes suggested targets.
    The first call completes the onboarding and must include the weight."""
    profile = session.get(Profile, user.id)
    today = local_today(now, profile.timezone if profile else DEFAULT_TIMEZONE)
    check_age(data.birth_date, today)
    if data.weight_kg is not None:
        record_weight(session, user.id, today, data.weight_kg)
        session.flush()
    target_weight = require_target_weight(session, user.id, today)

    if profile is None:
        profile = Profile(user_id=user.id, onboarding_completed_at=now)
        session.add(profile)
    for name in PROFILE_INPUTS:
        setattr(profile, name, getattr(data, name))
    session.flush()
    refresh_suggested_targets(session, profile, target_weight, today)
    return profile


def profile_response(profile: Profile, weight_kg: Decimal | None) -> ProfileResponse:
    return ProfileResponse(
        sex=profile.sex,
        birth_date=profile.birth_date,
        height_cm=float(profile.height_cm),
        activity_level=profile.activity_level,
        goal=profile.goal,
        goal_rate_kg_week=float(profile.goal_rate_kg_week),
        protein_g_per_kg=float(profile.protein_g_per_kg),
        fat_pct=float(profile.fat_pct),
        timezone=profile.timezone,
        weight_kg=float(weight_kg) if weight_kg is not None else None,
    )


def session_summary(session: Session, user: User, now: datetime) -> MeResponse:
    profile = session.get(Profile, user.id)
    today = local_today(now, profile.timezone if profile else DEFAULT_TIMEZONE)
    targets = current_targets(session, user.id, today)
    return MeResponse(
        user=UserResponse.model_validate(user),
        profile=profile_response(profile, current_weight(session, user.id)) if profile else None,
        current_targets=TargetsResponse.model_validate(targets) if targets else None,
        onboarding_completed=profile is not None and profile.onboarding_completed_at is not None,
    )
