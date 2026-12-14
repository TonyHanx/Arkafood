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
| Base de datos | PostgreSQL 16 (Docker en desarrollo, Neon en producción) |
| Comunicación | REST + JSON bajo `/api/v1`, documentada con OpenAPI |
| Autenticación | JWT en cookie httpOnly (web) o header Bearer (Swagger y futura app móvil) |
| Contenedores | Docker Compose para PostgreSQL en desarrollo; Dockerfile para la imagen de producción |
| Despliegue final | Render (Web Service gratis: API y web en el mismo dominio) y Neon (PostgreSQL gratis) |
| Futuro | App Flutter que consume la misma API |

## 2. Arquitectura

```
   Web o PWA (React)          App Flutter (futuro)
   sesión con cookie          sesión con Bearer
           │                          │
           └────────────┬─────────────┘
                        │ HTTPS (*.onrender.com)
┌───────────────────────▼──────────────────────────┐
│ Render: un Web Service (plan gratis)             │
│                                                  │
│  FastAPI (Uvicorn)                               │
│   ├── /api/v1/*  routers → services → models     │
│   └── /*         build de React (dist/), con     │
│                  fallback a index.html           │
└───────────────────────┬──────────────────────────┘
                        │ SQL con TLS (sslmode=require)
┌───────────────────────▼──────────────────────────┐
│ Neon: PostgreSQL administrado (plan gratis)      │
│ con la extensión pg_trgm                         │
└──────────────────────────────────────────────────┘
```

Todo entra por un solo dominio de Render. FastAPI atiende `/api/*`, tanto para la web como para la futura app Flutter, y entrega los archivos del frontend; cualquier otra ruta devuelve `index.html` para que React Router la resuelva. Así la cookie de sesión funciona sin CORS. La base de datos vive en Neon y la API se conecta por TLS. En desarrollo, el proxy de Vite hace el papel del dominio único y PostgreSQL corre en Docker.

Limitaciones de los planes gratis: el servicio de Render se apaga tras 15 minutos sin tráfico y tarda cerca de un minuto en volver; Neon Free tiene 1 GB por proyecto y apaga el cómputo tras 5 minutos sin actividad (no se puede desactivar), así que la primera petición tras un rato sin uso tiene un arranque en frío de varios segundos; los backups dependen de la restauración de Neon, no de `pg_dump`. El detalle está en la sección 10 de la especificación.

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
| Lenguaje | TypeScript | 5.9 | Tipado estático. La 7 aún no es compatible con typescript-eslint ni con openapi-typescript (ver `docs/PROGRESO.md`) |
| Librería de UI | React | 19.3 | Componentes |
| Build y servidor de desarrollo | Vite | 8.4 | Compilar, recargar al guardar y hacer proxy de `/api` |
| Estilos | Tailwind CSS | 4.3 | Utilidades CSS sobre los tokens de diseño |
| Rutas | React Router | 8.5 | Navegación entre pantallas, en modo data (`createBrowserRouter`). Pide Node 22.22 o superior |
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
| Motor | PostgreSQL 16: en desarrollo, un contenedor Docker publicado en `127.0.0.1:5433`; en producción, Neon (administrado) |
| Extensión | `pg_trgm`, para búsqueda tolerante a errores ("lomo zaltado" encuentra "lomo saltado") |
| Bases | `arkafood` y `arkafood_test` en Docker (desarrollo y pruebas); la base del proyecto de Neon en producción |
| Migraciones | Alembic, una por cambio de esquema; en producción se aplican al arrancar el servicio |
| Carga inicial | Seed idempotente desde `data/alimentos_peru.json` (222 alimentos); contra Neon se corre a mano |
| Respaldos | Restauración de Neon (plan gratis); no se usa `pg_dump` |

Tablas principales: `users`, `profiles`, `nutrition_targets`, `weight_logs`, `food_categories`, `foods`, `recipe_components` y `meal_entries`. En la fase 5 se agregan `food_favorites`, `saved_meals`, `saved_meal_items` y `food_servings`. El detalle de columnas está en la sección 6 de la especificación.

Por qué PostgreSQL: los datos son relacionales (usuarios, alimentos, recetas, registros), necesitamos búsqueda por similitud con `pg_trgm`, tiene un plan gratis administrado en Neon y es una base que se pide mucho en prácticas.

## 6. APIs

### 6.1 API propia de ArkaFood

REST bajo `/api/v1`. FastAPI genera la documentación interactiva en `/docs` y el contrato en `/openapi.json`.

| Módulo | Rutas | Fase |
|---|---|---|
| Salud | `GET /health` | 0 |
| Alimentos | `GET /foods`, `GET /foods/{id}`, `GET /foods/categories` | 1 |
| Autenticación | `POST /auth/register`, `/auth/login`, `/auth/token`, `/auth/logout`, `GET /auth/me` | 2 |
| Perfil y metas | `GET/PUT /profile`, `POST /targets/preview`, `GET/PUT /targets/current`, `POST /targets/reset` | 2 |
| Diario | `GET /diary/{fecha}`, `POST /diary/entries`, `PATCH/DELETE /diary/entries/{id}`, `POST /diary/entries/{id}/restore` | 3 |
| Peso y estadísticas | `GET /weights`, `PUT/DELETE /weights/{fecha}`, `GET /stats/daily`, `GET /stats/summary` | 4 |
| Productividad | alimentos personalizados, favoritos, recientes, copiar comidas, comidas guardadas | 5 |
| Cuenta | `GET /account/export`, `DELETE /account` | 6 |

La lista completa, con el formato de errores y ejemplos de respuesta, está en la sección 7 de la especificación.

### 6.2 APIs y servicios externos

El MVP no depende de ninguna API externa ni de pago: los alimentos vienen del dataset propio.

| Servicio | Uso | Cuándo |
|---|---|---|
| Render (plan gratis) | Web Service que corre FastAPI y sirve la web; HTTPS incluido y despliegue automático con cada push a `main` | Fase 6 |
| Neon (plan gratis) | PostgreSQL administrado con `pg_trgm` (conexión con `sslmode=require`) | Fase 6 |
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

- El cliente usa `fetch` con `credentials: 'same-origin'`, envuelto en `src/lib/api.ts`, y TanStack Query para la caché. La cookie solo viaja al mismo origen, que es el único que usamos.
- Sesión: la cookie httpOnly `arkafood_session` la pone el backend; el frontend nunca lee ni guarda el token.
- Mismo origen, requisito obligatorio de la sesión: en desarrollo, Vite (`:5173`) reenvía `/api` a FastAPI (`:8000`); en producción, FastAPI sirve la web y la API desde un solo Web Service de Render. `onrender.com` está en la Public Suffix List, así que dos servicios con subdominios distintos serían sitios distintos y la cookie SameSite=Lax no viajaría entre ellos.
- Errores con un solo formato: `{ "error": { "code", "message", "details" } }`.

### 7.4 Estructura del monorepo

```
arkafood/
├── apps/
│   ├── api/        backend: Python + FastAPI
│   └── web/        frontend: TypeScript + React
├── data/           dataset de alimentos peruanos
├── docs/           especificación, ficha técnica, prompts y bitácora
├── docker-compose.yml   PostgreSQL de desarrollo
└── Dockerfile           imagen de producción para Render (fase 6)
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
| Desarrollo | `localhost:5173` (Vite) | `127.0.0.1:8000` (`fastapi dev`) | `127.0.0.1:5433` (Docker) |
| Pruebas | Vitest, sin servidor | pytest con cliente de pruebas | base `arkafood_test` (Docker, puerto 5433) |
| Producción | Servida por FastAPI desde el build de `npm run build` | Web Service de Render (`fastapi run`, HTTPS de Render) | Neon (`sslmode=require`), con la restauración de Neon como respaldo |

Variables de entorno: el backend usa `DATABASE_URL`, `DATABASE_URL_TEST`, `JWT_SECRET`, `JWT_EXPIRES_MINUTES`, `CORS_ORIGINS`, `COOKIE_SECURE`, `APP_ENV` y `FOODS_DATA_PATH`; en producción también `WEB_DIST_PATH` y `FORWARDED_ALLOW_IPS` (sección 10 de la especificación). En desarrollo se leen de un único `.env` en la raíz; en producción se configuran en el panel de Render. El frontend no necesita secretos: solo llama a `/api`.
