from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import NutritionTarget, User
from app.services.targets import current_targets
from tests.conftest import Clock
from tests.test_profile_api import CASE_A, CASE_A_TARGETS, save_profile

TARGETS_URL = "/api/v1/targets"
CASE_B = {
    "sex": "female",
    "birth_date": "1996-01-15",
    "height_cm": 158,
    "weight_kg": 52,
    "activity_level": "sedentary",
    "goal": "lose",
    "goal_rate_kg_week": 0.5,
    "protein_g_per_kg": 2.0,
    "fat_pct": 25,
}
CUSTOM = {"kcal": 3000, "protein_g": 150, "carbs_g": 400, "fat_g": 85}


def preview(client: TestClient, body: dict[str, Any]) -> Any:
    return client.post(f"{TARGETS_URL}/preview", json=body)


def test_preview_of_case_a(user_client: TestClient) -> None:
    response = preview(user_client, CASE_A | {"weight_kg": 75})

    assert response.status_code == 200
    assert response.json() == {"bmr": 1743.75, "tdee": 3007.97, "adjustment": 275.0} | (
        CASE_A_TARGETS | {"floor_applied": False, "warning": None}
    )


def test_preview_of_case_b_applies_the_floor(user_client: TestClient) -> None:
    targets = preview(user_client, CASE_B).json()

    assert (targets["adjustment"], targets["kcal"], targets["floor_applied"]) == (
        -358.95,
        1200,
        True,
    )
    assert (targets["protein_g"], targets["fat_g"], targets["carbs_g"]) == (104, 33, 122)


def test_preview_saves_nothing(user_client: TestClient) -> None:
    preview(user_client, CASE_A | {"weight_kg": 75})

    assert user_client.get(f"{TARGETS_URL}/current").status_code == 404


def test_preview_checks_the_age(user_client: TestClient) -> None:
    response = preview(user_client, CASE_B | {"birth_date": "1925-01-01"})

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {"birth_date": "Debes tener entre 14 y 100 años."}


def test_no_current_targets_before_onboarding(user_client: TestClient) -> None:
    response = user_client.get(f"{TARGETS_URL}/current")

    assert response.status_code == 404
    assert response.json()["error"]["message"].startswith("Todavía no tienes metas.")


def test_custom_targets_need_a_profile(user_client: TestClient) -> None:
    assert user_client.put(f"{TARGETS_URL}/current", json=CUSTOM).status_code == 404


def test_custom_targets_derive_their_fiber(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)

    response = user_client.put(f"{TARGETS_URL}/current", json=CUSTOM)

    assert response.status_code == 200
    assert response.json() == {"effective_from": "2026-09-24"} | CUSTOM | {
        "fiber_g": 42,
        "is_custom": True,
        "floor_applied": False,
    }
    assert user_client.get(f"{TARGETS_URL}/current").json()["kcal"] == 3000


@pytest.mark.parametrize(
    ("overrides", "field", "message"),
    [
        ({"kcal": 999}, "kcal", "Debe ser mayor o igual que 1000."),
        ({"kcal": 6001}, "kcal", "Debe ser menor o igual que 6000."),
        ({"protein_g": -1}, "protein_g", "Debe ser mayor o igual que 0."),
        ({"fat_g": 1001}, "fat_g", "Debe ser menor o igual que 1000."),
        ({"carbs_g": 400.5}, "carbs_g", "Debe ser un número entero."),
    ],
)
def test_custom_targets_have_limits(
    user_client: TestClient, overrides: dict[str, Any], field: str, message: str
) -> None:
    save_profile(user_client, weight_kg=75)

    response = user_client.put(f"{TARGETS_URL}/current", json=CUSTOM | overrides)

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {field: message}


def test_reset_goes_back_to_suggested_targets(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    user_client.put(f"{TARGETS_URL}/current", json=CUSTOM)

    response = user_client.post(f"{TARGETS_URL}/reset")

    assert response.status_code == 200
    assert response.json() == {"effective_from": "2026-09-24"} | CASE_A_TARGETS | {
        "is_custom": False,
        "floor_applied": False,
    }


def test_reset_needs_a_profile(user_client: TestClient) -> None:
    assert user_client.post(f"{TARGETS_URL}/reset").status_code == 404


def test_each_day_uses_the_targets_in_effect(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=2)
    user_client.put(f"{TARGETS_URL}/current", json=CUSTOM)

    def kcal_on(day: date) -> int:
        row = current_targets(db_session, user.id, day)
        assert isinstance(row, NutritionTarget)
        return row.kcal

    assert kcal_on(date(2026, 9, 20)) == 3280
    assert kcal_on(date(2026, 9, 25)) == 3280
    assert kcal_on(date(2026, 9, 26)) == 3000
    assert kcal_on(date(2026, 10, 1)) == 3000
