# Bitácora de ArkaFood

Claude Code lee este archivo al inicio de cada sesión y lo actualiza al cerrar cada fase o tarea importante. Es la memoria del proyecto entre conversaciones.

## Estado por fase

| Fase | Estado | Fecha | Notas |
|---|---|---|---|
| 0. Esqueleto | completa | 2026-12-07 | API con 17 pruebas y web con 41 (incluye el contraste de la paleta), en verde. `/health`, el 503, el 404 en español, `/docs` y el proxy verificados por HTTP. Revisión visual a mano hecha (360 y 1280 px, claro y oscuro, teclado, `/login`, 404). Paleta cambiada a azul marino, blanco y dorado |
| 1. Base de alimentos | completa | 2026-12-10 | Seed idempotente (222 alimentos, 20 categorías y 277 componentes), búsqueda con los 7 criterios y detalle del lomo verificados. API con 77 pruebas y 100 % de cobertura en `app/services`; web con 81 pruebas. Pantallas Agregar y Detalle revisadas a mano (360 y 1280 px, claro y oscuro) |
| 2. Cuentas y metas | completa | 2026-12-14 | API completa: cuentas, perfil, metas y alimentos con dueño, con 176 pruebas y 99 % de cobertura en `app/services`; casos A y B verificados. Web con 154 pruebas: registro, login, bienvenida de 4 pasos, perfil y metas en Hoy, recorrida de punta a punta en Chrome contra la API real (360 y 1280 px, claro y oscuro). Revisión visual a mano aprobada |
| 3. Diario | completa | 2026-12-14 | API completa: registros con snapshot, resumen del día y borrado con deshacer, con 224 pruebas. Web con 247 pruebas: Hoy completa, hoja de cantidad, agregar desde la búsqueda y el detalle, editar, mover y eliminar. Los 4 criterios comprobados en Chrome con la API real (360 y 1280 px, claro y oscuro). Revisión visual a mano aprobada |
| 4. Proteína y progreso | completa | 2026-12-15 | API completa: pesos con su promedio de 7 días y estadísticas, con 285 pruebas y 99 % de cobertura. Web con 303 pruebas: "Tu proteína de hoy" en Hoy y Progreso con peso, kcal, proteína, promedios y cumplimiento. Recorrido en Chrome a 360 y 1280 px, en claro y oscuro, con la consola limpia. Revisión visual aprobada. JS inicial: 174 KB gzip |
| 5. Productividad | completa | 2026-12-17 | Bloque A, API: alimentos propios (crear, editar, archivar y restaurar), porciones extra, favoritos y recientes, con 355 pruebas; las de mutación detectan las 27 variantes probadas. Bloque A, web: formulario de alimento propio con vista previa y aviso de kcal, Recientes, Favoritos y Creados por ti en Agregar, porción y favorito en la hoja, y Editar, Eliminar y Deshacer en el detalle, con 363 pruebas; las de mutación detectan las 30 variantes probadas. JS inicial: 181 KB gzip. Revisión visual del bloque A aprobada el 2026-12-17. Bloque B, API: copiar un tiempo de comida o un día y comidas guardadas (guardar desde el diario, cambiar el nombre, eliminar con deshacer y registrar), con 381 pruebas y 100 % de cobertura en los módulos nuevos; las de mutación detectan 29 de 30 variantes, y la que sobrevivió mostró un paso innecesario, que se quitó. Bloque B, web: en Hoy, "Repetir el desayuno de ayer" y "Copiar todo el día de ayer" con "Deshacer", y "Guardar esta comida"; en Agregar, "Comidas guardadas" con su hoja para agregarla, cambiarle el nombre o eliminarla. Web con 391 pruebas; las de mutación detectaron 26 de 30 variantes, y las 4 restantes ya tienen su prueba. JS inicial: 183 KB gzip. En la revisión visual apareció que las hojas se cerraban al seleccionar texto y soltar fuera; se corrigió en `Hoja`, con 7 pruebas más. Revisión visual del bloque B aprobada el 2026-12-17. Criterios verificados con pruebas de punta a punta en jsdom: crear un alimento desde su etiqueta y registrar un reciente en 3 toques (Agregar, el reciente y "Agregar a desayuno"), y repetir el desayuno de ayer en un toque |
| Diseño | pendiente | | Rediseño visual completo de todas las pantallas con la skill frontend-design, entre la fase 5 y la 6. Incluye todas las mejoras anotadas como "Fase de diseño" en Pendientes y deuda técnica. Su plan se presenta para aprobación al terminar la fase 5 |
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
- 2026-12-10: El cliente web mantiene `credentials: 'same-origin'`. La especificación y la ficha despliegan un solo Web Service de Render que sirve la web y la API, así que comparten origen; la ficha decía `include` y se corrigió. Queda escrito en la sección 10 que el mismo origen es obligatorio para la sesión: `onrender.com` está en la Public Suffix List y dos servicios con subdominios distintos serían sitios distintos, sin cookie SameSite=Lax entre ellos.
- 2026-12-10: El onboarding guarda el primer peso con `PUT /profile`: `weight_kg` es opcional, se guarda como el peso de hoy y es obligatorio la primera vez. Perfil, peso y metas se guardan en una sola transacción, sin adelantar los endpoints de pesos de la fase 4.
- 2026-12-10: Metas personalizadas en enteros: kcal entre 1000 y 6000 y cada macro entre 0 y 1000 g. No se exige que los macros sumen las kcal; la pantalla muestra cuánto suman.
- 2026-12-10: El paso de la sección 4.3 que baja la grasa cuando los carbohidratos salen negativos no se alcanza con los rangos válidos del perfil (proteína hasta 2.4 g/kg y grasa hasta 35 %): cuando los carbohidratos no alcanzan, la grasa ya está en su mínimo de 0.6 g/kg. Se implementó igual, porque la spec lo pide y protege si cambian los rangos, y se prueba con una proteína de 3.0 g/kg directo en la función.
- 2026-12-10: `get_now` (en `app/deps.py`) es el único reloj de perfil y metas; las pruebas lo reemplazan para mover el día. Los JWT usan la hora real, para que fijar la fecha no los venza.
- 2026-12-10: `tzdata` se declara como dependencia: Windows no trae la base de zonas horarias y solo llegaba de rebote con psycopg.
- 2026-12-10: El login responde el mismo 401 si el correo no existe o si la contraseña no coincide, y en los dos casos calcula un hash de argon2, para que ni el mensaje ni el tiempo revelen qué correos tienen cuenta. El registro sí avisa con 409 que el correo ya existe, porque sin eso la persona no sabría qué corregir.
- 2026-12-10: Los correos se validan con `email-validator` (ya viene con FastAPI) sin consultar el DNS y con un mensaje propio, porque `EmailStr` de Pydantic responde en inglés. Se guardan en minúsculas, con un CHECK en la base.
- 2026-12-10: `JWT_SECRET` es obligatorio, exige 32 caracteres y en producción no acepta el valor de `.env.example`: es mejor que la API no arranque a que firme sesiones con una clave pública.
- 2026-12-10: Una petición con Bearer y cookie usa el Bearer, que es el explícito. Cerrar sesión borra la cookie, pero un Bearer ya emitido vale hasta que vence (7 días), porque no se guardan sesiones en la base.
- 2026-12-10: Protección CSRF: cookie SameSite=Lax y login solo con `application/json`. Una prueba confirma que un formulario de otro sitio (`text/plain`) no inicia sesión.
- 2026-12-10: Un cambio de perfil que deja las metas iguales no agrega fila al historial; varios cambios en el mismo día actualizan la fila de ese día.
- 2026-12-10: El alimento de otro usuario responde 404 y no 403, para no revelar que existe.
- 2026-12-10: Las restricciones UNIQUE llevan el nombre de todas sus columnas (`column_0_N_name`), porque con la convención anterior dos de una misma tabla podían chocar.
- 2026-12-14: Búsqueda medida otra vez con `EXPLAIN ANALYZE`, ahora con el filtro por dueño: 1.1 ms en SQL y de 5 a 8 ms en el servicio. PostgreSQL sigue prefiriendo leer la tabla completa con 222 filas.
- 2026-12-14: En `/docs`, cada ruta anuncia solo los errores que puede devolver; el 422 ya no aparece en las que no reciben datos.
- 2026-12-14: La sesión de la web es una sola consulta de TanStack Query a `/auth/me` (`src/lib/session.ts`) con tres estados: activa, sin sesión y terminada. Perfil y metas vigentes salen de ahí, y cada cambio la vuelve a pedir. Un 401 en cualquier petición solo cuenta como sesión terminada si había una activa, porque un login fallido también responde 401. Al terminar la sesión se borra el resto de la caché.
- 2026-12-14: Un solo componente protege las rutas (`RutaConAcceso`) en vez de los dos del plan: hay tres tipos de visitante (sin sesión, con sesión sin onboarding y con todo completo) y cada uno tiene su pantalla de inicio. Una dirección desconocida sin sesión también lleva a `/login`.
- 2026-12-14: La bienvenida guarda el paso en la URL (`?paso=2`) para que el botón atrás del celular vuelva al paso anterior, y las respuestas solo en memoria. Al recargar se empieza de nuevo; un paso al que le faltan respuestas anteriores lleva al primero incompleto.
- 2026-12-14: Los formularios usan React Hook Form + Zod con los mismos nombres de campo que la API, así sus errores caen junto al campo. Los números se escriben en inputs de texto con teclado numérico y aceptan coma o punto decimal ("72,5") y separador de miles ("3,280").
- 2026-12-14: Al editar los datos en Perfil, el peso solo se envía si cambió: la API lo guarda como el peso de hoy y no queremos registros que la persona no hizo.
- 2026-12-14: Al elegir otro objetivo se proponen su ritmo y su proteína sugerida; una proteína que la persona cambió a mano se respeta. Ritmos propuestos: bajar 0.5 kg y subir 0.25 kg por semana (la spec no fija cuál viene marcado).
- 2026-12-14: Los errores de formulario se marcan con ícono, negrita y borde, sin un color de error nuevo: el rojo de la paleta es el de la proteína.
- 2026-12-14: JS inicial de la web: 161 KB gzip (antes ~115), por React Hook Form y Zod; el límite de la sección 10 es 250 KB.
- 2026-12-14: Cada registro del diario guarda también `serving_g`, los gramos de su porción en ese momento. Sin eso, editar de 2 a 3 porciones usaría el tamaño actual del alimento y alteraría el historial.
- 2026-12-14: No se registra comida en fechas futuras (422 en la API). Consultar un día futuro sí responde, vacío.
- 2026-12-14: Borrado lógico en `meal_entries` (`deleted_at`): DELETE marca el registro al instante y `POST /diary/entries/{id}/restore` lo devuelve idéntico. Se descartó retrasar el borrado en el cliente, que dependía de que la página siguiera abierta, y volver a crear el registro, que recalcularía sus nutrientes con el alimento actual.
- 2026-12-14: Tocar un resultado de la búsqueda abre la hoja de cantidad y ya no el detalle, como pide la spec; al agregar, la búsqueda sigue en pantalla.
- 2026-12-14: Un cambio en el diario se muestra al instante y, si falla, se deshace solo ese cambio (`useDiaryChange`), no una copia del día completo: así dos cambios seguidos no se pisan. Las peticiones salen de una en una, para que "Deshacer" nunca llegue antes que el borrado, y al terminar la última se piden los números oficiales.
- 2026-12-14: Sin conexión, TanStack Query deja las peticiones en pausa sin avisar, y un cambio en pausa se pierde al cerrar la pestaña. Ahora fallan al instante (`networkMode: 'always'`), con su mensaje y "Reintentar".
- 2026-12-14: Como los alimentos se agregan desde otra pantalla, Hoy recuerda cómo estaba el día la última vez que se vio: al volver, el número cuenta desde ahí y las filas nuevas se resaltan.
- 2026-12-14: Hoy cambia de día a la medianoche de Lima aunque la app quede abierta, y la fecha de hoy no va en la URL: un enlace a Hoy siempre abre el día actual.
- 2026-12-14: La hoja usa `<dialog>` nativo, sin dependencias nuevas. Las pruebas usan un sustituto mínimo porque jsdom no implementa `showModal`; el foco y la tecla Escape se comprobaron en Chrome.
- 2026-12-14: JS inicial de la web: 168 KB gzip.
- 2026-12-14: Las metas no personalizadas se calculan con el promedio de los pesos de los últimos 7 días y ya no con el último peso (cambia la decisión del 2026-12-05), para que el agua de un día a otro no mueva la meta. Si no hay ningún peso en esos 7 días, se usa el último registrado: es el último que quedaba en la ventana, así que la meta no salta solo porque pase el tiempo.
- 2026-12-14: Corregir un peso fuera de los últimos 7 días no recalcula nada, aunque la ventana se haya movido desde la última vez: la meta de hoy solo cambia por un peso que cuenta para hoy. Tampoco cambian las metas de días pasados.
- 2026-12-14: El aviso de meta nueva compara solo las kcal. Si el promedio mueve la proteína 1 g y las kcal quedan igual, el aviso dice solo "Peso registrado".
- 2026-12-14: `DELETE /weights/{date}` responde 200 con la nueva meta en vez de 204, porque borrar un peso también puede cambiarla. El único peso no se puede borrar (409). No hace falta borrado lógico: volver a guardar la fecha y el valor lo deja igual.
- 2026-12-14: Los promedios y el cumplimiento cuentan solo los días con registros y no incluyen hoy, que aún no termina.
- 2026-12-14: Estadísticas medidas con `EXPLAIN ANALYZE` (73,000 registros de 20 personas): el índice parcial del diario también sirve para rangos, 0.3 ms en SQL y 6 ms en el servicio para 92 días.
- 2026-12-14: Los resultados de la búsqueda traen `animal_protein_pct`, para que un alimento recién agregado sume su parte animal al instante, sin esperar a la API.
- 2026-12-14: Gráficos con Recharts 3.11 (y `react-is`, que exige como dependencia par). Su código, unos 129 KB gzip, llega recién con el primer gráfico de Progreso. El JS inicial queda en 174 KB gzip. Si esa descarga falla, la pantalla sigue funcionando y ofrece recargar.
- 2026-12-14: Los gráficos están ocultos para los lectores de pantalla: los mismos datos están en una frase y en la tabla "Ver los datos en una tabla", que sirve a todos. La tabla también compensa el contraste de 2.08:1 de las barras doradas sobre el fondo claro.
- 2026-12-14: El eje del peso no empieza en cero, porque los cambios no se verían; el de kcal y el de proteína sí, porque son barras. Un día sin registros queda vacío y en la tabla dice "Sin registros": no es lo mismo que cero.
- 2026-12-14: Un cambio de peso espera a la API antes de mostrarse, a diferencia del diario, porque solo ella sabe si la meta cambió. El aviso llega aunque la persona ya haya salido de la pantalla.
- 2026-12-14: En Hoy, la columna del resumen solo queda fija en ventanas de 832 px de alto o más. Con el bloque de proteína es más larga, y en ventanas bajas su final quedaba oculto.
- 2026-12-15: Fase 5 en dos bloques, cada uno con su commit de API y su revisión visual: A (alimentos propios, porciones extra, favoritos y recientes) y B (copiar y comidas guardadas).
- 2026-12-15: La suma que no puede pasar de 100 g por cada 100 g es proteína + carbohidratos + grasa + alcohol, sin la fibra, porque los carbohidratos ya la incluyen (el script del dataset la resta para calcular kcal). Contarla dos veces rechazaba 12 alimentos reales de la base, como la chía (124 g) o la mantequilla de maní (101 g). A cambio, la fibra no puede superar a los carbohidratos.
- 2026-12-15: El aviso de kcal compara con 4 × proteína + 4 × (carbohidratos − fibra) + 2 × fibra + 9 × grasa + 7 × alcohol, y salta si la diferencia pasa del 15 % y además de 15 kcal por cada 100 g. Con solo el 15 %, 6 alimentos de la base avisaban (café, té, limón, pimiento…); con las dos reglas, ninguno. Es un 422 en `confirm_kcal_mismatch` y no un aviso en la respuesta, para que la API nunca guarde sin que la persona lo confirme.
- 2026-12-15: Un cero de más se detecta así: en la proteína, los carbohidratos o la grasa, por la suma de macros; en las kcal, por el tope de 900 kcal por cada 100 g; un cero de menos en las kcal, por el aviso. Las kcal solo se comparan cuando lo demás está bien, para no mostrar dos avisos por el mismo error.
- 2026-12-15: Editar un alimento propio usa `PUT /foods/{id}` con el cuerpo completo, no `PATCH`: el formulario siempre envía todo y las validaciones necesitan todos los valores juntos.
- 2026-12-15: Los alimentos propios se guardan con estado `procesado` (no se pide: ninguna pantalla lo muestra) y su nombre no se repite entre los activos de la misma persona (409), sin contar mayúsculas ni tildes.
- 2026-12-15: Las porciones extra solo existen en alimentos propios (máximo 8). Un registro hecho con una guarda su nombre y gramos en el snapshot, así que editarla o quitarla no cambia el historial.
- 2026-12-15: Recientes: alimentos distintos de los registros de los últimos 90 días, ordenados por cuándo se registraron (no por la fecha del diario), sin los archivados y con la cantidad del último registro.
- 2026-12-15: Un favorito archivado se puede quitar, pero no marcar. Desaparece de la lista de favoritos mientras esté archivado y vuelve si se restaura.
- 2026-12-15: Pantallas del bloque A dentro del sistema actual (tokens y componentes existentes), con la skill frontend-design. Lo único propio es la vista previa del formulario, "Así se verá en tu búsqueda": el alimento como una línea de la carta, igual que en los resultados, que cambia mientras se copia la etiqueta.
- 2026-12-15: Con el buscador vacío, Agregar muestra Recientes, Favoritos y Creados por ti (5 de cada una y "Ver los N" para el resto) y luego "Todos los alimentos". Se ocultan al escribir o al elegir un filtro. Son atajos: si fallan, el catálogo sigue ahí, sin un error propio.
- 2026-12-15: Un reciente abre la hoja con la cantidad de la última vez, en la misma porción. Si esa porción ya no existe o cambió sus gramos, propone los mismos gramos.
- 2026-12-15: Al crear un alimento desde Agregar, se vuelve a la misma búsqueda con su hoja de cantidad abierta: así "Mi whey" se crea y se registra sin buscarlo de nuevo. El formulario se reemplaza en el historial para que "atrás" no lo vuelva a abrir.
- 2026-12-15: Al editar, la etiqueta se muestra por 100 g, que es como se guarda: convertirla a la porción la redondearía dos veces. El selector "Por porción / Por 100 g" no convierte los números, solo dice qué son.
- 2026-12-15: La estrella de favorito cambia al instante y vuelve atrás si la API falla. Las peticiones van en cola para que dos toques seguidos lleguen en orden. Eliminar un alimento propio vuelve a la búsqueda con "Deshacer"; como esas acciones pueden terminar con la pantalla cerrada, son promesas simples y no mutaciones atadas a un componente.
- 2026-12-15: La marca "Alto en proteína" de la vista previa repite la regla del dataset en el frontend; es solo una vista previa y la API decide al guardar. La API también decide la suma de macros y el aviso de kcal: el formulario solo revisa cada campo por separado.
- 2026-12-17: Se agrega una fase de diseño entre la 5 y la 6: rediseño visual completo de todas las pantallas con la skill frontend-design, que recoge las mejoras de diseño anotadas hasta ahora. Hasta entonces, las pantallas nuevas siguen el sistema actual (tokens y componentes existentes). Su plan se presenta al terminar el bloque B, antes de seguir.
- 2026-12-17: Una comida guardada se crea desde un tiempo de comida del diario (`{name, date, meal}`) y no con una lista de alimentos: es el único flujo de la web, y así la API no tiene que confiar en nombres y gramos de porción enviados por el cliente.
- 2026-12-17: Eliminar una comida guardada es un borrado lógico con `restore`, como los registros del diario, para que "Deshacer" la devuelva igual. Por eso `saved_meals` suma `deleted_at` y `updated_at` a lo que decía la sección 6.
- 2026-12-17: Guardar un tiempo de comida sin alimentos disponibles da 404, como copiar sin registros. Registrar una comida guardada cuyos alimentos están todos archivados da 409: la comida existe, pero hoy no se puede registrar.
- 2026-12-17: Las comidas guardadas se listan por nombre, sin contar mayúsculas ni tildes, y el nombre admite hasta 60 caracteres.
- 2026-12-17: El dataset asigna el grupo de proteína con el `proteina_animal_pct` entero que guarda, y no con el valor sin redondear, para que cada fila cumpla la misma regla que la API. Solo cambió `aji_gallina` (79.6 %, guardado como 80 %), de "mixta" a "animal"; el pan con chicharrón y el pan con pollo (79.4 %) siguen como "mixta". La prueba que lo tenía como excepción ya no admite ninguna.
- 2026-12-17: El botón de Hoy dice "Guardar esta comida" y no "Guardar como comida frecuente", como decía el plan: así la acción, el aviso ("Comida guardada") y la sección de Agregar ("Comidas guardadas") usan la misma palabra. No se ofrece mientras la comida tiene registros que la API aún no confirma, porque la comida guardada sale de lo que la API tiene.
- 2026-12-17: Copiar se ve al instante, como agregar. "Deshacer" espera los ids que crea la API y elimina las copias una por una, sin un endpoint nuevo. Para ofrecer la copia, Hoy pide también el día anterior; comparte la caché con ese día.
- 2026-12-17: Registrar una comida guardada no se muestra antes de tiempo: la hoja espera la respuesta ("Agregando…") porque necesita saber qué alimentos archivados quedaron fuera para decirlo en el aviso.
- 2026-12-17: En Agregar, "Comidas guardadas" va después de Recientes y antes de Favoritos y Creados por ti.
- 2026-12-17: Una hoja se cierra con un clic en el fondo solo si la pulsación también empezó en el fondo. Seleccionar texto en un campo y soltar fuera manda el clic al `<dialog>`, y antes eso la cerraba. Se arregló en `Hoja`, así que vale para todas las hojas.

## Pendientes y deuda técnica

Antes de la fase 1:

- Hecho el 2026-12-07: Node actualizado a 22.23.5 y React Router subido a la v8.

Más adelante:

- A más tardar en la fase 6: limitar los intentos de login por IP y por correo (sección 10: 5 por minuto), para frenar ataques de fuerza bruta. Detrás del proxy de Render hace falta `FORWARDED_ALLOW_IPS` para ver la IP real.
- Fase 6: limpiar periódicamente los registros del diario con `deleted_at` antiguo (por ejemplo, de más de 30 días). Hoy se quedan en la tabla para siempre.
- Migrar a una LTS más nueva de Node (24 o 26) antes de abril de 2027, cuando Node 22 deja de tener soporte. Incluye `engines`, el README y la imagen de Node del Dockerfile de la fase 6.
- Revisar TypeScript 7 cuando typescript-eslint y openapi-typescript lo soporten.
- Agregar `pytest-cov` como dependencia de desarrollo cuando haya CI; hoy la cobertura se mide con `uv run --with pytest-cov`.
- Dividir el bundle por rutas. Recharts ya se carga aparte, pero el resto va en un solo archivo: el JS inicial pesa 183 KB gzip (fase 5) y Vite avisa que pasa de 500 KB sin comprimir.
- Al cambiar de pantalla, el foco queda en el `body` y un lector de pantalla no anuncia la página nueva. Mover el foco al `h1` (o anunciar el título) desde el layout; a más tardar en la fase 6.
- Antes de la fase 6, confirmar los límites vigentes del plan gratis de Render (los de Neon ya están confirmados).
- Fase de diseño: revisar el tono exacto del dorado (`--gold-500` y `--gold-300` en `tokens.css`).
- Fase de diseño: revisar el color de la proteína (`--protein`, hoy rojo rocoto) para que los errores de formulario puedan volver a usar rojo, que es la convención que la gente reconoce. Hoy se marcan con ícono, negrita y borde (`MensajeError`, `CampoTexto`, `GrupoOpciones`).
- Fase de diseño: cuando se supera una meta (calorías o un macro), la barra solo se llena, así que 181 de 81 g se ve igual que llegar justo. El exceso debería verse distinto, por ejemplo con la parte excedida en otro tono (`BarraProgreso`, usada en `ResumenDia` y `FilaMacro`), sin caer en el rojo alarmista que descarta la sección 4.4.
- Fase de diseño: en `/alimentos/:id` no queda marcado ningún ítem del menú. Debería seguir activo "Agregar", porque el detalle se abre desde la búsqueda (hoy `NavegacionPrincipal` solo marca la ruta exacta de cada `NavLink`).
- Fase de diseño: los enlaces de texto como "Ver detalle" usan el mismo dorado que los estados seleccionados y parecen una opción ya marcada. Deben verse como una acción, por ejemplo con una flecha o en otro tono (`textButton` en `components/buttonStyles.ts`, usado en la hoja de cantidad, Agregar, las listas de atajos y otras pantallas).
- Fase de diseño: en la hoja de cantidad de un alimento propio, agregar un acceso directo "Editar" sin pasar por el detalle (`HojaAgregar`, junto a "Ver detalle" y el favorito).

## Problemas conocidos

- (vacío)
