from fastapi import APIRouter

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.profile import ProfileResponse, ProfileUpdate
from app.services import profiles
from app.services.profiles import PROFILE_NOT_FOUND_MESSAGE, WEIGHT_REQUIRED_MESSAGE

router = APIRouter(prefix="/profile", tags=["profile"], responses={401: error_response_doc(401)})


@router.get(
    "",
    response_model=ProfileResponse,
    summary="Tu perfil",
    responses={404: error_response_doc(404, PROFILE_NOT_FOUND_MESSAGE)},
)
def read_profile(user: CurrentUser, db: DbSession) -> ProfileResponse:
    profile = profiles.require_profile(db, user.id)
    return profiles.profile_response(profile, profiles.current_weight(db, user.id))


@router.put(
    "",
    response_model=ProfileResponse,
    summary="Guardar tu perfil",
    description=(
        "La primera vez completa el onboarding y exige `weight_kg`. Si las metas no son "
        "personalizadas, se recalculan desde hoy."
    ),
    responses={422: error_response_doc(422, details={"weight_kg": WEIGHT_REQUIRED_MESSAGE})},
)
def update_profile(
    body: ProfileUpdate, user: CurrentUser, db: DbSession, now: Now
) -> ProfileResponse:
    profile = profiles.save_profile(db, user, body, now)
    db.commit()
    return profiles.profile_response(profile, profiles.current_weight(db, user.id))
