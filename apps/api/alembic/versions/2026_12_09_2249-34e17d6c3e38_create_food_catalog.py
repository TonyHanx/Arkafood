"""create food catalog

Revision ID: 34e17d6c3e38
Revises:
Create Date: 2026-12-09 22:49:03.122366

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "34e17d6c3e38"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.create_table(
        "food_categories",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_food_categories")),
    )
    op.create_table(
        "foods",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("slug", sa.Text(), nullable=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("category_id", sa.Text(), nullable=False),
        sa.Column("state", sa.Text(), nullable=False),
        sa.Column("kcal", sa.Numeric(precision=6, scale=1), nullable=False),
        sa.Column("protein_g", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("carbs_g", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("fat_g", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("fiber_g", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("alcohol_g", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("serving_label", sa.Text(), nullable=False),
        sa.Column("serving_g", sa.Numeric(precision=7, scale=1), nullable=False),
        sa.Column("animal_protein_pct", sa.SmallInteger(), nullable=False),
        sa.Column("protein_group", sa.Text(), nullable=True),
        sa.Column("high_protein", sa.Boolean(), nullable=False),
        sa.Column(
            "aliases", postgresql.ARRAY(sa.Text()), server_default=sa.text("'{}'"), nullable=False
        ),
        sa.Column("data_origin", sa.Text(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("search_text", sa.Text(), nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "data_origin IN ('referencia', 'estimado', 'receta', 'usuario')",
            name=op.f("ck_foods_data_origin"),
        ),
        sa.CheckConstraint(
            "protein_group IS NULL OR protein_group IN ('animal', 'vegetal', 'mixta')",
            name=op.f("ck_foods_protein_group"),
        ),
        sa.CheckConstraint(
            "state IN ('crudo', 'cocido', 'frito', 'preparado', 'fresco', 'procesado', 'bebida')",
            name=op.f("ck_foods_state"),
        ),
        sa.CheckConstraint(
            "animal_protein_pct BETWEEN 0 AND 100", name=op.f("ck_foods_animal_protein_pct_range")
        ),
        sa.CheckConstraint("kcal BETWEEN 0 AND 900", name=op.f("ck_foods_kcal_range")),
        sa.CheckConstraint(
            "protein_g >= 0 AND carbs_g >= 0 AND fat_g >= 0 AND fiber_g >= 0 AND alcohol_g >= 0",
            name=op.f("ck_foods_macros_not_negative"),
        ),
        sa.CheckConstraint("serving_g > 0", name=op.f("ck_foods_serving_g_positive")),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["food_categories.id"],
            name=op.f("fk_foods_category_id_food_categories"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_foods")),
        sa.UniqueConstraint("slug", name=op.f("uq_foods_slug")),
    )
    op.create_index(op.f("ix_foods_category_id"), "foods", ["category_id"], unique=False)
    op.create_index(
        "ix_foods_search_text_trgm",
        "foods",
        ["search_text"],
        unique=False,
        postgresql_using="gin",
        postgresql_ops={"search_text": "gin_trgm_ops"},
    )
    op.create_table(
        "recipe_components",
        sa.Column("recipe_id", sa.Uuid(), nullable=False),
        sa.Column("position", sa.SmallInteger(), nullable=False),
        sa.Column("component_id", sa.Uuid(), nullable=False),
        sa.Column("grams", sa.Numeric(precision=7, scale=1), nullable=False),
        sa.CheckConstraint("grams > 0", name=op.f("ck_recipe_components_grams_positive")),
        sa.ForeignKeyConstraint(
            ["component_id"], ["foods.id"], name=op.f("fk_recipe_components_component_id_foods")
        ),
        sa.ForeignKeyConstraint(
            ["recipe_id"],
            ["foods.id"],
            name=op.f("fk_recipe_components_recipe_id_foods"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("recipe_id", "position", name=op.f("pk_recipe_components")),
    )
    op.create_index(
        op.f("ix_recipe_components_component_id"),
        "recipe_components",
        ["component_id"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_recipe_components_component_id"), table_name="recipe_components")
    op.drop_table("recipe_components")
    op.drop_index(
        "ix_foods_search_text_trgm",
        table_name="foods",
        postgresql_using="gin",
        postgresql_ops={"search_text": "gin_trgm_ops"},
    )
    op.drop_index(op.f("ix_foods_category_id"), table_name="foods")
    op.drop_table("foods")
    op.drop_table("food_categories")
    op.execute("DROP EXTENSION IF EXISTS pg_trgm")
