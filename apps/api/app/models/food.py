import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal, get_args

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models.constraints import one_of

FoodState = Literal["crudo", "cocido", "frito", "preparado", "fresco", "procesado", "bebida"]
DataOrigin = Literal["referencia", "estimado", "receta", "usuario"]
ProteinGroup = Literal["animal", "vegetal", "mixta"]

FOOD_STATES: tuple[str, ...] = get_args(FoodState)
DATA_ORIGINS: tuple[str, ...] = get_args(DataOrigin)
PROTEIN_GROUPS: tuple[str, ...] = get_args(ProteinGroup)


class FoodCategory(Base):
    __tablename__ = "food_categories"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer)


class Food(Base):
    """A food or recipe. Nutrients are per 100 g of edible portion."""

    __tablename__ = "foods"
    __table_args__ = (
        CheckConstraint(one_of("state", FOOD_STATES), name="state"),
        CheckConstraint(one_of("data_origin", DATA_ORIGINS), name="data_origin"),
        CheckConstraint(
            f"protein_group IS NULL OR {one_of('protein_group', PROTEIN_GROUPS)}",
            name="protein_group",
        ),
        CheckConstraint("kcal BETWEEN 0 AND 900", name="kcal_range"),
        CheckConstraint(
            "protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0 AND fiber_g >= 0 AND alcohol_g >= 0",
            name="macros_not_negative",
        ),
        CheckConstraint("animal_protein_pct BETWEEN 0 AND 100", name="animal_protein_pct_range"),
        CheckConstraint("serving_g > 0", name="serving_g_positive"),
        Index(
            "ix_foods_search_text_trgm",
            "search_text",
            postgresql_using="gin",
            postgresql_ops={"search_text": "gin_trgm_ops"},
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()")
    )
    slug: Mapped[str | None] = mapped_column(Text, unique=True)
    # NULL for the shared catalog; set for foods a user creates (phase 5).
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(Text)
    category_id: Mapped[str] = mapped_column(ForeignKey("food_categories.id"), index=True)
    state: Mapped[str] = mapped_column(Text)
    kcal: Mapped[Decimal] = mapped_column(Numeric(6, 1))
    protein_g: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    carbs_g: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    fat_g: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    fiber_g: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    alcohol_g: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    serving_label: Mapped[str] = mapped_column(Text)
    serving_g: Mapped[Decimal] = mapped_column(Numeric(7, 1))
    animal_protein_pct: Mapped[int] = mapped_column(SmallInteger)
    protein_group: Mapped[str | None] = mapped_column(Text)
    high_protein: Mapped[bool] = mapped_column(Boolean)
    aliases: Mapped[list[str]] = mapped_column(
        ARRAY(Text), default=list, server_default=text("'{}'")
    )
    data_origin: Mapped[str] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    search_text: Mapped[str] = mapped_column(Text)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    category: Mapped[FoodCategory] = relationship()
    components: Mapped[list["RecipeComponent"]] = relationship(
        foreign_keys="RecipeComponent.recipe_id",
        back_populates="recipe",
        order_by="RecipeComponent.position",
        cascade="all, delete-orphan",
    )
    extra_servings: Mapped[list["FoodServing"]] = relationship(
        order_by="FoodServing.position", cascade="all, delete-orphan"
    )


class RecipeComponent(Base):
    """An ingredient of a recipe, in grams as served. It can be another recipe."""

    __tablename__ = "recipe_components"
    __table_args__ = (CheckConstraint("grams > 0", name="grams_positive"),)

    recipe_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True
    )
    position: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    component_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("foods.id"), index=True)
    grams: Mapped[Decimal] = mapped_column(Numeric(7, 1))

    recipe: Mapped[Food] = relationship(foreign_keys=[recipe_id], back_populates="components")
    component: Mapped[Food] = relationship(foreign_keys=[component_id])


class FoodServing(Base):
    """Another way to measure a food besides its typical serving: "1 cucharada", "1 taza"."""

    __tablename__ = "food_servings"
    __table_args__ = (
        CheckConstraint("grams > 0", name="grams_positive"),
        UniqueConstraint("food_id", "position"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4, server_default=text("gen_random_uuid()")
    )
    food_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("foods.id", ondelete="CASCADE"))
    label: Mapped[str] = mapped_column(Text)
    grams: Mapped[Decimal] = mapped_column(Numeric(7, 1))
    position: Mapped[int] = mapped_column(SmallInteger)


class FoodFavorite(Base):
    __tablename__ = "food_favorites"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    food_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("foods.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
