# Instrucciones para Claude Code

Prompts listos para copiar y pegar, en el orden en que se usan. El kit también trae el comando `/fase N` (en `.claude/skills/fase/`), que hace lo mismo con menos texto; usa el que prefieras.

## Cómo se trabaja cada fase

1. Abre una terminal en la raíz del repo y ejecuta `claude`.
2. Pide la fase: `/fase 1` o pega el prompt de la fase.
3. Claude Code te muestra un plan. Léelo con calma: ¿respeta la especificación?, ¿agrega dependencias raras?, ¿entiendes cada paso? Pide cambios antes de aprobar. Si quieres que planifique sin tocar archivos, activa el modo plan con `Shift+Tab` (o `/plan`).
4. Aprueba y deja que implemente. Si se desvía, presiona `Esc` y corrígelo.
5. Verifica tú mismo los criterios de aceptación de la fase (están en la sección 13 de la especificación).
6. Revisa el diff y haz commit (puedes pedirle a Claude que lo haga con el mensaje que propuso).
7. Ejecuta `/clear` antes de la siguiente fase. La memoria del proyecto vive en `CLAUDE.md` y `docs/PROGRESO.md`, no en la conversación.

---

## Prompt 0: orientación (primera sesión, antes de escribir código)

```
Hola. Vamos a construir ArkaFood. Antes de escribir código:

1. Lee @CLAUDE.md, @docs/ESPECIFICACION.md, @docs/PROGRESO.md y @data/README_DATOS.md.
2. Revisa el formato de @data/alimentos_peru.json (solo la estructura, no hace falta leerlo entero).
3. Resúmeme en 10 líneas qué entendiste del producto y de la arquitectura.
4. Lista las ambigüedades, contradicciones o riesgos que veas en la especificación, ordenados por importancia, con tu recomendación para cada uno.

No crees ni modifiques archivos todavía.
```

Responde sus dudas. Si alguna respuesta cambia el producto, pídele que actualice la especificación y que registre la decisión en `docs/PROGRESO.md`.

---

## Fase 0: esqueleto

```
FASE 0: esqueleto del proyecto.

Lee @CLAUDE.md y, en @docs/ESPECIFICACION.md, las secciones 9, 10, 11 y la Fase 0 de la sección 13.

Quiero el monorepo funcionando de punta a punta, sin lógica de negocio:
1. docker-compose.yml con PostgreSQL 16: volumen persistente, healthcheck y un script de inicio que cree también la base arkafood_test. .env.example en la raíz.
2. apps/api con uv: FastAPI, configuración con pydantic-settings, SQLAlchemy 2 en modo síncrono con psycopg 3, Alembic inicializado sin tablas, manejadores de errores con el formato de la sección 7 y GET /api/v1/health que verifique la base de datos. ruff y pytest configurados, con un test del health.
3. apps/web: Vite + React + TypeScript, Tailwind v4, los tokens de la sección 9 como variables CSS (claro y oscuro), la fuente Archivo con @fontsource-variable/archivo, React Router con las rutas de la sección 8.1 como páginas vacías con su título, layout responsive (barra inferior en móvil, lateral desde 1024 px) y proxy de Vite de /api a http://localhost:8000. ESLint, Prettier, Vitest con un test simple y scripts npm dev, build, test, lint, typecheck y gen:api (tipos con openapi-typescript desde http://localhost:8000/openapi.json; ver @docs/FICHA_TECNICA.md, sección 7.2).
4. README.md en la raíz con los pasos para levantar todo. Si algún comando difiere de la sección "Comandos" de CLAUDE.md, actualízala.

No implementes auth ni tablas todavía. No uses kits de componentes UI.

Primero muéstrame el plan: archivos y comandos. Al terminar: corre lint, typecheck y tests de ambos proyectos, dime cómo verificar a mano los criterios de la fase, actualiza docs/PROGRESO.md y propón el mensaje de commit.
```

## Fase 1: base de alimentos y búsqueda

```
FASE 1: base de alimentos y búsqueda.

Lee @docs/PROGRESO.md, @data/README_DATOS.md y, en @docs/ESPECIFICACION.md, las secciones 5, 6 (food_categories, foods, recipe_components), 7 (endpoints de alimentos), 8.2 (Agregar y Detalle de alimento) y la Fase 1.

1. Modelos SQLAlchemy y migración de Alembic para food_categories, foods y recipe_components, con CREATE EXTENSION pg_trgm y el índice GIN trigram sobre search_text.
2. normalize_search_text en app/services/search.py, con tests (tildes, ñ, signos, espacios).
3. app/scripts/seed_foods.py cumpliendo las 7 reglas de la sección 5, con un test que corra el seed dos veces y compare conteos.
4. GET /foods/categories, GET /foods (q, category, high_protein, limit, offset) y GET /foods/{id} con components cuando es receta. Tests con la tabla de criterios de búsqueda de la sección 5.
5. Web: /agregar con buscador (espera de 250 ms), chips de categorías y resultados que muestren kcal y proteína por porción; /alimentos/:id con macros por porción y por 100 g, origen del dato y "Qué incluye este plato". Todavía no se registra nada.

No modifiques nada dentro de data/. Si ves un dato que parece incorrecto, anótalo en "Problemas conocidos" de docs/PROGRESO.md.

Plan primero. Al terminar: pruebas en verde, dime qué buscar para verificar a mano y actualiza docs/PROGRESO.md.
```

## Fase 2: cuentas, perfil y metas

```
FASE 2: cuentas, perfil y metas.

Lee @docs/PROGRESO.md y, en @docs/ESPECIFICACION.md, las secciones 4.3, 6 (users, profiles, nutrition_targets, weight_logs), 7 (auth, perfil y metas), 8.2 (Onboarding y Perfil), 10 (Seguridad) y la Fase 2.

1. Empieza por app/services/nutrition.py con TDD: primero los tests de los casos A y B con sus valores exactos, del piso, de los topes, de carbohidratos negativos y del redondeo medio hacia arriba; después la implementación.
2. Modelos y migración de users, profiles, nutrition_targets y weight_logs (el onboarding crea el primer peso).
3. Auth: registro, login con cookie httpOnly arkafood_session, /auth/token para Swagger, logout y /auth/me. Una sola dependencia get_current_user que acepte cookie o Bearer. Tests de 401 y de aislamiento entre usuarios.
4. Endpoints de perfil y metas (preview, current, personalizadas y reset) con historial por effective_from.
5. Los endpoints de alimentos pasan a requerir sesión y devuelven los globales más los del usuario.
6. Web: /registro, /login, /bienvenida (4 pasos, con vista previa de metas desde /targets/preview) y /perfil. Rutas protegidas; si el onboarding no está completo, redirige a /bienvenida.

Plan primero. Al terminar: pruebas en verde, verificación manual de los criterios de la Fase 2 y docs/PROGRESO.md actualizado.
```

## Fase 3: diario de comidas

```
FASE 3: diario de comidas.

Lee @docs/PROGRESO.md y, en @docs/ESPECIFICACION.md, las secciones 4.1, 4.2, 4.4, 4.5, 4.6, 6 (meal_entries), 7 (diario y el ejemplo de GET /diary/{date}), 8.2 (Hoy y Agregar), 8.3, 9 y la Fase 3.

1. Modelo y migración de meal_entries con snapshot de nutrientes.
2. Servicio del diario: crear por gramos o por porciones (exactamente uno de los dos), editar con reescalado del snapshot, mover de tiempo de comida o de fecha, eliminar y resumen del día sin consultas N+1. Usa el ejemplo de la sección 7 como fixture de test, con el usuario del caso A.
3. Endpoints del diario, con tests de aislamiento entre usuarios y del cambio de día a la medianoche de America/Lima.
4. Web: pantalla Hoy según 8.2 y el wireframe de 9.3 (kcal restantes como único elemento enfático, barras de macros con su valor en texto, la carta del día con puntos guía y navegación por fechas); hoja de cantidad en /agregar con porciones o gramos, vista previa en vivo y tiempo de comida sugerido por la hora; hoja de edición de registros. Actualizaciones optimistas con TanStack Query.

Plan primero. Revisa la UI a 360 px y a 1280 px, en claro y en oscuro. Al terminar: pruebas en verde, verificación manual de los criterios de la Fase 3 y docs/PROGRESO.md actualizado.
```

## Fase 4: proteína y progreso

```
FASE 4: proteína y progreso.

Lee @docs/PROGRESO.md y, en @docs/ESPECIFICACION.md, las secciones 4.4, 6 (weight_logs), 7 (pesos y estadísticas), 8.2 ("Tu proteína de hoy" y Progreso), 9 y la Fase 4.

1. Agrega al resumen del día el bloque protein: animal_g, plant_g, animal_pct, per_meal_reference_g (0.4 g/kg con el último peso), by_meal y top_foods. Tests con el ejemplo de la sección 7.
2. Endpoints de pesos, /stats/daily y /stats/summary (7 y 30 días), con tests sobre datos sembrados.
3. Web: bloque "Tu proteína de hoy" en Hoy (barra apilada animal/vegetal con porcentajes escritos, top 3 de alimentos y reparto por tiempo de comida frente a la referencia) y la pantalla /progreso con gráficos de Recharts cargados de forma diferida: peso, kcal por día frente a la meta y proteína por día frente a la meta, más promedios y cumplimiento.

Plan primero. Al terminar: pruebas en verde, verificación manual y docs/PROGRESO.md actualizado.
```

## Fase 5: productividad

```
FASE 5: productividad.

Lee @docs/PROGRESO.md y, en @docs/ESPECIFICACION.md, las secciones 6 (tablas de la fase 5), 7 (endpoints de la fase 5), 8.2 y la Fase 5. Para derivar protein_group y high_protein de los alimentos personalizados usa exactamente las reglas de @data/README_DATOS.md.

1. Alimentos personalizados: crear, editar y archivar (solo propios), con la pantalla /alimentos/nuevo y un acceso desde el estado "No encontramos...".
2. Favoritos y recientes, visibles en /agregar cuando el buscador está vacío.
3. Copiar una comida o un día completo desde otra fecha.
4. Comidas guardadas: guardar los registros de un tiempo de comida con un nombre y volver a registrarlos en un toque.
5. Porciones adicionales por alimento (food_servings) en la hoja de cantidad.

Plan primero, dividido en entregas pequeñas (una por punto, cada una con su commit). Al cerrar cada punto: pruebas en verde y docs/PROGRESO.md actualizado.
```

## Fase 6: pulido y despliegue

```
FASE 6: pulido y despliegue.

Lee @docs/PROGRESO.md y, en @docs/ESPECIFICACION.md, las secciones 9, 10, 12 y la Fase 6.

1. PWA con vite-plugin-pwa: manifest, íconos (un ícono simple con la "A" de ArkaFood en dorado --accent sobre el azul marino --primary) y service worker que guarde el shell. Sin escritura offline.
2. Tema manual (sistema, claro u oscuro) en /perfil.
3. Límite de intentos de login, exportar datos (CSV en zip) y eliminar cuenta pidiendo la contraseña.
4. Auditoría de accesibilidad y rendimiento: corrige lo que marque Lighthouse hasta llegar a 90 o más en accesibilidad y buenas prácticas, y revisa el tamaño del bundle.
5. E2E con Playwright del flujo de la sección 12.
6. Despliegue en Render + Neon según la sección 10: Dockerfile multi-etapa (Node compila la web, Python corre la API), FastAPI sirviendo el build de React con fallback a index.html sin tapar los 404 de /api, migraciones de Alembic en el arranque, despliegue automático con cada push a main y una guía docs/DESPLIEGUE.md paso a paso (crear el proyecto en Neon, el Web Service en Render, las variables de entorno y correr el seed contra Neon).

Plan primero. Nada de secretos en el repo: todo por variables de entorno.
```

---

## Prompts de apoyo

**Retomar el proyecto en una sesión nueva**

```
Retoma el proyecto: lee @CLAUDE.md y @docs/PROGRESO.md, dime en qué quedamos, qué quedó pendiente y cuál es el siguiente paso. No cambies nada todavía.
```

**Depurar un error**

```
Al [describe qué hiciste] aparece este error. Pego la salida completa:

[pega el error o el traceback]

Primero explícame la causa más probable y cómo confirmarla. No cambies código hasta que la confirmemos.
```

**Code review antes del commit**

```
Revisa los cambios sin commitear como lo haría un desarrollador senior: autorización por usuario, consultas N+1, manejo de errores, tests que faltan, accesibilidad y consistencia con docs/ESPECIFICACION.md. Lista los hallazgos por prioridad y no edites nada todavía.
```

**Aprender lo que se construyó (útil para entrevistas de prácticas)**

```
Explícame lo que construimos en la fase [N] como si lo fuera a contar en una entrevista: arquitectura, decisiones importantes y alternativas que descartamos, en menos de 300 palabras. Luego hazme 3 preguntas técnicas que me podrían hacer sobre esto y espera mis respuestas.
```

**Actualizar los datos de alimentos**

```
Corregí valores en data/alimentos_peru.csv. Corre python data/recalcular_platos.py, muéstrame qué platos cambiaron sus kcal por porción y luego vuelve a correr el seed de la API.
```

**Cambiar algo del producto**

```
Quiero cambiar [describe el cambio]. Primero actualiza docs/ESPECIFICACION.md y registra la decisión en docs/PROGRESO.md; después propón el plan de código.
```

---

## Atajos de Claude Code que vas a usar

| Atajo | Para qué |
|---|---|
| `Shift+Tab` | Cambia de modo; úsalo hasta ver el modo plan para que Claude planifique sin tocar archivos |
| `/plan` | Entra al modo plan directamente |
| `Esc` | Interrumpe a Claude si se va por otro lado |
| `@ruta/archivo` | Menciona un archivo en tu mensaje |
| `/clear` | Limpia la conversación (úsalo entre fases) |
| `/compact` | Resume la conversación cuando una sesión se alarga |
| `/context` | Muestra cuánto contexto estás usando |
| `/rewind` | Vuelve a un punto anterior de la conversación y del código |
| `/permissions` | Revisa qué comandos puede ejecutar sin preguntarte |
| `/fase N` | Comando de este kit: ejecuta la fase N con su plan, pruebas y bitácora |

Documentación oficial: https://code.claude.com/docs/en/overview
