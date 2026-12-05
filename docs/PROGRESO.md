# Bitácora de ArkaFood

Claude Code lee este archivo al inicio de cada sesión y lo actualiza al cerrar cada fase o tarea importante. Es la memoria del proyecto entre conversaciones.

## Estado por fase

| Fase | Estado | Fecha | Notas |
|---|---|---|---|
| 0. Esqueleto | pendiente | | |
| 1. Base de alimentos | pendiente | | |
| 2. Cuentas y metas | pendiente | | |
| 3. Diario | pendiente | | |
| 4. Proteína y progreso | pendiente | | |
| 5. Productividad | pendiente | | |
| 6. Pulido y despliegue | pendiente | | |

Estados posibles: pendiente, en curso, completa.

## Decisiones

Formato: fecha, decisión y motivo.

- 2026-09-24: Stack FastAPI + React con API independiente, para reutilizarla en una futura app Flutter.
- 2026-09-24: Autenticación por cookie httpOnly en la web y Bearer para Swagger y móvil.
- 2026-09-24: Los registros del diario guardan un snapshot de nutrientes para que el historial no cambie.
- 2026-12-05: El proyecto se llama ArkaFood (`arkafood` en identificadores técnicos).
- 2026-12-05: El frontend genera sus tipos desde el OpenAPI del backend (openapi-typescript), para que ambos compartan un solo contrato.
- 2026-12-05: Docker publica PostgreSQL en `127.0.0.1:5433`, porque el 5432 lo ocupa un PostgreSQL instalado en Windows. Las URLs usan `127.0.0.1` y no `localhost`, porque Windows intenta primero `::1` y tarda en caer a IPv4.
- 2026-12-05: TypeScript 5.9 en vez de 7.0: typescript-eslint 8.74 exige `<6.1.0` y openapi-typescript 7.13 exige `^5.x`.
- 2026-12-05: `.gitattributes` con LF en todo el repo (Prettier espera LF y `core.autocrlf=true` convertía a CRLF) y CRLF en `data/*.csv`, que el script de datos escribe así y Excel prefiere.
- 2026-12-05: `weight_logs` se crea en la fase 2, porque el onboarding guarda el primer peso; la fase 4 agrega sus endpoints y la pantalla.
- 2026-12-05: `foods.owner_id` se agrega en la migración de la fase 2, porque en la fase 1 todavía no existe `users`.
- 2026-12-05: La API responde `float` con precisión fija (registros con 2 decimales, totales con 1, porcentajes enteros), porque Pydantic v2 serializa `Decimal` como texto.
- 2026-12-05: Snapshot de nutrientes en `numeric(10,4)`, calculado desde `quantity_g` ya redondeada a 1 decimal, para que el reescalado no acumule redondeo.
- 2026-12-05: El piso de kcal solo limita el déficit: `max(GET + ajuste, min(piso, GET))`. Así nunca crea un superávit; los casos A y B no cambian.
- 2026-12-05: La búsqueda ejecuta `SET LOCAL pg_trgm.word_similarity_threshold = 0.4`, porque el operador `<%` usa 0.6 por defecto.
- 2026-12-05: Cuando cambia el peso más reciente, se recalculan las metas no personalizadas desde hoy, porque la proteína depende del peso.
- 2026-12-05: `meal_entries.food_id` con NO ACTION en vez de RESTRICT, para que eliminar una cuenta no falle según el orden del borrado en cascada.
- 2026-12-05: `/stats/summary` calcula sus porcentajes sobre los días con al menos un registro; llegar a la meta de proteína es consumir el 100 % o más.
- 2026-12-05: Para días anteriores a la primera meta se usa la meta más antigua.
- 2026-12-05: Un solo `.env` en la raíz; `FOODS_DATA_PATH` relativo se resuelve contra `apps/api`.
- 2026-12-05: Las funciones que dependen de la fecha reciben `today` como parámetro, para que los tests la fijen.
- 2026-12-05: `/health` responde 503 `{"status": "error", "database": "error"}` si la base de datos no responde.
- 2026-12-05: La fecha de Hoy se arma con `formatToParts` ("Jueves 24 de setiembre"); los nombres en la carta se muestran completos y se recortan con "…".
- 2026-12-05: Los scripts de Python fuerzan su salida a UTF-8, porque la consola de Windows mostraba mal las tildes.
- 2026-12-05: El despliegue pasa de una VM de OCI a Render + Neon (planes gratis): un solo Web Service donde FastAPI sirve la API y el build de React en el mismo dominio, PostgreSQL administrado en Neon y despliegue automático desde `main`. Motivo: sin VM ni Caddy que administrar, y la cookie sigue funcionando sin CORS. Se aceptan sus límites: el servicio se apaga tras 15 minutos sin tráfico, Neon tiene 1 GB y los backups dependen de su restauración.

## Pendientes y deuda técnica

- Revisar TypeScript 7 cuando typescript-eslint y openapi-typescript lo soporten.
- Antes de la fase 6, confirmar los límites vigentes de los planes gratis de Render y Neon.

## Problemas conocidos

- (vacío)
