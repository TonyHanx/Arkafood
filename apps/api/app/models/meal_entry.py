import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal, get_args

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.constraints import one_of

Meal = Literal["breakfast", "mid_morning", "lunch", "afternoon_snack", "dinner"]
# In the order of the day (spec 4.6).
MEALS: tuple[Meal, ...] = get_args(Meal)
MAX_QUANTITY_G = 5000


class MealEntry(Base):
    """Something a user ate. Name, serving and nutrients are a snapshot of the food."""

    __tablename__ = "meal_entries"
    __table_args__ = (
        CheckConstraint(one_of("meal", MEALS), name="meal"),
        CheckConstraint(f"quantity_g > 0 AND quantity_g <= {MAX_QUANTITY_G}", name="quantity_g"),
        CheckConstraint("servings > 0", name="servings_positive"),
        CheckConstraint("serving_g > 0", name="serving_g_positive"),
        # Partial: every diary query leaves the deleted entries out.
        Index(
            "ix_meal_entries_user_id_date",
            "user_id",
            "date",
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()")
    )
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    date: Mapped[date] = mapped_column(Date)
    meal: Mapped[Meal] = mapped_column(Text)
    # NO ACTION is checked at the end of the statement, so deleting an account can cascade
    # to its foods and its entries in any order.
    food_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("foods.id"))
    food_name: Mapped[str] = mapped_column(Text)
    quantity_g: Mapped[Decimal] = mapped_column(Numeric(7, 1))
    # NULL when the entry was logged in grams.
    servings: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    serving_label: Mapped[str] = mapped_column(Text)
    serving_g: Mapped[Decimal] = mapped_column(Numeric(7, 1))
    kcal: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    protein_g: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    carbs_g: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    fat_g: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    fiber_g: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    alcohol_g: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    animal_protein_g: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # clock_timestamp() and not now(): entries created in one transaction keep their order.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.clock_timestamp()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
