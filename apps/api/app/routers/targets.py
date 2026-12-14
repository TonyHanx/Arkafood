from fastapi import APIRouter

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.targets import (
    CustomTargetsRequest,
    TargetsPreview,
    TargetsPreviewRequest,
    TargetsResponse,
)
from app.services import profiles, targets
from app.services.nutrition import calculate_targets
from app.services.profiles import AGE_OUT_OF_RANGE_MESSAGE, PROFILE_NOT_FOUND_MESSAGE
from app.services.targets import NO_TARGETS_MESSAGE

router = APIRouter(prefix="/targets", tags=["targets"], responses={401: error_response_doc(401)})

PROFILE_REQUIRED_DOC = {404: error_response_doc(404, PROFILE_NOT_FOUND_MESSAGE)}


@router.post(
    "/preview",
    response_model=TargetsPreview,
    summary="Calcular metas sin guardarlas",
    responses={422: error_response_doc(422, details={"birth_date": AGE_OUT_OF_RANGE_MESSAGE})},
)
def preview_targets(
    body: TargetsPreviewRequest, user: CurrentUser, db: DbSession, now: Now
) -> TargetsPreview:
    today = profiles.user_today(db, user.id, now)
    profiles.check_age(body.birth_date, today)
    suggested = calculate_targets(targets.target_inputs(body, body.weight_kg), today)
    return targets.preview_response(suggested)


@router.get(
    "/current",
    response_model=TargetsResponse,
    summary="Metas vigentes hoy",
    responses={404: error_response_doc(404, NO_TARGETS_MESSAGE)},
)
def read_current_targets(user: CurrentUser, db: DbSession, now: Now) -> TargetsResponse:
    today = profiles.user_today(db, user.id, now)
    return TargetsResponse.model_validate(targets.require_current_targets(db, user.id, today))


@router.put(
    "/current",
    response_model=TargetsResponse,
    summary="Fijar metas personalizadas desde hoy",
    responses=PROFILE_REQUIRED_DOC
    | {422: error_response_doc(422, details={"kcal": "Debe ser mayor o igual que 1000."})},
)
def update_current_targets(
    body: CustomTargetsRequest, user: CurrentUser, db: DbSession, now: Now
) -> TargetsResponse:
    profiles.require_profile(db, user.id)
    today = profiles.user_today(db, user.id, now)
    row = targets.set_custom_targets(db, user.id, body, today)
    db.commit()
    return TargetsResponse.model_validate(row)


@router.post(
    "/reset",
    response_model=TargetsResponse,
    summary="Volver a las metas sugeridas",
    responses=PROFILE_REQUIRED_DOC,
)
def reset_targets(user: CurrentUser, db: DbSession, now: Now) -> TargetsResponse:
    profile = profiles.require_profile(db, user.id)
    today = profiles.user_today(db, user.id, now)
    weight_kg = profiles.require_target_weight(db, user.id, today)
    row = targets.reset_to_suggested_targets(db, profile, weight_kg, today)
    db.commit()
    return TargetsResponse.model_validate(row)
