import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import get_args

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models.constraints import one_of
from app.services.nutrition import GOAL_RATES_KG_WEEK, ActivityLevel, Goal, Sex

DEFAULT_TIMEZONE = "America/Lima"


def _valid_goal_rates() -> str:
    pairs = (
        f"(goal = '{goal}' AND {one_of('goal_rate_kg_week', rates)})"
        for goal, rates in GOAL_RATES_KG_WEEK.items()
    )
    return " OR ".join(pairs)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("email = lower(email)", name="email_lowercase"),)

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()")
    )
    email: Mapped[str] = mapped_column(Text, unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    display_name: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    profile: Mapped["Profile | None"] = relationship(back_populates="user")


class Profile(Base):
    """What the targets are computed from. It exists once onboarding is complete."""

    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint(one_of("sex", get_args(Sex)), name="sex"),
        CheckConstraint("height_cm BETWEEN 100 AND 250", name="height_range"),
        CheckConstraint(one_of("activity_level", get_args(ActivityLevel)), name="activity_level"),
        CheckConstraint(one_of("goal", get_args(Goal)), name="goal"),
        CheckConstraint(_valid_goal_rates(), name="goal_rate"),
        CheckConstraint("protein_g_per_kg BETWEEN 1.2 AND 2.4", name="protein_range"),
        CheckConstraint("fat_pct BETWEEN 20 AND 35", name="fat_pct_range"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    sex: Mapped[str] = mapped_column(Text)
    birth_date: Mapped[date] = mapped_column(Date)
    height_cm: Mapped[Decimal] = mapped_column(Numeric(5, 1))
    activity_level: Mapped[str] = mapped_column(Text)
    goal: Mapped[str] = mapped_column(Text)
    goal_rate_kg_week: Mapped[Decimal] = mapped_column(Numeric(3, 2))
    protein_g_per_kg: Mapped[Decimal] = mapped_column(Numeric(3, 1))
    fat_pct: Mapped[Decimal] = mapped_column(Numeric(4, 1))
    timezone: Mapped[str] = mapped_column(
        Text, default=DEFAULT_TIMEZONE, server_default=DEFAULT_TIMEZONE
    )
    onboarding_completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped[User] = relationship(back_populates="profile")
