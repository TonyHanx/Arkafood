# ArkaFood

Web app mobile-first para registrar lo que comes en el día a día peruano y ver cuántas calorías te quedan, cómo vas con tus macros y de dónde viene tu proteína.

- Producto, reglas y roadmap: [`docs/ESPECIFICACION.md`](docs/ESPECIFICACION.md)
- Stack y arquitectura: [`docs/FICHA_TECNICA.md`](docs/FICHA_TECNICA.md)
- Bitácora y decisiones: [`docs/PROGRESO.md`](docs/PROGRESO.md)
- Base de alimentos: [`data/README_DATOS.md`](data/README_DATOS.md)

## Estructura

```
apps/api   API REST: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL
apps/web   Web: React, TypeScript, Vite, Tailwind CSS v4, React Router
data/      Dataset de alimentos peruanos (222 alimentos)
docs/      Especificación, ficha técnica y bitácora
```

## Requisitos

- Node.js 22.22 o superior (lo pide React Router 8)
- [uv](https://docs.astral.sh/uv/) (instala Python 3.12 si no lo tienes)
- Docker Desktop

## Primer arranque

Desde la raíz del repo:

```bash
cp .env.example .env              # configuración local (no se versiona); cambia JWT_SECRET
docker compose up -d db           # PostgreSQL 16 en 127.0.0.1:5433
docker compose ps                 # espera a ver "healthy"
```

La primera vez, el contenedor crea dos bases: `arkafood` (desarrollo) y `arkafood_test` (pruebas).

API (terminal 1):

```bash
cd apps/api
uv sync
uv run alembic upgrade head
uv run python -m app.scripts.seed_foods   # carga los 222 alimentos; se puede repetir
uv run fastapi dev app/main.py    # http://127.0.0.1:8000/docs
```

Web (terminal 2):

```bash
cd apps/web
npm install
npm run dev                       # http://localhost:5173 (reenvía /api a la API)
```

Comprueba que todo responde:

- http://127.0.0.1:8000/api/v1/health → `{"status": "ok", "database": "ok"}`
- http://127.0.0.1:8000/docs → crea una cuenta con `POST /auth/register`, entra con "Authorize" (el correo va en `username`) y prueba `GET /foods?q=lomo saltado`
- http://localhost:5173/api/v1/health → lo mismo, a través del proxy de Vite
- http://localhost:5173 → el inicio de sesión; crea una cuenta y completa los 4 pasos para ver tus metas en Hoy
- http://localhost:5173/agregar → con sesión, el buscador de alimentos; toca un resultado para ver su detalle

## Comandos del día a día

| Qué | Dónde | Comando |
|---|---|---|
| Pruebas de la API | `apps/api` | `uv run pytest` |
| Lint y formato de la API | `apps/api` | `uv run ruff check . && uv run ruff format --check .` |
| Nueva migración | `apps/api` | `uv run alembic revision --autogenerate -m "describe el cambio"` |
| Recargar la base de alimentos | `apps/api` | `uv run python -m app.scripts.seed_foods` (después de cambiar `data/`) |
| Cobertura de la API | `apps/api` | `uv run --with pytest-cov pytest --cov=app` |
| Pruebas de la web | `apps/web` | `npm test` |
| Lint y tipos de la web | `apps/web` | `npm run lint && npm run typecheck` |
| Formatear la web | `apps/web` | `npm run format` |
| Build de producción | `apps/web` | `npm run build` |
| Tipos TS desde la API | `apps/web` | `npm run gen:api` (con la API corriendo) |
| Validar el dataset | raíz | `python data/recalcular_platos.py --check` |

## Puertos

| Servicio | Dirección |
|---|---|
| Web (Vite) | `localhost:5173` |
| API (FastAPI) | `127.0.0.1:8000` |
| PostgreSQL (Docker) | `127.0.0.1:5433` |

## Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| `docker` no responde | Abre Docker Desktop y espera a que diga que está corriendo. |
| El puerto 5433 está ocupado | Cambia el puerto en `docker-compose.yml` y en `DATABASE_URL` y `DATABASE_URL_TEST` del `.env`. |
| Falta la base `arkafood_test` | El script de inicio solo corre con el volumen vacío. Recrea la base local con `docker compose down -v` y `docker compose up -d db` (borra los datos locales). |
| El seed dice que no existe la tabla `foods` | Corre antes las migraciones: `uv run alembic upgrade head`. |
| La API dice que falta `DATABASE_URL` o `JWT_SECRET` | Te falta el `.env` en la raíz: `cp .env.example .env`. |
| La API rechaza `JWT_SECRET` | Debe tener al menos 32 caracteres. Genera uno con `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Al cambiarlo se cierran todas las sesiones. |
| Prettier marca todos los archivos | Algún archivo quedó con CRLF. `.gitattributes` fija LF; ejecuta `npm run format` en `apps/web`. |
| Las tildes se ven mal en la consola | Usa Windows Terminal o ejecuta `chcp 65001` antes de los scripts de Python. |

## Despliegue

Fase 6: un Web Service de Render (FastAPI sirve la API y la web) con PostgreSQL en Neon. El detalle está en la sección 10 de la especificación.
