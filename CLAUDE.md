# ArkaFood — contexto del proyecto para Claude Code

ArkaFood es una web app responsive y mobile-first para registrar comidas, calorías, macros y fuentes de proteína, con una base de alimentos y platos peruanos. Se inspira en apps como Fitia, pero es un proyecto propio: no copies marca, textos, íconos ni diseño de terceros.

El usuario principal es un estudiante de Ingeniería de Sistemas en Lima que entrena en el gimnasio y quiere controlar su proteína. Es también un proyecto de portafolio: el código debe ser claro, probado y fácil de explicar en una entrevista.

## Lee antes de trabajar

- `docs/ESPECIFICACION.md`: fuente de verdad del producto (reglas, modelo de datos, API, pantallas, diseño y roadmap por fases).
- `docs/PROGRESO.md`: bitácora del proyecto. Léela al iniciar cada sesión y actualízala al cerrar cada tarea.
- `data/README_DATOS.md`: esquema de la base de alimentos que se carga con el seed.
- `docs/FICHA_TECNICA.md`: stack, base de datos, APIs y división entre backend y frontend.

## Stack

- Monorepo: `apps/api` (backend), `apps/web` (frontend), `data/` (dataset), `docker-compose.yml` (PostgreSQL).
- Backend: Python 3.12+, FastAPI, SQLAlchemy 2 (modo síncrono) + Alembic, Pydantic v2 + pydantic-settings, PostgreSQL 16+ con psycopg 3 y la extensión `pg_trgm`. Auth con JWT (PyJWT) en cookie httpOnly y contraseñas con pwdlib[argon2]. Gestor de paquetes: uv. Lint y formato: ruff. Tests: pytest.
- Frontend: React + TypeScript + Vite, Tailwind CSS v4, React Router, TanStack Query, React Hook Form + Zod, Recharts. Fuente autoalojada con `@fontsource-variable/archivo`. Tipos de la API generados desde `/openapi.json` con openapi-typescript (`npm run gen:api`). Tests: Vitest + Testing Library. Lint: ESLint + Prettier.
- Usa las versiones estables actuales y fíjalas con lockfiles (`uv.lock`, `package-lock.json`). No agregues dependencias sin justificarlas en el plan. Nada de kits de componentes con estilos propios (MUI, Chakra, Ant); para diálogos usa `<dialog>` nativo o primitivas de Radix.

## Comandos

Mantén esta sección al día cuando cambien.

```bash
cp .env.example .env                                  # una vez: un solo .env en la raíz
docker compose up -d db                               # PostgreSQL en 127.0.0.1:5433 (bases arkafood y arkafood_test)
docker compose down -v                                # borra la base local; al subir se recrea arkafood_test
cd apps/api && uv sync                                # dependencias de la API
cd apps/api && uv run alembic upgrade head            # migraciones
cd apps/api && uv run python -m app.scripts.seed_foods  # carga data/alimentos_peru.json (desde la fase 1)
cd apps/api && uv run fastapi dev app/main.py         # API en 127.0.0.1:8000 (docs en /docs)
cd apps/api && uv run pytest                          # tests API (contra arkafood_test)
cd apps/api && uv run ruff check . && uv run ruff format --check .
cd apps/web && npm install                            # dependencias de la web
cd apps/web && npm run dev                            # web en :5173 (proxy /api -> 127.0.0.1:8000)
cd apps/web && npm test                               # tests web
cd apps/web && npm run lint && npm run typecheck      # ESLint + Prettier y tsc
cd apps/web && npm run build                          # build de producción en dist/
cd apps/web && npm run gen:api                        # tipos TS desde la API (con la API corriendo)
python data/recalcular_platos.py --check              # valida el dataset
```

## Reglas de trabajo

1. Se trabaja por fases (sección 13 de la especificación). Antes de escribir código, presenta un plan corto: archivos, migraciones, endpoints, pantallas, pruebas y dudas. Si el cambio es grande, espera aprobación.
2. Pasos pequeños y verificables. Al cerrar una tarea: lint + typecheck + tests en verde, `docs/PROGRESO.md` actualizado y un mensaje de commit propuesto con Conventional Commits en inglés (`feat(diary): add meal entries`).
3. No inventes ni cambies valores nutricionales en `data/`. Si detectas un dato raro, repórtalo y espera instrucciones.
4. Si la especificación es ambigua o contradice al código, pregunta antes de asumir; si decides algo, regístralo en `docs/PROGRESO.md`.
5. Nunca borres ni debilites un test para que pase: arregla la causa.
6. Nada de secretos en el código ni en git. Configuración por variables de entorno; mantén `.env.example` al día.
7. Código limpio y autoexplicativo: nombres claros y funciones cortas. Comenta solo un porqué que el código no muestra; nada de comentarios que repitan el código, bloques comentados ni separadores decorativos.
8. Autoría: los commits y PRs llevan solo al autor del repo. No agregues líneas `Co-Authored-By` ni menciones a Claude en mensajes de commit o descripciones de PR.

## Convenciones

- Código, tablas, columnas, endpoints y commits en inglés. Todo texto visible al usuario en español del Perú, tuteando.
- Nombres en el frontend: las carpetas de features y los archivos de componentes y páginas van en español, y el componente se llama igual que su archivo (`features/alimentos/PaginaAgregar.tsx` exporta `PaginaAgregar`; también `ChipsCategorias.tsx`, `EstadoVacio.tsx`). Las páginas empiezan con `Pagina`. Las carpetas técnicas no cambian (`src/app`, `src/lib`, `src/components`, `src/styles`; en la API `app/models`, `app/services`, etc.), y los archivos que no son componentes siguen en inglés (`api.ts`, `routes.ts`, `format.ts`). Dentro del código todo sigue en inglés: variables, funciones, hooks, props, tipos, tablas, columnas, endpoints y esquemas de la API. El tipo de las props de un componente se llama `Props` y no se exporta.
- API REST bajo `/api/v1`. Routers delgados, lógica en `app/services/`, esquemas Pydantic separados de los modelos ORM. Errores con el formato de la especificación.
- Los alimentos guardan nutrientes por 100 g. Cada registro del diario guarda la cantidad en gramos y un snapshot de sus nutrientes: si luego se edita el alimento, el historial no cambia.
- El "día" del diario es la fecha local del usuario (por defecto `America/Lima`, UTC-5). Los timestamps se guardan en UTC.
- Redondea solo al mostrar: kcal enteras, macros con un decimal.
- La lógica de cálculo nutricional vive en funciones puras con tests (backend `app/services/nutrition.py`; el frontend solo previsualiza).
- Frontend organizado por features (`src/features/diario`, `src/features/alimentos`, ...). Estado del servidor con TanStack Query, sin duplicarlo en estados globales.
- Mobile-first: todo debe funcionar a 360 px de ancho. Tokens de diseño en variables CSS (sección 9); no metas colores ni tamaños sueltos en los componentes.
- Accesibilidad: foco visible, labels reales en inputs, contraste AA, objetivos táctiles de 44 px y nunca el color como única señal.

## Definición de "hecho"

- Funciona en 360 px y en escritorio (≥ 1280 px), en modo claro y oscuro.
- Tests relevantes agregados y en verde; lint y typecheck limpios.
- Endpoints nuevos con esquemas y ejemplos visibles en `/docs`.
- Criterios de aceptación de la fase verificados y `docs/PROGRESO.md` actualizado.
