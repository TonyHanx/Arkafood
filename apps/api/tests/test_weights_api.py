from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import User, WeightLog
from tests.conftest import Clock
from tests.test_profile_api import (
    CASE_A,
    CASE_A_TARGETS,
    PROFILE_URL,
    save_profile,
    target_rows,
    target_values,
)

WEIGHTS_URL = "/api/v1/weights"
TARGETS_URL = "/api/v1/targets/current"
TODAY = date(2026, 9, 24)
ONLY_WEIGHT = "Es tu único peso registrado. Puedes corregirlo, pero no eliminarlo."


def days_ago(days: int) -> date:
    return TODAY - timedelta(days=days)


def put_weight(client: TestClient, day: date, weight_kg: float) -> Any:
    return client.put(f"{WEIGHTS_URL}/{day}", json={"weight_kg": weight_kg})


def log_weight(client: TestClient, day: date, weight_kg: float) -> int | None:
    """Saves a weight and gives the new kcal target, if it changed."""
    response = put_weight(client, day, weight_kg)
    assert response.status_code == 200, response.text
    return response.json()["new_target_kcal"]


def current(client: TestClient) -> dict[str, int]:
    targets = client.get(TARGETS_URL).json()
    return {name: targets[name] for name in CASE_A_TARGETS}


def error_of(response: Any) -> tuple[int, str]:
    return response.status_code, response.json()["error"]["message"]


def details_of(response: Any) -> dict[str, str]:
    assert response.status_code == 422, response.text
    return response.json()["error"]["details"]


def test_weights_come_with_their_7_day_average(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    log_weight(user_client, days_ago(1), 76)
    log_weight(user_client, days_ago(6), 74.2)
    log_weight(user_client, days_ago(7), 70)

    assert user_client.get(WEIGHTS_URL).json() == [
        {"date": "2026-09-17", "weight_kg": 70, "average_kg": 70},
        {"date": "2026-09-18", "weight_kg": 74.2, "average_kg": 72.1},
        {"date": "2026-09-23", "weight_kg": 76, "average_kg": 73.4},
        {"date": "2026-09-24", "weight_kg": 75, "average_kg": 75.07},
    ]


def test_a_range_still_averages_the_days_before_it(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    log_weight(user_client, days_ago(3), 77)
    log_weight(user_client, days_ago(5), 79)

    response = user_client.get(
        WEIGHTS_URL, params={"from": str(days_ago(3)), "to": str(days_ago(1))}
    )

    assert response.json() == [{"date": "2026-09-21", "weight_kg": 77, "average_kg": 78}]


def test_without_dates_the_list_covers_90_days(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    log_weight(user_client, days_ago(89), 78)
    log_weight(user_client, days_ago(90), 79)

    assert [point["weight_kg"] for point in user_client.get(WEIGHTS_URL).json()] == [78, 75]


def test_a_weight_can_be_corrected(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)

    response = put_weight(user_client, TODAY, 75.4)

    assert response.status_code == 200
    assert response.json() == {"date": "2026-09-24", "weight_kg": 75.4, "new_target_kcal": 3290}
    assert [point["weight_kg"] for point in user_client.get(WEIGHTS_URL).json()] == [75.4]


def test_daily_swings_do_not_move_the_targets(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    def kcal_for(weight_kg: float) -> int:
        body = CASE_A | {"weight_kg": weight_kg}
        return user_client.post("/api/v1/targets/preview", json=body).json()["kcal"]

    assert (kcal_for(74.4), kcal_for(75), kcal_for(75.7)) == (3270, 3280, 3300)
    save_profile(user_client, weight_kg=75)

    for weight_kg in (74.6, 75.5, 74.4, 75.7, 74.7, 75.3):
        clock.now += timedelta(days=1)
        today = clock.now.date()
        assert log_weight(user_client, today, weight_kg) is None

    assert current(user_client) == CASE_A_TARGETS
    assert len(target_rows(db_session, user)) == 1


def test_a_lasting_change_moves_the_targets(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=1)

    assert log_weight(user_client, date(2026, 9, 25), 77) == 3300

    rows = target_rows(db_session, user)
    assert [row.effective_from for row in rows] == [TODAY, date(2026, 9, 25)]
    assert target_values(rows[0]) == CASE_A_TARGETS
    assert rows[1].protein_g == 137  # 1.8 g for each of the 76 kg on average


def test_the_only_weight_in_the_window_is_used_as_it_is(
    user_client: TestClient, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=7)

    log_weight(user_client, date(2026, 10, 1), 80)

    assert current(user_client)["protein_g"] == 144


def test_the_window_includes_the_sixth_day_before(user_client: TestClient, clock: Clock) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=6)

    log_weight(user_client, date(2026, 9, 30), 80)

    assert current(user_client)["protein_g"] == 140


def test_without_recent_weights_the_targets_use_the_last_one(
    user_client: TestClient, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    log_weight(user_client, days_ago(1), 85)
    clock.now += timedelta(days=30)

    save_profile(user_client, protein_g_per_kg=2.0)

    assert current(user_client)["protein_g"] == 150


def test_correcting_a_weight_in_the_window_recalculates(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=3)
    log_weight(user_client, date(2026, 9, 27), 75)

    assert log_weight(user_client, TODAY, 79) == 3320

    assert current(user_client)["protein_g"] == 139  # 1.8 g for each of the 77 kg on average
    rows = target_rows(db_session, user)
    assert [row.effective_from for row in rows] == [TODAY, date(2026, 9, 27)]
    assert target_values(rows[0]) == CASE_A_TARGETS


def test_correcting_an_old_weight_leaves_the_targets_alone(
    user_client: TestClient, user: User, db_session: Session, clock: Clock
) -> None:
    """Today's window no longer holds the 80 kg, but that is not a reason to recalculate."""
    save_profile(user_client, weight_kg=80)
    clock.now += timedelta(days=3)
    log_weight(user_client, date(2026, 9, 27), 74)
    before = current(user_client)
    clock.now += timedelta(days=5)

    assert log_weight(user_client, TODAY, 81) is None

    assert current(user_client) == before
    assert len(target_rows(db_session, user)) == 2


def test_correcting_the_last_weight_recalculates_even_if_it_is_old(
    user_client: TestClient, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=30)

    assert log_weight(user_client, TODAY, 80) == 3370


def test_deleting_a_weight_recalculates_and_saving_it_again_undoes_it(
    user_client: TestClient, clock: Clock
) -> None:
    save_profile(user_client, weight_kg=75)
    clock.now += timedelta(days=1)
    day = date(2026, 9, 25)
    log_weight(user_client, day, 77)

    response = user_client.delete(f"{WEIGHTS_URL}/{day}")

    assert response.status_code == 200
    assert response.json() == {"new_target_kcal": 3280}
    assert current(user_client) == CASE_A_TARGETS
    assert log_weight(user_client, day, 77) == 3300


def test_a_change_of_protein_alone_is_not_announced_as_new_kcal(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)

    assert log_weight(user_client, TODAY, 74.7) is None

    assert current(user_client) == CASE_A_TARGETS | {"protein_g": 134, "carbs_g": 481}


def test_custom_targets_ignore_the_weight(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    custom = {"kcal": 3000, "protein_g": 150, "carbs_g": 400, "fat_g": 85}
    user_client.put(TARGETS_URL, json=custom)

    assert log_weight(user_client, TODAY, 90) is None
    assert log_weight(user_client, days_ago(1), 90) is None
    assert user_client.delete(f"{WEIGHTS_URL}/{TODAY}").json() == {"new_target_kcal": None}

    assert current(user_client) == custom | {"fiber_g": 42}


def test_going_back_to_suggested_targets_uses_the_average(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    log_weight(user_client, days_ago(1), 77)

    reset = user_client.post("/api/v1/targets/reset").json()

    assert (reset["kcal"], reset["protein_g"]) == (3300, 137)


def test_the_profile_still_shows_the_last_weight(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)
    log_weight(user_client, days_ago(1), 77)

    assert user_client.get(PROFILE_URL).json()["weight_kg"] == 75


def test_the_only_weight_cannot_be_deleted(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)

    response = user_client.delete(f"{WEIGHTS_URL}/{TODAY}")

    assert error_of(response) == (409, ONLY_WEIGHT)
    assert len(user_client.get(WEIGHTS_URL).json()) == 1


def test_deleting_a_day_without_weight(user_client: TestClient) -> None:
    save_profile(user_client, weight_kg=75)

    response = user_client.delete(f"{WEIGHTS_URL}/{days_ago(1)}")

    assert error_of(response) == (404, "No encontramos un peso en esa fecha.")


def test_weights_need_a_profile(user_client: TestClient) -> None:
    assert error_of(put_weight(user_client, TODAY, 75)) == (
        404,
        "Todavía no completas tu perfil.",
    )
    assert user_client.get(WEIGHTS_URL).json() == []


def test_the_future_starts_at_midnight_in_lima(user_client: TestClient, clock: Clock) -> None:
    save_profile(user_client, weight_kg=75)
    tomorrow = TODAY + timedelta(days=1)
    clock.now = clock.now.replace(day=25, hour=4, minute=59)
    assert details_of(put_weight(user_client, tomorrow, 75)) == {
        "date": "No puedes registrar tu peso en una fecha futura."
    }

    clock.now += timedelta(minutes=1)

    assert put_weight(user_client, tomorrow, 75).status_code == 200


@pytest.mark.parametrize(
    ("weight_kg", "message"),
    [
        (24.9, "Debe ser mayor o igual que 25."),
        (350.1, "Debe ser menor o igual que 350."),
        (75.123, "Debe tener como máximo 2 decimales."),
    ],
)
def test_weights_have_limits(user_client: TestClient, weight_kg: float, message: str) -> None:
    assert details_of(put_weight(user_client, TODAY, weight_kg)) == {"weight_kg": message}


@pytest.mark.parametrize(
    ("params", "field", "message"),
    [
        (
            {"from": "2026-09-24", "to": "2026-09-23"},
            "from",
            "Debe ser igual o anterior a la fecha final.",
        ),
        ({"to": "0001-01-01"}, "to", "Debe ser mayor o igual que 1900-01-01."),
        ({"from": "ayer"}, "from", "Debe ser una fecha con el formato AAAA-MM-DD."),
    ],
)
def test_ranges_are_checked(
    user_client: TestClient, params: dict[str, str], field: str, message: str
) -> None:
    assert details_of(user_client.get(WEIGHTS_URL, params=params)) == {field: message}


def test_nobody_reaches_the_weights_of_another_person(
    client_for: Callable[[User], TestClient],
    make_user: Callable[[str], User],
    db_session: Session,
) -> None:
    ana_user = make_user("ana@correo.com")
    ana, beto = client_for(ana_user), client_for(make_user("beto@correo.com"))
    save_profile(ana, weight_kg=75)
    log_weight(ana, days_ago(1), 77)
    save_profile(beto, weight_kg=90)
    ana_targets = current(ana)

    assert [point["weight_kg"] for point in beto.get(WEIGHTS_URL).json()] == [90]
    assert beto.delete(f"{WEIGHTS_URL}/{days_ago(1)}").status_code == 404
    log_weight(beto, days_ago(1), 100)

    assert [point["weight_kg"] for point in ana.get(WEIGHTS_URL).json()] == [77, 75]
    assert current(ana) == ana_targets
    assert db_session.query(WeightLog).filter_by(user_id=ana_user.id).count() == 2
