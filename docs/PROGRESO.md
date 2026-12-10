# Bitácora de ArkaFood

Claude Code lee este archivo al inicio de cada sesión y lo actualiza al cerrar cada fase o tarea importante. Es la memoria del proyecto entre conversaciones.

## Estado por fase

| Fase | Estado | Fecha | Notas |
|---|---|---|---|
| 0. Esqueleto | completa | 2026-12-07 | API con 17 pruebas y web con 41 (incluye el contraste de la paleta), en verde. `/health`, el 503, el 404 en español, `/docs` y el proxy verificados por HTTP. Revisión visual a mano hecha (360 y 1280 px, claro y oscuro, teclado, `/login`, 404). Paleta cambiada a azul marino, blanco y dorado |
| 1. Base de alimentos | completa | 2026-12-10 | Seed idempotente (222 alimentos, 20 categorías y 277 componentes), búsqueda con los 7 criterios y detalle del lomo verificados. API con 77 pruebas y 100 % de cobertura en `app/services`; web con 81 pruebas. Pantallas Agregar y Detalle revisadas a mano (360 y 1280 px, claro y oscuro) |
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
- 2026-12-05: React Router 7.18 en vez de 8.5: la 8 pide Node 22.22 o superior y el entorno tiene Node 22.19. Reemplazada el 2026-12-07.
- 2026-12-05: `RouterProvider` se importa de `react-router` y no de `react-router/dom`: en Vitest los dos entrypoints cargaban copias distintas (CJS y ESM) con contextos de router separados. La variante de `/dom` solo agrega `flushSync`, que no usamos. Reemplazada el 2026-12-07.
- 2026-12-05: La plantilla de Vite ahora trae oxlint; se reemplazó por ESLint (`recommendedTypeChecked`) + Prettier, como pide el stack.
- 2026-12-05: Nuevo código de error `method_not_allowed` (405), porque Starlette lo devuelve cuando el método no corresponde a la ruta.
- 2026-12-05: Tokens de color con `light-dark()`: un solo valor por token. El tema manual de la fase 6 solo tendrá que cambiar `color-scheme` con `data-theme`.
- 2026-12-05: Tailwind sin su paleta ni su escala tipográfica por defecto (`--color-*: initial`, `--text-*: initial`): solo existen los tokens de la sección 9, así nadie mete colores sueltos.
- 2026-12-05: El proxy de Vite y `gen:api` apuntan a `127.0.0.1:8000`, por la misma razón que la base de datos.
- 2026-12-05: Las pantallas de acceso (`/login`, `/registro`, `/bienvenida`) van sin barra de navegación; las rutas desconocidas muestran una página 404 con "Ir a hoy".
- 2026-12-07: Neon Free confirmado en su documentación oficial: 1 GB por proyecto (subió de 0.5 GB en octubre de 2026). Queda cerrado ese pendiente.
- 2026-12-07: Riesgo conocido de la fase 6: Neon Free apaga el cómputo tras 5 minutos sin actividad (no se puede desactivar) y Render Free también se duerme tras 15 minutos. La primera petición después de un rato tendrá un arranque en frío de varios segundos; la interfaz debe mostrar un estado de carga claro.
- 2026-12-07: Paleta azul marino, blanco y dorado en lugar del morado. `tokens.css` tiene dos capas: la paleta define cada color una vez (`--navy-950`, `--gold-500`, …) y los tokens de rol eligen de ella, así un tono se ajusta en una sola línea. `--brand`/`--on-brand` pasan a `--primary`/`--on-primary` y se agregan `--accent`/`--on-accent` para el dorado.
- 2026-12-07: El dorado nunca es color de texto sobre fondos claros (2.2:1 sobre blanco); sobre el dorado, el texto va en `#050A30`. Como gráfico, el dorado claro tampoco llega a 3:1 (2.1 a 2.2:1 sobre fondo y superficie, 1.6:1 contra la pista `--line`); se acepta porque nunca es la única señal: el ítem activo va en negrita y con `aria-current`, y las barras siempre muestran su valor en texto.
- 2026-12-07: `tokens.test.ts` recalcula el contraste WCAG de cada par de texto desde `tokens.css` (claro y oscuro) y falla si un componente usa `text-accent`. Para que Vitest lea el CSS, `vite.config.ts` habilita `test.css` solo para `tokens.css`.
- 2026-12-07: El `min-height` del `body` ya era `100dvh` en `base.css` y en el CSS compilado; no se encontró ningún `360dvh` ni otra regla que agregue altura, así que no hubo cambio.
- 2026-12-07: Node actualizado a 22.23.5 y React Router subido de 7.18 a 8.5. La migración fue directa: los cambios incompatibles de la v8 tocan `react-router-dom`, el middleware, `meta`, `hasErrorBoundary` y flags del modo framework, y no usamos nada de eso. `engines` y el README piden ahora Node 22.22 o superior.
- 2026-12-09: Carpetas de features y archivos de componentes y páginas en español, para que al recorrer el proyecto se entienda qué es cada cosa; el código sigue en inglés (regla en CLAUDE.md, "Convenciones"). El componente se llama igual que su archivo (`PaginaAgregar.tsx` exporta `PaginaAgregar`) para que los imports y la búsqueda sigan siendo directos. Features: `acceso` (login y registro), `bienvenida` (onboarding), `diario`, `alimentos`, `progreso` y `perfil`.
- 2026-12-07: Con la v8, que se publica solo como ESM, desaparecen las copias duplicadas en Vitest: `RouterProvider` vuelve a importarse de `react-router/dom`, como recomienda la documentación para apps web.

- 2026-12-09: Los resultados y el detalle traen `per_100g` y `per_serving`. La porción se calcula en el backend con `nutrition.scale_nutrients` (2 decimales, medio hacia arriba), así la web solo da formato.
- 2026-12-09: Los alimentos archivados no salen en la búsqueda, pero su detalle sigue disponible con `is_archived`, porque el historial del diario los va a enlazar. Una categoría que no existe devuelve una lista vacía, no un error.
- 2026-12-09: La lógica del seed vive en `app/services/food_catalog.py` y el comando en `app/scripts/seed_foods.py`. El esquema del dataset (`app/schemas/food_dataset.py`) usa nombres en inglés con alias a las claves en español del JSON, y exige los mismos decimales que las columnas: si un valor tuviera más, PostgreSQL lo redondearía y cada corrida lo contaría como actualizado.
- 2026-12-09: El seed reconoce los alimentos del dataset por su `slug`; los de usuarios no tienen. En la fase 2, al agregar `owner_id`, se suma el filtro `owner_id IS NULL`.
- 2026-12-09: `recipe_components.position` empieza en 1 y `component_id` lleva índice, para consultar en qué recetas aparece un alimento.
- 2026-12-09: Los errores 404 y 422 se documentan en OpenAPI con `ErrorResponse` (`error_response_doc` en `app/errors.py`). FastAPI ya no publica su `HTTPValidationError`.
- 2026-12-09: Las pruebas de la API de alimentos cargan el dataset una vez por módulo en una transacción abierta; cada prueba trabaja en un savepoint que se revierte.
- 2026-12-09: Búsqueda medida con `EXPLAIN ANALYZE` en desarrollo: unos 1 ms por consulta SQL, de 7 a 10 ms en el servicio y 15 ms por HTTP (meta: menos de 150 ms). Con 222 filas PostgreSQL prefiere leer la tabla completa; forzando índices, `LIKE` y `%>` usan `ix_foods_search_text_trgm` con un `BitmapOr`. Repetida al cerrar las pantallas: 1 ms en SQL, de 9 a 27 ms en el servicio y de 15 a 43 ms por HTTP a través del proxy de Vite.
- 2026-12-09: La web pide datos con TanStack Query. `src/lib/api.ts` convierte el sobre de error en `ApiError` con el mensaje en español (estado 0 = sin conexión) y `createQueryClient` reintenta dos veces solo los errores de red y de servidor, nunca los 4xx. Las categorías no se vuelven a pedir; el resto vale 5 minutos.
- 2026-12-09: La búsqueda vive en la URL (`q`, `categoria`, `proteina=alta`, con `replace` para no llenar el historial). Cada resultado pasa la búsqueda en el estado del router, y "Volver a la búsqueda" regresa a ella; ese estado solo se acepta si apunta a `/agregar`.
- 2026-12-09: Los números se redondean con `Intl.NumberFormat('es-PE')`, que redondea la mitad hacia arriba sobre la forma decimal más corta del número (1.15 → 1.2), igual que `ROUND_HALF_UP` en la API. No hace falta una función propia; las pruebas fijan los casos de mitades.
- 2026-12-09: La línea de cada resultado pone la proteína primero ("46.4 g de proteína en 1 plato ........ 1,042 kcal"). Los datos son los del ejemplo de la sección 8.2, en otro orden, porque `LineaCarta` recorta el final con "…" y, en 360 px, una porción larga se comía la proteína.
- 2026-12-09: Desde 1280 px los filtros pasan a una columna a la derecha; debajo de ese ancho son una fila con desplazamiento horizontal. En las dos formas el orden del teclado es buscador, filtros y resultados.
- 2026-12-09: Mientras carga otra búsqueda se ven los resultados anteriores atenuados (`aria-busy`); el esqueleto solo aparece en la primera carga y después de 300 ms (`useDelayedFlag`).
- 2026-12-09: En el detalle, un id mal formado (422) se muestra igual que uno inexistente (404): "No encontramos este alimento" con "Buscar alimentos". Los demás errores usan `EstadoError` con "Reintentar".
- 2026-12-09: Las pruebas de la web usan una API de alimentos falsa (`src/test/fakeFoodsApi.ts`) que reemplaza `fetch`, y `renderApp` monta el router completo. Sin MSW ni user-event, para no sumar dependencias; `unstubGlobals` restaura `fetch` después de cada prueba. Se comprobó que fallan al quitar el estado de vuelta, la `q` de la URL, la paginación, el 422 como no encontrado, la fila de alcohol o el segundo toque de un chip.

## Pendientes y deuda técnica

Antes de la fase 1:

- Hecho el 2026-12-07: Node actualizado a 22.23.5 y React Router subido a la v8.

Más adelante:

- Migrar a una LTS más nueva de Node (24 o 26) antes de abril de 2027, cuando Node 22 deja de tener soporte. Incluye `engines`, el README y la imagen de Node del Dockerfile de la fase 6.
- Revisar TypeScript 7 cuando typescript-eslint y openapi-typescript lo soporten.
- Agregar `pytest-cov` como dependencia de desarrollo cuando haya CI; hoy la cobertura se mide con `uv run --with pytest-cov`.
- Dividir el bundle por rutas cuando las pantallas tengan contenido (Recharts en `/progreso`, fase 4). Hoy el JS inicial pesa ~115 KB gzip.
- Al cambiar de pantalla, el foco queda en el `body` y un lector de pantalla no anuncia la página nueva. Mover el foco al `h1` (o anunciar el título) desde el layout; a más tardar en la fase 6.
- Antes de la fase 6, confirmar los límites vigentes del plan gratis de Render (los de Neon ya están confirmados).
- Fase de mejoras de diseño: revisar el tono exacto del dorado (`--gold-500` y `--gold-300` en `tokens.css`).
- Fase de mejoras de diseño: en `/alimentos/:id` no queda marcado ningún ítem del menú. Debería seguir activo "Agregar", porque el detalle se abre desde la búsqueda (hoy `NavegacionPrincipal` solo marca la ruta exacta de cada `NavLink`).

## Problemas conocidos

- (vacío)
