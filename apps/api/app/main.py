from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.errors import register_error_handlers
from app.observability import RequestIdMiddleware, configure_logging
from app.routers import (
    auth,
    diary,
    foods,
    health,
    profile,
    saved_meals,
    stats,
    targets,
    weights,
)

API_PREFIX = "/api/v1"


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging()

    app = FastAPI(
        title="ArkaFood API",
        version="0.1.0",
        description="Registro de comidas, calorías, macros y proteína con alimentos peruanos.",
    )
    app.add_middleware(RequestIdMiddleware)
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )
    register_error_handlers(app)
    app.include_router(health.router, prefix=API_PREFIX)
    app.include_router(auth.router, prefix=API_PREFIX)
    app.include_router(profile.router, prefix=API_PREFIX)
    app.include_router(targets.router, prefix=API_PREFIX)
    app.include_router(foods.router, prefix=API_PREFIX)
    app.include_router(diary.router, prefix=API_PREFIX)
    app.include_router(saved_meals.router, prefix=API_PREFIX)
    app.include_router(weights.router, prefix=API_PREFIX)
    app.include_router(stats.router, prefix=API_PREFIX)
    return app


app = create_app()
