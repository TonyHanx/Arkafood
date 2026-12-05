# ArkaFood: ficha técnica

Resumen del stack, la base de datos, las APIs y la división entre backend y frontend. Las versiones son de referencia (diciembre de 2026). Las exactas quedan fijadas en `uv.lock` y `package-lock.json` cuando Claude Code cree cada proyecto. El detalle funcional está en `docs/ESPECIFICACION.md`.

## 1. Resumen

| Aspecto | Elección |
|---|---|
| Tipo de aplicación | Web app responsive mobile-first; luego PWA instalable |
| Arquitectura | Monorepo con dos aplicaciones separadas que se comunican por una API REST |
| Lenguaje backend | Python 3.12 o superior |
| Framework backend | FastAPI |
| Lenguaje frontend | TypeScript |
| Framework frontend | React con Vite |
| Base de datos | PostgreSQL 16 o superior |
| Comunicación | REST + JSON bajo `/api/v1`, documentada con OpenAPI |
| Autenticación | JWT en cookie httpOnly (web) o header Bearer (Swagger y futura app móvil) |
| Contenedores | Docker y Docker Compose |
| Despliegue final | VM Always Free de Oracle Cloud (OCI) con Caddy y HTTPS |
| Futuro | App Flutter que consume la misma API |

## 2. Arquitectura

```
   Web o PWA (React)          App Flutter (futuro)
   sesión con cookie          sesión con Bearer
           │                          │
           └────────────┬─────────────┘
                        │ HTTPS
┌───────────────────────▼──────────────────────────┐
│ Servidor: VM de OCI con Docker Compose           │
│                                                  │
│  ┌─────────┐  /         archivos estáticos       │
│  │  Caddy  │──────────▶ de la web (build)        │
│  └────┬────┘                                     │
│       │ /api/*                                   │
│  ┌────▼──────────────┐       ┌────────────┐      │
│  │ FastAPI (Uvicorn) │──SQL─▶│ PostgreSQL │      │
│  └───────────────────┘       └────────────┘      │
└──────────────────────────────────────────────────┘
```

Todo entra por Caddy en un solo dominio: entrega los archivos del frontend y reenvía `/api/*` al backend, tanto para la web como para la futura app Flutter. Así la cookie de sesión funciona sin configuración extra de CORS. En desarrollo, el proxy de Vite hace el mismo papel.

## 3. Backend (`apps/api`)

| Pieza | Tecnología | Versión de referencia | Para qué |
|---|---|---|---|
| Lenguaje | Python | 3.12+ | |
| Framework web | FastAPI (con `fastapi[standard]`) | 0.165 | Endpoints, validación y documentación automática en `/docs` |
| Servidor | Uvicorn (incluido en `fastapi[standard]`) | | Ejecuta la app ASGI |
| ORM | SQLAlchemy, modo síncrono | 2.1 | Modelos y consultas |
| Migraciones | Alembic | 1.20 | Versionar el esquema de la base de datos |
| Driver de BD | psycopg | 3.3 | Conexión a PostgreSQL |
| Validación | Pydantic y pydantic-settings | 2.14 | Esquemas de entrada y salida; configuración por variables de entorno |
| Tokens | PyJWT | 2.15 | Firmar y validar el JWT (HS256) |
| Contraseñas | pwdlib con argon2 | 0.4 | Hash seguro de contraseñas |
| Pruebas | pytest | 9.2 | Unitarias y de API contra una base `arkafood_test` |
| Calidad | ruff | 0.17 | Lint y formato |
| Paquetes | uv | 0.13 | Instalar Python, dependencias y ejecutar comandos |

Capas del backend:

```
routers/   recibe la petición HTTP, valida con schemas y llama al servicio (sin lógica)
schemas/   modelos Pydantic: lo que entra y sale de la API
services/  lógica de negocio: cálculo de metas, diario, búsqueda, auth
models/    tablas SQLAlchemy
scripts/   seed de alimentos
```

## 4. Frontend (`apps/web`)

| Pieza | Tecnología | Versión de referencia | Para qué |
|---|---|---|---|
| Lenguaje | TypeScript | 7.0 | Tipado estático |
| Librería de UI | React | 19.3 | Componentes |
| Build y servidor de desarrollo | Vite | 8.4 | Compilar, recargar al guardar y hacer proxy de `/api` |
| Estilos | Tailwind CSS | 4.3 | Utilidades CSS sobre los tokens de diseño |
| Rutas | React Router | 8.5 | Navegación entre pantallas |
| Datos del servidor | TanStack Query | 5.108 | Caché, reintentos y actualizaciones optimistas |
| Formularios | React Hook Form + Zod | 7.92 / 4.6 | Formularios y validación |
| Gráficos | Recharts | 3.11 | Progreso de peso, kcal y proteína (carga diferida) |
| Tipos de la API | openapi-typescript | 7.13 | Genera los tipos TS desde el OpenAPI del backend |
| Fuente | Archivo variable (`@fontsource-variable/archivo`) | 5.3 | Tipografía autoalojada |
| PWA | vite-plugin-pwa | 2.0 | Manifest y service worker (fase 6) |
| Pruebas | Vitest + Testing Library | 5.1 | Componentes y lógica |
| Pruebas E2E | Playwright | 1.65 | Flujo completo (fase 6) |
| Calidad | ESLint + Prettier | 10.16 / 3.10 | Lint y formato |

No se usa un kit de componentes con estilos propios (MUI, Chakra, Ant): la interfaz se construye con los tokens de diseño de la sección 9 de la especificación.

## 5. Base de datos

| Aspecto | Elección |
|---|---|
| Motor | PostgreSQL 16 o superior, en un contenedor Docker |
| Extensión | `pg_trgm`, para búsqueda tolerante a errores ("lomo zaltado" encuentra "lomo saltado") |
| Bases | `arkafood` (desarrollo y producción) y `arkafood_test` (pruebas) |
| Migraciones | Alembic, una por cambio de esquema |
| Carga inicial | Seed idempotente desde `data/alimentos_peru.json` (222 alimentos) |

Tablas principales: `users`, `profiles`, `nutrition_targets`, `weight_logs`, `food_categories`, `foods`, `recipe_components` y `meal_entries`. En la fase 5 se agregan `food_favorites`, `saved_meals`, `saved_meal_items` y `food_servings`. El detalle de columnas está en la sección 6 de la especificación.

Por qué PostgreSQL: los datos son relacionales (usuarios, alimentos, recetas, registros), necesitamos búsqueda por similitud con `pg_trgm`, corre gratis en la misma VM y es una base que se pide mucho en prácticas.

## 6. APIs

### 6.1 API propia de ArkaFood

REST bajo `/api/v1`. FastAPI genera la documentación interactiva en `/docs` y el contrato en `/openapi.json`.

| Módulo | Rutas | Fase |
|---|---|---|
| Salud | `GET /health` | 0 |
| Alimentos | `GET /foods`, `GET /foods/{id}`, `GET /foods/categories` | 1 |
| Autenticación | `POST /auth/register`, `/auth/login`, `/auth/token`, `/auth/logout`, `GET /auth/me` | 2 |
| Perfil y metas | `GET/PUT /profile`, `POST /targets/preview`, `GET/PUT /targets/current`, `POST /targets/reset` | 2 |
| Diario | `GET /diary/{fecha}`, `POST /diary/entries`, `PATCH/DELETE /diary/entries/{id}` | 3 |
| Peso y estadísticas | `GET /weights`, `PUT/DELETE /weights/{fecha}`, `GET /stats/daily`, `GET /stats/summary` | 4 |
| Productividad | alimentos personalizados, favoritos, recientes, copiar comidas, comidas guardadas | 5 |
| Cuenta | `GET /account/export`, `DELETE /account` | 6 |

La lista completa, con el formato de errores y ejemplos de respuesta, está en la sección 7 de la especificación.

### 6.2 APIs y servicios externos

El MVP no depende de ninguna API externa ni de pago: los alimentos vienen del dataset propio.

| Servicio | Uso | Cuándo |
|---|---|---|
| Oracle Cloud Infrastructure (Always Free) | VM donde corren la base de datos, la API y Caddy | Fase 6 |
| Let's Encrypt (automático vía Caddy) | Certificado HTTPS | Fase 6 |
| Open Food Facts | Datos de productos envasados por código de barras | Futuro |
| Claude API | Registro de comidas por texto libre o foto | Futuro |

## 7. División entre backend y frontend

### 7.1 Responsabilidades

| Backend (`apps/api`) | Frontend (`apps/web`) |
|---|---|
| Guarda y protege los datos; cada consulta filtra por usuario | Muestra los datos y gestiona la navegación |
| Autenticación, hash de contraseñas y emisión de la cookie | Formularios de login y registro; redirige si no hay sesión |
| Cálculos oficiales: metas, snapshots de registros, totales del día, estadísticas | Vista previa de cálculos mientras escribes (no se guarda) |
| Búsqueda de alimentos (normalización y ranking) | Buscador con espera de 250 ms y chips de categorías |
| Decide qué es "hoy" según la zona horaria del usuario | Formatea fechas y números en español del Perú |
| Validación final de todo lo que entra | Validación rápida en formularios para dar feedback inmediato |
| Mensajes de error en español listos para mostrar | Muestra esos mensajes y ofrece reintentar |

Regla de oro: si un número se guarda o se compara con una meta, lo calcula el backend.

### 7.2 Contrato entre ambos

1. El backend define los esquemas en Pydantic y FastAPI publica `/openapi.json`.
2. El frontend genera sus tipos con `npm run gen:api` (openapi-typescript), que crea `src/lib/api-types.ts`. Ese archivo no se edita a mano.
3. Si cambia un endpoint, se regeneran los tipos y TypeScript señala qué pantallas hay que ajustar.

### 7.3 Comunicación

- El cliente usa `fetch` con `credentials: 'include'`, envuelto en `src/lib/api.ts`, y TanStack Query para la caché.
- Sesión: la cookie httpOnly `arkafood_session` la pone el backend; el frontend nunca lee ni guarda el token.
- Mismo origen: en desarrollo, Vite (`:5173`) reenvía `/api` a FastAPI (`:8000`); en producción lo hace Caddy.
- Errores con un solo formato: `{ "error": { "code", "message", "details" } }`.

### 7.4 Estructura del monorepo

```
arkafood/
├── apps/
│   ├── api/        backend: Python + FastAPI
│   └── web/        frontend: TypeScript + React
├── data/           dataset de alimentos peruanos
├── docs/           especificación, ficha técnica, prompts y bitácora
└── docker-compose.yml
```

Cada app tiene sus propias dependencias, pruebas y comandos. No comparten código: solo el contrato de la API.

### 7.5 Orden de trabajo en cada fase

1. Backend: migración, servicio, endpoint y pruebas.
2. Revisar el endpoint en `/docs`.
3. Regenerar los tipos del frontend.
4. Frontend: pantalla, conexión con la API y pruebas.
5. Verificar el flujo completo en el navegador a 360 px y en escritorio.

## 8. Entornos y puertos

| Entorno | Web | API | Base de datos |
|---|---|---|---|
| Desarrollo | `localhost:5173` (Vite) | `localhost:8000` (`fastapi dev`) | `localhost:5432` (Docker) |
| Pruebas | Vitest, sin servidor | pytest con cliente de pruebas | base `arkafood_test` |
| Producción | Caddy en el puerto 443, archivos de `npm run build` | contenedor `api` (`fastapi run`) | contenedor `db` con volumen y backup diario con `pg_dump` |

Variables de entorno: el backend usa `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `COOKIE_SECURE`, `APP_ENV` y `FOODS_DATA_PATH` (sección 10 de la especificación). El frontend no necesita secretos: solo llama a `/api`.
