from fastapi import APIRouter, Response, status

from app.deps import DbSession
from app.schemas.health import HealthResponse
from app.services.health import database_is_reachable

router = APIRouter(tags=["health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Estado de la API y de la base de datos",
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": HealthResponse,
            "description": "La base de datos no responde.",
            "content": {"application/json": {"example": {"status": "error", "database": "error"}}},
        }
    },
)
def read_health(db: DbSession, response: Response) -> HealthResponse:
    if database_is_reachable(db):
        return HealthResponse(status="ok", database="ok")
    response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(status="error", database="error")
