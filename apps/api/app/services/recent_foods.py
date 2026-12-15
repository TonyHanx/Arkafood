from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session, aliased, selectinload

from app.models import Food, MealEntry
from app.schemas.foods import LastAmount, RecentFood
from app.services.foods import favorite_ids, summary_fields

RECENT_DAYS = 90


def list_recent_foods(session: Session, user_id: UUID, today: date, limit: int) -> list[RecentFood]:
    """The foods of the diary from the last 90 days, the latest logged first, each with
    the amount of its last entry. Archived foods stay out: they cannot be logged again."""
    last_entries = (
        select(MealEntry)
        .where(
            MealEntry.user_id == user_id,
            MealEntry.deleted_at.is_(None),
            MealEntry.date > today - timedelta(days=RECENT_DAYS),
        )
        .order_by(MealEntry.food_id, MealEntry.created_at.desc())
        .ext(distinct_on(MealEntry.food_id))
        .subquery()
    )
    last_entry = aliased(MealEntry, last_entries)
    rows = session.execute(
        select(Food, last_entry)
        .join(last_entry, last_entry.food_id == Food.id)
        .options(selectinload(Food.extra_servings))
        .where(Food.is_archived.is_(False))
        .order_by(last_entry.created_at.desc())
        .limit(limit)
    ).all()
    favorites = favorite_ids(session, user_id, [food for food, _ in rows])
    return [
        RecentFood(**summary_fields(food, food.id in favorites), last_amount=_amount(entry))
        for food, entry in rows
    ]


def _amount(entry: MealEntry) -> LastAmount:
    return LastAmount(
        quantity_g=float(entry.quantity_g),
        servings=float(entry.servings) if entry.servings is not None else None,
        serving_label=entry.serving_label,
        serving_g=float(entry.serving_g),
    )
