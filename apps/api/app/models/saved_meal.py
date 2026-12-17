import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Numeric,
    SmallInteger,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models.food import Food
from app.models.meal_entry import MAX_QUANTITY_G


class SavedMeal(Base):
    """A group of foods to log again in one go, like "Desayuno de gym"."""

    __tablename__ = "saved_meals"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()")
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(Text)
    # Soft delete, like diary entries, so "Deshacer" gives back the same meal.
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    items: Mapped[list["SavedMealItem"]] = relationship(
        order_by="SavedMealItem.position", cascade="all, delete-orphan"
    )


class SavedMealItem(Base):
    """A food of a saved meal, with the amount as it was written: "2 × 1 unidad", not "60 g"."""

    __tablename__ = "saved_meal_items"
    __table_args__ = (
        CheckConstraint(f"quantity_g > 0 AND quantity_g <= {MAX_QUANTITY_G}", name="quantity_g"),
        CheckConstraint("servings > 0", name="servings_positive"),
        CheckConstraint("serving_g > 0", name="serving_g_positive"),
    )

    saved_meal_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("saved_meals.id", ondelete="CASCADE"), primary_key=True
    )
    position: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    # NO ACTION, like meal_entries: deleting an account removes its foods and meals together.
    food_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("foods.id"))
    quantity_g: Mapped[Decimal] = mapped_column(Numeric(7, 1))
    # NULL when the food was logged in grams.
    servings: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    serving_label: Mapped[str] = mapped_column(Text)
    serving_g: Mapped[Decimal] = mapped_column(Numeric(7, 1))

    food: Mapped[Food] = relationship()
