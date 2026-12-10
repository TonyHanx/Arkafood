"""Shape of data/alimentos_peru.json. Field aliases are the Spanish keys of the file."""

from collections import Counter
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, model_validator

from app.models.food import FoodState, ProteinGroup

Slug = Annotated[str, Field(pattern=r"^[a-z0-9]+(_[a-z0-9]+)*$")]
# Decimal places match the database columns, so a reseed never sees a rounded value as a change.
Grams = Annotated[Decimal, Field(ge=0, decimal_places=2)]


class DatasetMeta(BaseModel):
    version: str


class DatasetCategory(BaseModel):
    id: Slug
    name: str = Field(alias="nombre", min_length=1)
    sort_order: int = Field(alias="orden")


class DatasetFood(BaseModel):
    slug: Slug = Field(alias="id")
    name: str = Field(alias="nombre", min_length=1)
    category_id: str = Field(alias="categoria")
    state: FoodState = Field(alias="estado")
    kcal: Decimal = Field(ge=0, le=900, decimal_places=1)
    protein_g: Grams = Field(alias="proteina_g")
    carbs_g: Grams = Field(alias="carbohidratos_g")
    fat_g: Grams = Field(alias="grasa_g")
    fiber_g: Grams = Field(alias="fibra_g")
    alcohol_g: Grams
    serving_label: str = Field(alias="porcion_desc", min_length=1)
    serving_g: Decimal = Field(alias="porcion_g", gt=0, decimal_places=1)
    animal_protein_pct: int = Field(alias="proteina_animal_pct", ge=0, le=100)
    protein_group: ProteinGroup | None = Field(alias="grupo_proteina")
    high_protein: bool = Field(alias="alto_en_proteina")
    aliases: list[str] = Field(alias="alias")
    data_origin: Literal["referencia", "estimado", "receta"] = Field(alias="origen_dato")
    notes: str | None = Field(alias="notas", default=None)


class DatasetComponent(BaseModel):
    food_slug: str = Field(alias="alimento_id")
    grams: Decimal = Field(alias="gramos", gt=0, decimal_places=1)


class DatasetRecipe(BaseModel):
    slug: str = Field(alias="id")
    components: list[DatasetComponent] = Field(alias="componentes", min_length=1)


class FoodDataset(BaseModel):
    meta: DatasetMeta
    categories: list[DatasetCategory] = Field(alias="categorias")
    foods: list[DatasetFood] = Field(alias="alimentos")
    recipes: list[DatasetRecipe] = Field(alias="recetas")

    @model_validator(mode="after")
    def check_references(self) -> Self:
        problems = [
            *_duplicates("categorías", [category.id for category in self.categories]),
            *_duplicates("alimentos", [food.slug for food in self.foods]),
            *_duplicates("recetas", [recipe.slug for recipe in self.recipes]),
        ]
        category_ids = {category.id for category in self.categories}
        food_slugs = {food.slug for food in self.foods}
        problems += [
            f"El alimento {food.slug} usa una categoría que no existe: {food.category_id}."
            for food in self.foods
            if food.category_id not in category_ids
        ]
        problems += [
            f"La receta {recipe.slug} no está en la lista de alimentos."
            for recipe in self.recipes
            if recipe.slug not in food_slugs
        ]
        problems += [
            f"La receta {recipe.slug} usa un componente que no existe: {component.food_slug}."
            for recipe in self.recipes
            for component in recipe.components
            if component.food_slug not in food_slugs
        ]
        if problems:
            raise ValueError(" ".join(problems))
        return self


def _duplicates(label: str, ids: list[str]) -> list[str]:
    repeated = sorted(item for item, count in Counter(ids).items() if count > 1)
    return [f"Hay ids repetidos en {label}: {', '.join(repeated)}."] if repeated else []
