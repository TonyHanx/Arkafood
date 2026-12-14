import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.observability import REQUEST_ID_HEADER, current_request_id
from app.schemas.errors import ErrorBody, ErrorResponse

logger = logging.getLogger("arkafood.errors")

DEFAULT_ERRORS: dict[int, tuple[str, str]] = {
    401: ("unauthorized", "Inicia sesión para continuar."),
    403: ("forbidden", "No tienes permiso para hacer esto."),
    404: ("not_found", "No encontramos lo que buscas."),
    405: ("method_not_allowed", "Esta acción no está disponible en esta ruta."),
    409: ("conflict", "Ya existe un registro con esos datos."),
    422: ("validation_error", "Revisa los datos enviados."),
    429: ("rate_limited", "Hiciste demasiados intentos. Espera un momento y vuelve a intentarlo."),
    500: ("internal_error", "Algo salió mal de nuestro lado. Vuelve a intentarlo en un momento."),
}
FALLBACK_ERROR = ("http_error", "No pudimos completar la solicitud.")

VALIDATION_MESSAGES: dict[str, str] = {
    "missing": "Este campo es obligatorio.",
    "string_type": "Debe ser un texto.",
    "string_too_short": "Debe tener al menos {min_length} caracteres.",
    "string_too_long": "Debe tener como máximo {max_length} caracteres.",
    "string_pattern_mismatch": "No tiene el formato esperado.",
    "greater_than": "Debe ser mayor que {gt}.",
    "greater_than_equal": "Debe ser mayor o igual que {ge}.",
    "less_than": "Debe ser menor que {lt}.",
    "less_than_equal": "Debe ser menor o igual que {le}.",
    "int_parsing": "Debe ser un número entero.",
    "int_from_float": "Debe ser un número entero.",
    "float_parsing": "Debe ser un número.",
    "decimal_parsing": "Debe ser un número.",
    "decimal_max_places": "Debe tener como máximo {decimal_places} decimales.",
    "bool_parsing": "Debe ser verdadero o falso.",
    "date_parsing": "Debe ser una fecha con el formato AAAA-MM-DD.",
    "date_from_datetime_parsing": "Debe ser una fecha con el formato AAAA-MM-DD.",
    "uuid_parsing": "Debe ser un identificador válido.",
    "literal_error": "Elige uno de los valores permitidos.",
    "enum": "Elige uno de los valores permitidos.",
    "json_invalid": "El cuerpo de la petición no es un JSON válido.",
}
DEFAULT_VALIDATION_MESSAGE = "Este valor no es válido."
ONE_DECIMAL_MESSAGE = "Debe tener como máximo 1 decimal."
REQUEST_LOCATIONS = {"body", "query", "path", "header", "cookie"}


class AppError(Exception):
    """A business error whose message is ready to show to the user, in Spanish."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Any = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details
        self.headers = headers


def validation_error(field: str, message: str) -> AppError:
    """A rule the schemas cannot check, reported next to its field like the other 422."""
    code, generic_message = DEFAULT_ERRORS[422]
    return AppError(422, code, generic_message, {field: message})


def error_response(
    status_code: int,
    code: str,
    message: str,
    details: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body = ErrorResponse(error=ErrorBody(code=code, message=message, details=details))
    return JSONResponse(status_code=status_code, content=body.model_dump(), headers=headers)


def error_response_doc(
    status_code: int, message: str | None = None, details: dict[str, str] | None = None
) -> dict[str, Any]:
    """OpenAPI entry for an error response, so /docs and the generated types show the
    real error envelope instead of FastAPI's default validation schema."""
    code, default_message = DEFAULT_ERRORS[status_code]
    example = ErrorResponse(
        error=ErrorBody(code=code, message=message or default_message, details=details)
    )
    return {
        "model": ErrorResponse,
        "description": message or default_message,
        "content": {"application/json": {"example": example.model_dump()}},
    }


def _field_name(error: dict[str, Any]) -> str:
    location = [str(part) for part in error.get("loc", ())]
    if error.get("type") == "json_invalid":
        return "body"
    if location and location[0] in REQUEST_LOCATIONS and len(location) > 1:
        location = location[1:]
    return ".".join(location) or "body"


def validation_message(error: dict[str, Any]) -> str:
    context = error.get("ctx") or {}
    if error.get("type") == "value_error" and "error" in context:
        return str(context["error"])
    # An empty required text reads better as missing than as "al menos 1 caracteres".
    if error.get("type") == "string_too_short" and context.get("min_length") == 1:
        return VALIDATION_MESSAGES["missing"]
    if error.get("type") == "decimal_max_places" and context.get("decimal_places") == 1:
        return ONE_DECIMAL_MESSAGE
    template = VALIDATION_MESSAGES.get(error.get("type", ""), DEFAULT_VALIDATION_MESSAGE)
    try:
        return template.format(**context)
    except (KeyError, IndexError):
        return DEFAULT_VALIDATION_MESSAGE


def validation_details(errors: list[dict[str, Any]]) -> dict[str, str]:
    details: dict[str, str] = {}
    for error in errors:
        details.setdefault(_field_name(error), validation_message(error))
    return details


async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
    return error_response(exc.status_code, exc.code, exc.message, exc.details, exc.headers)


async def handle_http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code, message = DEFAULT_ERRORS.get(exc.status_code, FALLBACK_ERROR)
    return error_response(exc.status_code, code, message, headers=exc.headers)


async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    code, message = DEFAULT_ERRORS[422]
    return error_response(422, code, message, validation_details(list(exc.errors())))


async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled error", exc_info=exc)
    code, message = DEFAULT_ERRORS[500]
    return error_response(500, code, message, headers={REQUEST_ID_HEADER: current_request_id()})


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, handle_app_error)
    app.add_exception_handler(StarletteHTTPException, handle_http_exception)
    app.add_exception_handler(RequestValidationError, handle_validation_error)
    app.add_exception_handler(Exception, handle_unexpected_error)
