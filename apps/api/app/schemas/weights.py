from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.profile import WeightKg

NEW_TARGET_DESCRIPTION = "La nueva meta de kcal, solo si cambió."


class WeightUpdate(BaseModel):
    weight_kg: WeightKg

    model_config = ConfigDict(json_schema_extra={"examples": [{"weight_kg": 75.4}]})


class WeightPoint(BaseModel):
    date: date
    weight_kg: float
    average_kg: float = Field(description="Promedio de los 7 días que terminan en esa fecha.")

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"date": "2026-09-24", "weight_kg": 75.4, "average_kg": 75.12}]
        }
    )


class WeightSaved(BaseModel):
    date: date
    weight_kg: float
    new_target_kcal: int | None = Field(description=NEW_TARGET_DESCRIPTION)

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"date": "2026-09-24", "weight_kg": 76.2, "new_target_kcal": 3290}]
        }
    )


class WeightDeleted(BaseModel):
    new_target_kcal: int | None = Field(description=NEW_TARGET_DESCRIPTION)

    model_config = ConfigDict(json_schema_extra={"examples": [{"new_target_kcal": None}]})
