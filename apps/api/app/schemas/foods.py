from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.models.food import DataOrigin, FoodState, ProteinGroup
from app.models.meal_entry import MAX_QUANTITY_G

LOMO_SALTADO_ID = "5f0c6a52-3c1e-4d43-9a57-0d6f2b7b8e11"
LOMO_SALTADO_SUMMARY = {
    "id": LOMO_SALTADO_ID,
    "name": "Lomo saltado con arroz y papas fritas",
    "category_id": "platos_fondo",
    "serving_label": "1 plato",
    "serving_g": 598.0,
    "high_protein": False,
    "protein_group": "mixta",
    "animal_protein_pct": 75,
    "per_100g": {
        "kcal": 174.3,
        "protein_g": 7.76,
        "carbs_g": 18.78,
        "fat_g": 7.56,
        "fiber_g": 1.31,
        "alcohol_g": 0.0,
    },
    "per_serving": {
        "kcal": 1042.31,
        "protein_g": 46.4,
        "carbs_g": 112.3,
        "fat_g": 45.21,
        "fiber_g": 7.83,
        "alcohol_g": 0.0,
    },
    "is_favorite": False,
    "extra_servings": [],
    "data_origin": "receta",
}
MAX_EXTRA_SERVINGS = 8
# Wide on purpose: the real limits are checked per 100 g, after reading the label.
MAX_LABEL_VALUE = 9999

FoodName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
ServingLabel = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Grams = Annotated[Decimal, Field(ge=Decimal("0.1"), le=MAX_QUANTITY_G, decimal_places=1)]
LabelGrams = Annotated[Decimal, Field(ge=0, le=MAX_LABEL_VALUE, decimal_places=2)]
LabelKcal = Annotated[Decimal, Field(ge=0, le=MAX_LABEL_VALUE, decimal_places=1)]


class NutrientValues(BaseModel):
    kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    alcohol_g: float


class FoodCategoryResponse(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"id": "platos_fondo", "name": "Platos de fondo", "sort_order": 0}]
        }
    )

    id: str
    name: str
    sort_order: int


class ExtraServing(BaseModel):
    id: UUID
    label: str
    grams: float


class FoodSummary(BaseModel):
    id: UUID
    name: str
    category_id: str
    serving_label: str = Field(description="Porción típica en lenguaje casero.")
    serving_g: float = Field(description="Gramos de la porción típica.")
    high_protein: bool
    protein_group: ProteinGroup | None = Field(
        description="Vacío si el alimento tiene menos de 1 g de proteína por 100 g."
    )
    animal_protein_pct: int = Field(
        description="Porcentaje de la proteína que es de origen animal."
    )
    per_100g: NutrientValues = Field(description="Nutrientes por 100 g, tal como se guardan.")
    per_serving: NutrientValues = Field(
        description="Nutrientes de la porción típica, con 2 decimales (medio hacia arriba)."
    )
    is_favorite: bool
    extra_servings: list[ExtraServing] = Field(
        description="Otras porciones además de la típica. Solo en alimentos propios."
    )
    data_origin: DataOrigin = Field(description='"usuario" si es un alimento propio.')


class FoodPage(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"items": [LOMO_SALTADO_SUMMARY], "total": 1, "limit": 20, "offset": 0}]
        }
    )

    items: list[FoodSummary]
    total: int = Field(description="Cantidad de alimentos que cumplen los filtros.")
    limit: int
    offset: int


class FoodComponent(BaseModel):
    position: int
    food_id: UUID
    name: str
    grams: float = Field(description="Gramos tal como se sirven.")


class FoodDetail(FoodSummary):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    **LOMO_SALTADO_SUMMARY,
                    "state": "preparado",
                    "notes": None,
                    "is_archived": False,
                    "components": [
                        {
                            "position": 1,
                            "food_id": "0b8d1f0e-6a43-4f7e-9d0b-2a51c3e4f6a7",
                            "name": "Bistec de res a la plancha",
                            "grams": 120.0,
                        }
                    ],
                }
            ]
        }
    )

    state: FoodState
    notes: str | None
    is_archived: bool = Field(description="Los archivados no salen en la búsqueda.")
    components: list[FoodComponent] = Field(description="Ingredientes si es receta; si no, vacío.")


class LastAmount(BaseModel):
    quantity_g: float
    servings: float | None = Field(description="Null si se registró en gramos.")
    serving_label: str
    serving_g: float


class RecentFood(FoodSummary):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    **LOMO_SALTADO_SUMMARY,
                    "last_amount": {
                        "quantity_g": 299.0,
                        "servings": 0.5,
                        "serving_label": "1 plato",
                        "serving_g": 598.0,
                    },
                }
            ]
        }
    )

    last_amount: LastAmount = Field(description="La cantidad de la última vez.")


class ExtraServingInput(BaseModel):
    label: ServingLabel
    grams: Grams


class FoodInput(BaseModel):
    """A food of your own, with the values of its label (spec 5)."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "Mi whey",
                    "category_id": "suplementos",
                    "serving_label": "1 scoop",
                    "serving_g": 33,
                    "nutrients_per": "serving",
                    "kcal": 120,
                    "protein_g": 24,
                    "carbs_g": 3,
                    "fat_g": 1.5,
                    "fiber_g": 0,
                    "alcohol_g": 0,
                    "animal_protein_pct": 100,
                    "extra_servings": [{"label": "1 cucharada", "grams": 10}],
                    "confirm_kcal_mismatch": False,
                }
            ]
        }
    )

    name: FoodName
    category_id: str
    serving_label: ServingLabel = Field(description='Por ejemplo, "1 scoop" o "1 unidad".')
    serving_g: Grams
    nutrients_per: Literal["serving", "100g"] = Field(
        description="Si los valores de la etiqueta son por porción o por 100 g."
    )
    kcal: LabelKcal
    protein_g: LabelGrams
    carbs_g: LabelGrams = Field(description="Carbohidratos totales, con la fibra incluida.")
    fat_g: LabelGrams
    fiber_g: LabelGrams = Decimal(0)
    alcohol_g: LabelGrams = Decimal(0)
    animal_protein_pct: int = Field(ge=0, le=100)
    extra_servings: list[ExtraServingInput] = Field(
        default_factory=list, max_length=MAX_EXTRA_SERVINGS
    )
    confirm_kcal_mismatch: bool = Field(
        default=False,
        description="Guarda aunque las kcal no cuadren con los macros (la etiqueta lo dice así).",
    )
