from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.profile import CASE_A_PROFILE, ProfileInputs, WeightKg

CASE_A_TARGETS = {"kcal": 3280, "protein_g": 135, "carbs_g": 480, "fat_g": 91, "fiber_g": 46}


class TargetsPreviewRequest(ProfileInputs):
    weight_kg: WeightKg

    model_config = ConfigDict(json_schema_extra={"examples": [CASE_A_PROFILE | {"weight_kg": 75}]})


class TargetsPreview(BaseModel):
    bmr: float = Field(description="Tasa metabólica basal (Mifflin-St Jeor).")
    tdee: float = Field(description="Gasto energético total.")
    adjustment: float = Field(description="Ajuste diario por el objetivo, ya con su tope.")
    kcal: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fiber_g: int
    floor_applied: bool
    warning: Literal["targets_inconsistent"] | None

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"bmr": 1743.75, "tdee": 3007.97, "adjustment": 275.0}
                | CASE_A_TARGETS
                | {"floor_applied": False, "warning": None}
            ]
        }
    )


class TargetsResponse(BaseModel):
    effective_from: date
    kcal: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fiber_g: int
    is_custom: bool
    floor_applied: bool

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {"effective_from": "2026-09-24"}
                | CASE_A_TARGETS
                | {"is_custom": False, "floor_applied": False}
            ]
        },
    )


class CustomTargetsRequest(BaseModel):
    kcal: int = Field(ge=1000, le=6000)
    protein_g: int = Field(ge=0, le=1000)
    carbs_g: int = Field(ge=0, le=1000)
    fat_g: int = Field(ge=0, le=1000)

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"kcal": 3000, "protein_g": 150, "carbs_g": 400, "fat_g": 85}]
        }
    )
