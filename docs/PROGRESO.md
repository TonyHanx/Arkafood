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

## Pendientes y deuda técnica

- (vacío)

## Problemas conocidos

- (vacío)
