from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import NutritionTarget, User, WeightLog
from tests.conftest import Clock

PROFILE_URL = "/api/v1/profile"
ME_URL = "/api/v1/auth/me"
CASE_A = {
    "sex": "male",
    "birth_date": "2005-03-10",
    "height_cm": 175,
    "activity_level": "high",
    "goal": "gain",
    "goal_rate_kg_week": 0.25,
    "protein_g_per_kg": 1.8,
    "fat_pct": 25,
}
CASE_A_TARGETS = {"kcal": 3280, "protein_g": 135, "carbs_g": 480, "fat_g": 91, "fiber_g": 46}


def save_profile(client: TestClient, **overrides: Any) -> Any:
    return client.put(PROFILE_URL, json=CASE_A | overrides)


def target_rows(session: Session, user: User) -> list[NutritionTarget]:
    return list(
        session.scalars(
            select(NutritionTarget)
            .where(NutritionTarget.user_id == user.id)
            .order_by(NutritionTarget.effective_from)
        )
    )


def target_values(row: NutritionTarget) -> dict[str, int]:
    return {name: getattr(row, name) for name in CASE_A_TARGETS}


def test_no_profile_before_onboarding(user_client: TestClient) -> None:
    response = user_client.get(PROFILE_URL)

    assert response.status_code == 404
    assert response.json()["error"]["message"] == "Todavía no completas tu perfil."


def test_onboarding_needs_todays_weight(user_client: TestClient) -> None:
    response = save_profile(user_client)

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {"weight_kg": "Ingresa tu peso de hoy."}


def test_onboarding_saves_profile_weight_and_case_a_targets(
    user_client: TestClient, user: User, db_session: Session
) -> None:
    response = save_profile(user_client, weight_kg=75)

    assert response.status_code == 200
    assert response.json() == CASE_A | {
        "height_cm": 175.0,
        "fat_pct": 25.0,
        "timezone": "America/Lima",
        "weight_kg": 75.0,
    }
    me = user_client.get(ME_URL).json()
    assert me["onboarding_completed"] is True
    assert me["current_targets"] == {"effective_from": "2026-09-24"} | CASE_A_TARGETS | {
        "is_custom": False,
        "floor_applied": False,
    }
    weights = db_session.scalars(select(WeightLog).where(WeightLog.user_id == user.id)).all()
    assert [(log.date, float(log.weight_kg)) for log in weights] == [(date(2026, 9, 24), 75.0)]


@pytest.mark.parametrize(
    ("overrides", "field", "message"),
    [
        ({"birth_date": "2013-09-25"}, "birth_date", "Debes tener entre 14 y 100 años."),
        ({"goal": "maintain"}, "goal_rate_kg_week", "Elige un ritmo válido para tu objetivo."),
        ({"height_cm": 175.25}, "height_cm", "Debe tener como máximo 1 decimal."),
        ({"protein_g_per_kg": 2.5}, "protein_g_per_kg", "Debe ser menor o igual que 2.4."),
        ({"weight_kg": 20}, "weight_kg", "Debe ser mayor o igual que 25."),
    ],
)
def test_profile_explains_invalid_fields(
    user_client: TestClient, overrides: dict[str, Any], field: str, message: str
) -> None:
    response = save_profile(user_client, **({"weight_kg": 75} | overrides))

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {field: message}


def test_a_change_on_the_same_day_updates_todays_targets(
    user_client: TestClient, user: User, db_session: Session
) -> None:
    save_profile(user_client, weight_kg=75)

    save_profile(user_client, protein_g_per_kg=2.0)

    rows = target_rows(db_session, user)
    assert len(rows) == 1
    assert rows[0].protein_g == 150


def test_a_change_on_another_day_starts_a_new_row(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=1)

    save_profile(user_client, activity_level="moderate")

    rows = target_rows(db_session, user)
    assert [row.effective_from for row in rows] == [date(2026, 9, 24), date(2026, 9, 25)]
    assert target_values(rows[0]) == CASE_A_TARGETS
    assert rows[1].kcal < rows[0].kcal


def test_a_change_that_keeps_the_targets_adds_no_row(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=1)

    save_profile(user_client, weight_kg=75)

    assert len(target_rows(db_session, user)) == 1


def test_a_new_weight_recalculates_suggested_targets_with_the_average(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=1)

    response = save_profile(user_client, weight_kg=80)

    assert response.json()["weight_kg"] == 80.0
    rows = target_rows(db_session, user)
    assert rows[-1].protein_g == 140  # 1.8 g for each of the 77.5 kg on average
    weights = db_session.scalars(select(WeightLog.date).where(WeightLog.user_id == user.id))
    assert sorted(weights) == [date(2026, 9, 24), date(2026, 9, 25)]


def test_custom_targets_survive_profile_changes(
    user_client: TestClient, user: User, db_session: Session
) -> None:
    save_profile(user_client, weight_kg=75)
    user_client.put(
        "/api/v1/targets/current",
        json={"kcal": 3000, "protein_g": 150, "carbs_g": 400, "fat_g": 85},
    )

    save_profile(user_client, goal="maintain", goal_rate_kg_week=0, weight_kg=78)

    current = user_client.get(ME_URL).json()["current_targets"]
    assert (current["kcal"], current["is_custom"]) == (3000, True)


def test_read_profile_after_onboarding(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)

    response = user_client.get(PROFILE_URL)

    assert response.status_code == 200
    assert response.json()["weight_kg"] == 75.0
