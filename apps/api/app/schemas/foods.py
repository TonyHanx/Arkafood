from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.food import DataOrigin, FoodState, ProteinGroup

LOMO_SALTADO_ID = "5f0c6a52-3c1e-4d43-9a57-0d6f2b7b8e11"
LOMO_SALTADO_SUMMARY = {
    "id": LOMO_SALTADO_ID,
    "name": "Lomo saltado con arroz y papas fritas",
    "category_id": "platos_fondo",
    "serving_label": "1 plato",
    "serving_g": 598.0,
    "high_protein": False,
    "protein_group": "mixta",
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
}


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
    per_100g: NutrientValues = Field(description="Nutrientes por 100 g, tal como se guardan.")
    per_serving: NutrientValues = Field(
        description="Nutrientes de la porción típica, con 2 decimales (medio hacia arriba)."
    )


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
                    "animal_protein_pct": 75,
                    "data_origin": "receta",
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
    animal_protein_pct: int = Field(
        description="Porcentaje de la proteína que es de origen animal."
    )
    data_origin: DataOrigin
    notes: str | None
    is_archived: bool = Field(description="Los archivados no salen en la búsqueda.")
    components: list[FoodComponent] = Field(description="Ingredientes si es receta; si no, vacío.")
