# ArkaFood: especificación funcional y técnica

Versión 0.2 (2026-12-05). Este documento es la fuente de verdad del producto. Si algo cambia, se actualiza aquí primero y se registra en `docs/PROGRESO.md`.

---

## 1. Visión

ArkaFood es una web app para registrar lo que comes en el día a día peruano y ver, en segundos, tres cosas: cuántas calorías te quedan, cómo vas con tus macros y de dónde viene tu proteína.

Lo que la hace distinta:

- Base de alimentos y platos peruanos (menú, comida al paso, desayunos, bebidas) con una búsqueda que entiende cómo escribimos: sin tildes, con errores leves y con sinónimos ("cebiche", "chela", "aguacate").
- Tiempos de comida peruanos: desayuno, media mañana, almuerzo, lonche y cena.
- Foco en proteína para quienes entrenan: proteína animal vs vegetal, alimentos que más aportan y reparto por comida.

Plataforma: web responsive mobile-first, luego PWA instalable (fase 6) y, a futuro, una app Flutter que consuma la misma API. Por eso la API es independiente del frontend desde el día 1.

## 2. Alcance

**MVP (fases 0–4):** cuentas, onboarding con metas, base de alimentos con búsqueda, diario por tiempos de comida, resumen diario con desglose de proteína, registro de peso y gráficos de progreso.

**Post-MVP (fases 5–6):** alimentos personalizados, favoritos y recientes, copiar comidas, comidas guardadas, porciones adicionales, PWA, tema manual, exportar datos, eliminar cuenta y despliegue.

**Fuera de alcance por ahora:** app nativa, escáner de código de barras, registro por foto, micronutrientes, integración con relojes, funciones sociales y cualquier recomendación médica o plan de dieta.

## 3. Historias de usuario

| ID | Como usuario quiero... | Fase |
|---|---|---|
| HU-01 | crear una cuenta con correo y contraseña, iniciar y cerrar sesión | 2 |
| HU-02 | ingresar mis datos y recibir metas de kcal y macros que pueda ajustar | 2 |
| HU-03 | buscar alimentos y platos peruanos escribiendo como hablo | 1 |
| HU-04 | ver el detalle de un alimento: porción típica, macros y, si es un plato, qué incluye | 1 |
| HU-05 | registrar un alimento en un tiempo de comida, por porciones o por gramos | 3 |
| HU-06 | editar la cantidad, mover a otro tiempo de comida o eliminar un registro | 3 |
| HU-07 | ver cuántas kcal me quedan y cómo voy con proteína, carbohidratos, grasa y fibra | 3 |
| HU-08 | moverme a días anteriores y siguientes | 3 |
| HU-09 | ver de dónde viene mi proteína: animal vs vegetal, qué alimentos aportaron más y cuánto comí en cada comida | 4 |
| HU-10 | registrar mi peso y ver su tendencia | 4 |
| HU-11 | ver promedios y cumplimiento de metas en 7 y 30 días | 4 |
| HU-12 | crear alimentos propios (por ejemplo, la whey de mi marca) | 5 |
| HU-13 | tener a mano recientes y favoritos, copiar una comida de otro día y guardar comidas frecuentes | 5 |
| HU-14 | instalar la app en mi celular y elegir tema claro u oscuro | 6 |
| HU-15 | exportar mis datos y eliminar mi cuenta | 6 |

---

## 4. Reglas de negocio y cálculos

Toda la lógica de esta sección vive en funciones puras del backend (`app/services/nutrition.py`) con tests que usan los ejemplos de 4.3. El frontend solo previsualiza.

Las funciones que dependen de la fecha (edad, meta vigente) reciben `today` como parámetro y nunca leen el reloj, para que los tests fijen el día (los casos de 4.3 usan hoy = 2026-09-24).

### 4.1 Unidades y redondeo

- Los alimentos guardan nutrientes por 100 g. Los registros guardan cantidad en gramos (mayor que 0 y hasta 5000). En bebidas, 1 ml ≈ 1 g.
- Los cálculos usan `Decimal` y se guardan en `NUMERIC` con precisión suficiente para que el redondeo no se acumule: el snapshot de nutrientes con 4 decimales y la cantidad con 1 decimal (ver 4.2).
- La API responde números JSON, nunca texto, con precisión fija: nutrientes de cada registro con 2 decimales; totales, restantes y proteína por origen o por tiempo de comida con 1 decimal (se suman los valores guardados y se redondea al final); porcentajes enteros; `quantity_g` con 1 decimal y `servings` con 2.
- La interfaz redondea al mostrar: kcal enteras, macros con 1 decimal, porcentajes enteros.
- Metas: kcal redondeadas a la decena y macros a gramos enteros.
- Todo redondeo usa **medio hacia arriba** (`Decimal` con `ROUND_HALF_UP`), no el redondeo bancario de `round()` de Python.

### 4.2 Nutrientes de un registro (snapshot)

```
factor            = cantidad_g / 100
nutriente         = nutriente_por_100g × factor        (kcal, proteína, carbohidratos, grasa, fibra, alcohol)
proteina_animal_g = proteina × proteina_animal_pct / 100
```

- Si el usuario registra por porciones: `cantidad_g = redondear(porciones × porcion_g, 1 decimal)`. Se guardan también `servings`, `serving_label` y `serving_g` (los gramos de la porción en ese momento) para mostrarlo tal cual ("Pan francés × 2") y para que pasar de 2 a 3 porciones use siempre el mismo tamaño, aunque luego cambie en el alimento.
- El snapshot se calcula siempre desde la cantidad ya redondeada: 0.25 × 22.5 g = 5.625 g se guarda como 5.6 g y los nutrientes salen de 5.6 g.
- El snapshot no cambia si luego se edita el alimento. Si el usuario edita la cantidad del registro, el snapshot se reescala: `nuevo = snapshot × cantidad_nueva / cantidad_anterior`, redondeado a 4 decimales.
- Ejemplo: 2 panes franceses = 60 g → 293 × 0.6 = 175.8 kcal (se muestra 176) y 5.9 g de proteína.

### 4.3 Metas diarias

**Edad:** años cumplidos a la fecha de hoy en la zona horaria del usuario.

**Tasa metabólica basal (Mifflin-St Jeor):**

```
masculino: TMB = 10 × peso_kg + 6.25 × talla_cm − 5 × edad + 5
femenino:  TMB = 10 × peso_kg + 6.25 × talla_cm − 5 × edad − 161
```

El campo se presenta como "sexo para el cálculo" y solo se usa en esta fórmula.

**Gasto energético total:** `GET = TMB × factor`

| Valor | Texto en la app | Factor |
|---|---|---|
| `sedentary` | Poco o nada de ejercicio | 1.2 |
| `light` | Ejercicio 1 a 3 días por semana | 1.375 |
| `moderate` | Ejercicio 3 a 5 días por semana | 1.55 |
| `high` | Ejercicio intenso 6 o 7 días por semana | 1.725 |
| `very_high` | Doble sesión o trabajo físico pesado | 1.9 |

**Objetivo y ritmo** (1 kg ≈ 7700 kcal, o sea 1100 kcal diarias por cada kg semanal):

| Objetivo | Ritmos (kg/semana) | Ajuste diario | Tope |
|---|---|---|---|
| `lose` | 0.25, 0.5, 0.75 | −ritmo × 1100 | déficit máximo 25 % del GET |
| `maintain` | 0 | 0 | — |
| `gain` | 0.25, 0.5 | +ritmo × 1100 | superávit máximo 15 % del GET |

**Meta de kcal:** `redondear_a_10(max(GET + ajuste, min(piso, GET)))`, con piso de seguridad de 1500 kcal (masculino) y 1200 kcal (femenino). El piso solo limita el déficit: nunca sube la meta por encima del GET, así que si el GET es menor que el piso, la meta queda en el GET. Si el piso cambia el resultado (`GET + ajuste < min(piso, GET)`), la respuesta incluye `floor_applied: true` y la UI lo explica en una línea.

**Peso para las metas:** `peso_kg` es el promedio de los pesos registrados en los 7 días que terminan en la fecha de la meta, esa fecha incluida, y no el último peso suelto. Así las fluctuaciones diarias de agua no hacen saltar la meta todos los días.

- Con un solo peso en esa ventana, se usa ese.
- Sin ninguno (por ejemplo, si editas tu perfil un mes después de pesarte), se usa el último peso registrado.
- El promedio no se redondea antes de calcular; solo se redondean las metas.

Vale para toda meta no personalizada: al guardar el perfil, al cambiar un peso y al volver a las metas sugeridas.

**Macros:**

- Proteína: g/kg del peso para las metas. Por defecto `lose` 2.0, `maintain` 1.6, `gain` 1.8. Editable entre 1.2 y 2.4.
- Grasa: 25 % de las kcal por defecto (editable entre 20 y 35 %), con mínimo de 0.6 g/kg.
- Carbohidratos: el resto, `round((kcal − 4 × proteína − 9 × grasa) / 4)`. Si sale negativo, baja la grasa a su mínimo y recalcula; si sigue negativo, carbohidratos = 0 y la respuesta incluye `warning: "targets_inconsistent"`.
- Fibra (referencia): `round(14 × kcal / 1000)`.

**Metas personalizadas:** el usuario puede fijar kcal y macros a mano (`is_custom = true`), en enteros: kcal entre 1000 y 6000 y cada macro entre 0 y 1000 g. No se exige que los macros sumen las kcal; la UI muestra cuánto suman. La fibra se calcula con la fórmula de arriba desde las kcal elegidas y `floor_applied` es `false`. Mientras sean personalizadas, cambiar el perfil no las recalcula; la UI ofrece "Volver a las metas sugeridas".

**Cambio de peso:** al registrar, corregir o borrar un peso que cuenta para la meta de hoy (está en los últimos 7 días o es el último registrado), las metas que no son personalizadas se recalculan y se guardan desde hoy. Cambiar un peso más antiguo no las toca, y las metas de días pasados nunca cambian. La app avisa "Tu meta ahora es 3,290 kcal" solo si las kcal de la meta cambiaron.

Ejemplo con el caso A (75 kg y 3280 kcal): 74.4 kg sueltos darían 3270 kcal y 75.7 kg, 3300; pero una semana que fluctúa entre 74.4 y 75.7 kg promedia 75 kg y la meta sigue en 3280 kcal.

**Historial de metas:** cada cambio crea una fila con `effective_from` = hoy (o actualiza la de hoy si ya existe). Cada día se compara con la meta vigente en esa fecha: la última con `effective_from <= fecha`. Si no hay ninguna (días anteriores a la primera meta), se usa la meta más antigua.

**Casos de prueba obligatorios** (hoy = 2026-09-24):

Caso A. Masculino, nacido el 2005-03-10 (21 años), 175 cm, 75 kg, `high`, `gain` 0.25, proteína 1.8 g/kg, grasa 25 %.

- TMB = 1743.75; GET = 3007.97; ajuste = +275 (el tope de 451.2 no aplica).
- kcal = 3280; proteína = 135 g; grasa = 91 g; carbohidratos = round(1921 / 4) = 480 g; fibra = 46 g; `floor_applied = false`.

Caso B. Femenino, nacida el 1996-01-15 (30 años), 158 cm, 52 kg, `sedentary`, `lose` 0.5, proteína 2.0 g/kg, grasa 25 %.

- TMB = 1196.5; GET = 1435.8; ajuste deseado −550, limitado por el tope a −358.95; GET + ajuste = 1076.85 → 1080.
- Se aplica el piso: kcal = 1200 y `floor_applied = true`.
- proteína = 104 g; grasa = 33 g (mínimo 31.2 g, se cumple); carbohidratos = round(487 / 4) = 122 g; fibra = 17 g.

### 4.4 Resumen del día

- Totales: suma de los snapshots del día. Restante: meta − consumido (puede ser negativo).
- Si te pasas, el texto es neutro: "Te pasaste por 180 kcal". Nada de rojo alarmista ni mensajes de culpa.
- Proteína por origen: `animal_g = Σ proteina_animal_g`, `plant_g = proteína total − animal_g`, porcentajes sobre la proteína total.
- Top 5 alimentos por proteína del día (sumando registros del mismo alimento).
- Proteína por tiempo de comida, con una referencia orientativa de 0.4 g/kg por comida principal (75 kg → 30 g). Es informativa, no una meta.
- Fibra y alcohol se muestran solo si son mayores que 0.

### 4.5 Día y zona horaria

- `profiles.timezone` (IANA, por defecto `America/Lima`). "Hoy" se calcula con esa zona; el backend nunca decide el día con la fecha UTC del servidor.
- Las fechas del diario viajan como `YYYY-MM-DD`.
- No se registra comida en fechas futuras: la API responde 422 y la web no deja avanzar más allá de hoy. El diario es lo que comiste, y así los promedios no mezclan días que no llegan.

### 4.6 Tiempos de comida

| Valor en la API | Etiqueta | Orden | Sugerido si la hora local es |
|---|---|---|---|
| `breakfast` | Desayuno | 1 | antes de 10:30 |
| `mid_morning` | Media mañana | 2 | 10:30 a 12:29 |
| `lunch` | Almuerzo | 3 | 12:30 a 15:59 |
| `afternoon_snack` | Lonche | 4 | 16:00 a 18:59 |
| `dinner` | Cena | 5 | desde las 19:00 |

### 4.7 Copiar y comidas guardadas (fase 5)

- **Copiar** repite los registros de otro día tal cual, con su snapshot, aunque el alimento se haya editado o archivado: es lo que se comió. Cada registro va a su mismo tiempo de comida y en el mismo orden. Se copia un tiempo de comida o el día entero, a una fecha que no sea futura ni la misma.
- **Una comida guardada** sale de un tiempo de comida del diario y guarda cada alimento con su cantidad tal como se escribió ("2 × 1 unidad", no "60 g"). Los alimentos archivados no se guardan.
- **Registrar una comida guardada** crea un registro por alimento con los valores actuales del alimento (como registrarlo a mano) y la cantidad guardada. Los archivados no se agregan y la respuesta dice cuáles quedaron fuera; si no queda ninguno, 409. Sus totales también se calculan con los valores actuales y sin los archivados.
- El nombre no puede repetirse entre tus comidas guardadas, sin contar mayúsculas ni tildes (409). Eliminar una la marca como borrada y "Deshacer" la restaura, igual que un registro del diario.

---

## 5. Base de alimentos y seed

Los archivos están en `data/` (ver `data/README_DATOS.md`). El seed lee `data/alimentos_peru.json`; la ruta se configura con `FOODS_DATA_PATH`. Si es relativa, se resuelve contra la carpeta `apps/api` y no contra el directorio desde el que se corre el comando.

**Mapeo JSON → modelo:**

| JSON (`alimentos[]`) | Columna en `foods` |
|---|---|
| `id` | `slug` |
| `nombre` | `name` |
| `categoria` | `category_id` |
| `estado` | `state` |
| `kcal` | `kcal` |
| `proteina_g`, `carbohidratos_g`, `grasa_g`, `fibra_g`, `alcohol_g` | `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `alcohol_g` |
| `porcion_desc`, `porcion_g` | `serving_label`, `serving_g` |
| `proteina_animal_pct` | `animal_protein_pct` |
| `grupo_proteina` | `protein_group` |
| `alto_en_proteina` | `high_protein` |
| `alias` | `aliases` |
| `origen_dato` | `data_origin` |
| `notas` | `notes` |

`categorias[]` va a `food_categories` y `recetas[]` a `recipe_components` (resolviendo slugs a ids).

**Reglas del seed** (`app/scripts/seed_foods.py`):

1. Idempotente: upsert por `slug`. Correrlo dos veces deja los mismos conteos.
2. Solo toca alimentos globales (`owner_id IS NULL`). Nunca modifica alimentos de usuarios ni registros del diario.
3. Reemplaza los componentes de cada receta dentro de una transacción.
4. Calcula `search_text` (ver abajo).
5. Valida rangos (kcal de 0 a 900, macros ≥ 0) y, si algo falla, no aplica nada.
6. Los alimentos globales que ya no estén en el JSON se marcan `is_archived = true`; no se borran porque puede haber registros que los usen.
7. Al final imprime un resumen: insertados, actualizados, sin cambios y archivados. La salida se fuerza a UTF-8 para que las tildes se vean bien en la consola de Windows.

**Búsqueda:**

- `search_text` = normalizar(nombre + alias). Normalizar: minúsculas, sin tildes ni diéresis (NFKD y quitar marcas combinantes, así la ñ queda como n), sin signos y con espacios colapsados.
- La consulta del usuario se normaliza igual.
- Índice GIN con `gin_trgm_ops` sobre `search_text` (extensión `pg_trgm`).
- Coincide si `search_text` contiene la consulta o si `word_similarity(consulta, search_text)` ≥ 0.4 (operador `<%`). Ese operador compara contra el parámetro `pg_trgm.word_similarity_threshold`, que vale 0.6 por defecto, así que la búsqueda ejecuta `SET LOCAL pg_trgm.word_similarity_threshold = 0.4` dentro de su transacción.
- Orden: primero los que empiezan con la consulta, luego los que tienen una palabra que empieza con ella, luego mayor `word_similarity`, luego el orden de categoría y por último el nombre.
- Paginación con `limit` (máximo 50) y `offset`. Solo alimentos no archivados, globales o del propio usuario.

**Criterios de aceptación de la búsqueda:**

| Consulta | Debe aparecer entre los primeros 3 |
|---|---|
| `aji de gallina` | Ají de gallina con arroz y papa |
| `chaufa` | Arroz chaufa de pollo |
| `aguacate` | Palta |
| `cebiche` | los dos ceviches |
| `chela` | Cerveza rubia |
| `lomo zaltado` | Lomo saltado con arroz y papas fritas |
| `pan frances` | Pan francés |

**Alimentos propios** (fase 5). Se crean con los datos de su etiqueta y solo los ve su dueño.

- Se piden nombre, categoría, porción típica (nombre y gramos), kcal, proteína, carbohidratos totales (con la fibra incluida), grasa, fibra y alcohol opcionales, el % de proteína animal (Animal = 100, Vegetal = 0, Mixta = el valor elegido) y hasta 8 porciones extra con nombres distintos entre sí y de la típica.
- La etiqueta puede venir por porción o por 100 g. Se guarda por 100 g, con la precisión de las columnas: kcal con 1 decimal y el resto con 2.
- Validaciones por cada 100 g, con el mensaje junto a su campo (422):
  - proteína + carbohidratos + grasa + alcohol ≤ 100 g. La fibra no se suma porque ya está dentro de los carbohidratos (así vienen el dataset y las etiquetas peruanas); en cambio, la fibra no puede superar a los carbohidratos;
  - kcal ≤ 900, como en la tabla.
- Si lo anterior está bien, las kcal se comparan con las esperadas: 4 × proteína + 4 × (carbohidratos − fibra) + 2 × fibra + 9 × grasa + 7 × alcohol. Si difieren más de un 15 % y además más de 15 kcal por cada 100 g, la API responde 422 con `details.confirm_kcal_mismatch` = "Las calorías no cuadran con los macros. Revisa la etiqueta." y la web ofrece "Guardar de todas formas", que reenvía con `confirm_kcal_mismatch: true`. El mínimo de 15 kcal evita el aviso en verduras y bebidas de casi 0 kcal; con ambas reglas, ningún alimento del dataset lo dispara.
- Se derivan `protein_group` y `high_protein` con las reglas de `data/README_DATOS.md`; `data_origin` es `usuario` y `state`, `procesado` (no se pide: ninguna pantalla lo muestra).
- El nombre no puede repetirse entre tus alimentos activos, sin contar mayúsculas ni tildes (409). Sí puede llamarse igual que un alimento de la base.
- Editar reemplaza el alimento completo; el diario no cambia porque cada registro guarda su snapshot. Eliminar lo archiva y "Deshacer" lo restaura (409 si mientras tanto creaste otro con el mismo nombre).
- Los alimentos de la base no se editan ni se eliminan (403).

---

## 6. Modelo de datos (PostgreSQL)

Convenciones: ids `uuid`; `created_at` y `updated_at` en `timestamptz` (UTC); nutrientes en `numeric`; enumeraciones como `text` con `CHECK` (más fáciles de migrar que los `ENUM` nativos).

**users**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `email` | text UNIQUE | guardado en minúsculas |
| `password_hash` | text | argon2 |
| `display_name` | text | |
| `created_at`, `updated_at` | timestamptz | |

**profiles** (1 a 1 con users)

| Columna | Tipo | Notas |
|---|---|---|
| `user_id` | uuid PK, FK users ON DELETE CASCADE | |
| `sex` | text | `male`, `female` |
| `birth_date` | date | edad entre 14 y 100 años |
| `height_cm` | numeric(5,1) | 100 a 250 |
| `activity_level` | text | `sedentary`, `light`, `moderate`, `high`, `very_high` |
| `goal` | text | `lose`, `maintain`, `gain` |
| `goal_rate_kg_week` | numeric(3,2) | según 4.3 |
| `protein_g_per_kg` | numeric(3,1) | 1.2 a 2.4 |
| `fat_pct` | numeric(4,1) | 20 a 35 |
| `timezone` | text | por defecto `America/Lima` |
| `onboarding_completed_at` | timestamptz NULL | |
| `updated_at` | timestamptz | |

**nutrition_targets**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK | |
| `effective_from` | date | UNIQUE (`user_id`, `effective_from`) |
| `kcal`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g` | integer | |
| `is_custom` | boolean | |
| `floor_applied` | boolean | |
| `created_at` | timestamptz | |

**weight_logs**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK | |
| `date` | date | UNIQUE (`user_id`, `date`) |
| `weight_kg` | numeric(5,2) | 25 a 350 |
| `created_at`, `updated_at` | timestamptz | |

El peso "actual" es el último registro; las metas usan el promedio de 7 días (4.3). El onboarding crea el primero con `PUT /profile` (campo `weight_kg`), por eso la tabla se crea en la fase 2; la fase 4 agrega sus endpoints y la pantalla de progreso.

**food_categories**

| Columna | Tipo |
|---|---|
| `id` | text PK (slug) |
| `name` | text |
| `sort_order` | integer |

**foods**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `slug` | text UNIQUE NULL | solo alimentos del dataset |
| `owner_id` | uuid NULL, FK users ON DELETE CASCADE | NULL = global. Se agrega en la migración de la fase 2, cuando ya existe `users` |
| `name` | text | |
| `category_id` | text FK food_categories | |
| `state` | text | `crudo`, `cocido`, `frito`, `preparado`, `fresco`, `procesado`, `bebida` |
| `kcal` | numeric(6,1) | por 100 g |
| `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `alcohol_g` | numeric(6,2) | por 100 g |
| `serving_label` | text | |
| `serving_g` | numeric(7,1) | |
| `animal_protein_pct` | smallint | 0 a 100 |
| `protein_group` | text NULL | `animal`, `vegetal`, `mixta` |
| `high_protein` | boolean | |
| `aliases` | text[] | por defecto `{}` |
| `data_origin` | text | `referencia`, `estimado`, `receta`, `usuario` |
| `notes` | text NULL | |
| `search_text` | text | índice GIN trigram |
| `is_archived` | boolean | por defecto false |
| `created_at`, `updated_at` | timestamptz | |

Índices adicionales: `category_id`, `owner_id`. Para alimentos creados por usuarios, `protein_group` y `high_protein` se derivan en el backend con las mismas reglas del dataset (ver `data/README_DATOS.md`).

**recipe_components**

| Columna | Tipo | Notas |
|---|---|---|
| `recipe_id` | uuid FK foods ON DELETE CASCADE | |
| `position` | smallint | PK (`recipe_id`, `position`) |
| `component_id` | uuid FK foods | |
| `grams` | numeric(7,1) | |

**meal_entries**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK ON DELETE CASCADE | índice parcial (`user_id`, `date`) |
| `date` | date | fecha local |
| `meal` | text | `breakfast`, `mid_morning`, `lunch`, `afternoon_snack`, `dinner` |
| `food_id` | uuid FK foods (NO ACTION) | Protege igual que RESTRICT, pero se verifica al final de la sentencia: así el borrado en cascada de una cuenta no falla según el orden en que se borren `foods` y `meal_entries` |
| `food_name` | text | snapshot del nombre |
| `quantity_g` | numeric(7,1) | mayor que 0 y hasta 5000; por porciones se redondea a 1 decimal (4.2) |
| `servings` | numeric(5,2) NULL | NULL si se registró por gramos |
| `serving_label`, `serving_g` | text, numeric(7,1) | snapshot de la porción; se guardan siempre, para poder pasar de gramos a porciones al editar |
| `kcal`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `alcohol_g`, `animal_protein_g` | numeric(10,4) | snapshot; 4 decimales para que el reescalado no acumule redondeo |
| `deleted_at` | timestamptz NULL | borrado lógico: con valor, el registro no cuenta en el resumen ni en ninguna consulta |
| `created_at`, `updated_at` | timestamptz | |

El índice (`user_id`, `date`) de `meal_entries` es parcial (`WHERE deleted_at IS NULL`), porque todas las consultas del diario excluyen los registros borrados.

**Fase 5:**

- `food_servings` (`id`, `food_id` FK foods ON DELETE CASCADE, `label`, `grams` numeric(7,1) > 0, `position`; único `food_id` + `position`): porciones extra como "1 cucharada" o "1 taza". Solo los alimentos propios las tienen. Un registro hecho con una de ellas guarda su nombre y gramos en el snapshot.
- `food_favorites` (`user_id`, `food_id`, `created_at`; PK compuesta, ambas FK ON DELETE CASCADE).
- `saved_meals` (`id`, `user_id` FK users ON DELETE CASCADE, `name`, `deleted_at` para el borrado con deshacer, `created_at`, `updated_at`) y `saved_meal_items` (PK `saved_meal_id` + `position`, `food_id` FK foods, `quantity_g`, `servings`, `serving_label`, `serving_g`): cada ítem guarda la cantidad tal como se escribió (4.7).

---

## 7. API REST

Base `/api/v1`, JSON. Autenticación por cookie httpOnly `arkafood_session` (web) o header `Authorization: Bearer <token>` (Swagger en `/docs` y la futura app móvil). Una sola dependencia `get_current_user` acepta ambas.

**Formato de error** (todas las respuestas de error, incluidas las de validación):

```json
{ "error": { "code": "not_found", "message": "No encontramos ese alimento.", "details": null } }
```

Códigos: `validation_error` (422, con `details` por campo), `unauthorized` (401), `forbidden` (403), `not_found` (404), `method_not_allowed` (405), `conflict` (409), `rate_limited` (429) e `internal_error` (500). Los mensajes van en español, listos para mostrarse. Un recurso de otro usuario responde 404, para no revelar que existe.

**Números:** los esquemas de respuesta exponen `float`, no `Decimal`, porque Pydantic v2 serializa `Decimal` como texto (`"175.8"`). Así el JSON trae números y openapi-typescript genera `number`. La precisión de cada campo sigue 4.1.

### Endpoints

| Método | Ruta | Sesión | Descripción | Fase |
|---|---|---|---|---|
| GET | `/health` | no | 200 `{"status": "ok", "database": "ok"}`; si la BD no responde, 503 `{"status": "error", "database": "error"}` (mismo formato, sin el sobre de error) | 0 |
| GET | `/foods/categories` | no → sí | Categorías ordenadas | 1 |
| GET | `/foods?q=&category=&high_protein=&limit=20&offset=0` | no → sí | `{items, total, limit, offset}`. Desde la fase 5, cada alimento trae `is_favorite` y `extra_servings`, y se puede filtrar con `favorite=true` o `mine=true`. Desde la fase de diseño trae también `data_origin`, para ofrecer "Editar" en los alimentos propios | 1 |
| GET | `/foods/{id}` | no → sí | Detalle; incluye `components` si es receta | 1 |
| POST | `/auth/register` | no | `{email, password, display_name}` → 201 `{user}` e inicia sesión | 2 |
| POST | `/auth/login` | no | `{email, password}` → `{user}` y setea la cookie | 2 |
| POST | `/auth/token` | no | Formulario OAuth2 (`username`, `password`) → `{access_token, token_type}` | 2 |
| POST | `/auth/logout` | sí | 204 y borra la cookie | 2 |
| GET | `/auth/me` | sí | `{user, profile, current_targets, onboarding_completed}` | 2 |
| GET / PUT | `/profile` | sí | Leer y actualizar el perfil; si las metas no son personalizadas, crea nuevas desde hoy. `weight_kg` es opcional: si llega, se guarda como el peso de hoy, y es obligatorio la primera vez (el onboarding guarda perfil, peso y metas en una sola transacción) | 2 |
| POST | `/targets/preview` | sí | Calcula sin guardar: `{bmr, tdee, adjustment, kcal, protein_g, carbs_g, fat_g, fiber_g, floor_applied, warning}` | 2 |
| GET | `/targets/current` | sí | Metas vigentes hoy | 2 |
| PUT | `/targets/current` | sí | Metas personalizadas `{kcal, protein_g, carbs_g, fat_g}`, con los límites de 4.3 | 2 |
| POST | `/targets/reset` | sí | Vuelve a las metas sugeridas | 2 |
| GET | `/diary/{date}` | sí | Resumen del día (ejemplo abajo) | 3 |
| POST | `/diary/entries` | sí | `{date, meal, food_id}` + exactamente uno de `quantity_g` o `servings` → 201. Desde la fase 5, `serving_id` opcional elige una porción extra del alimento | 3 |
| PATCH | `/diary/entries/{id}` | sí | `quantity_g` o `servings`, `meal` y `date`, todos opcionales | 3 |
| DELETE | `/diary/entries/{id}` | sí | 204. Lo marca como borrado al instante (`deleted_at`) | 3 |
| POST | `/diary/entries/{id}/restore` | sí | Deshace el borrado y responde el registro tal como estaba. Si no estaba borrado, no cambia nada | 3 |
| GET | `/weights?from=&to=` | sí | Lista de `{date, weight_kg, average_kg}`, del más antiguo al más reciente; `average_kg` es el promedio de los 7 días que terminan en esa fecha. Sin fechas, los últimos 90 días | 4 |
| PUT / DELETE | `/weights/{date}` | sí | Upsert `{weight_kg}` o borrar el del día; recalcula las metas no personalizadas según 4.3 y responde `new_target_kcal` con la nueva meta, o null si no cambió (por eso DELETE responde 200 y no 204). Una fecha futura da 422 y borrar el único peso, 409 | 4 |
| GET | `/stats/daily?from=&to=` | sí | Un elemento por día, también los vacíos (`has_entries: false`): totales, meta vigente ese día y proteína animal/vegetal (máximo 92 días) | 4 |
| GET | `/stats/summary?days=7` | sí | Promedios, días registrados, días (y %) dentro de ±10 % de la meta de kcal y días (y %) que llegaron a la meta de proteína, de los 7 o 30 días anteriores a hoy. Hoy no entra porque aún no termina. Promedios y porcentajes se calculan sobre los días con al menos un registro; llegar a la meta de proteína es consumir el 100 % o más | 4 |
| GET | `/foods/recent?limit=15` | sí | Alimentos distintos de tus registros de los últimos 90 días, el último registrado primero, sin los archivados; cada uno con `last_amount` (la cantidad de su último registro). Máximo 50 | 5 |
| POST | `/foods` | sí | Crea un alimento propio con las reglas de la sección 5 → 201 | 5 |
| PUT / DELETE | `/foods/{id}` | sí | Reemplaza el alimento propio completo (mismo cuerpo que al crear) o lo archiva (204) | 5 |
| POST | `/foods/{id}/restore` | sí | Deshace el archivado; si no estaba archivado, no cambia nada | 5 |
| PUT / DELETE | `/foods/{id}/favorite` | sí | Marca o quita un favorito (204; repetirlo no cambia nada). Un archivado no se puede marcar, pero sí quitar | 5 |
| POST | `/diary/{date}/copy` | sí | `{from_date, meal?}` copia a esa fecha los registros de `from_date`, o solo los de `meal` → 201 con los registros creados. Fecha futura o la misma, 422; nada que copiar, 404 (4.7) | 5 |
| GET / POST | `/saved-meals` | sí | Tus comidas guardadas por nombre, cada una con sus alimentos (`available` false si se archivó) y sus totales. POST `{name, date, meal}` guarda ese tiempo de comida del diario → 201; sin alimentos que guardar, 404 | 5 |
| PATCH / DELETE | `/saved-meals/{id}` | sí | Cambiar el nombre `{name}` o eliminarla (204) | 5 |
| POST | `/saved-meals/{id}/restore` | sí | Deshace la eliminación; si no estaba eliminada, no cambia nada | 5 |
| POST | `/saved-meals/{id}/log` | sí | `{date, meal}` → 201 con `{entries, skipped}`: los registros creados y los alimentos archivados que quedaron fuera | 5 |
| GET | `/account/export` | sí | Exportar datos (CSV en zip) | 6 |
| DELETE | `/account` | sí | Eliminar cuenta (pide contraseña) | 6 |

"no → sí": públicos en la fase 1; desde la fase 2 requieren sesión y devuelven los alimentos globales más los del usuario.

### Ejemplo: `GET /api/v1/diary/2026-09-24`

Usuario del caso A que desayunó 2 panes franceses y 1 huevo frito, y almorzó un lomo saltado. Sirve como fixture de test.

```json
{
  "date": "2026-09-24",
  "targets": { "kcal": 3280, "protein_g": 135, "carbs_g": 480, "fat_g": 91, "fiber_g": 46 },
  "totals": { "kcal": 1316.1, "protein_g": 59.1, "carbs_g": 144.3, "fat_g": 55.3, "fiber_g": 9.2, "alcohol_g": 0 },
  "remaining": { "kcal": 1963.9, "protein_g": 75.9, "carbs_g": 335.7, "fat_g": 35.7 },
  "protein": {
    "animal_g": 41.6,
    "plant_g": 17.5,
    "animal_pct": 70,
    "per_meal_reference_g": 30,
    "by_meal": [
      { "meal": "breakfast", "protein_g": 12.7 },
      { "meal": "lunch", "protein_g": 46.4 }
    ],
    "top_foods": [
      { "food_id": "…", "name": "Lomo saltado con arroz y papas fritas", "protein_g": 46.4 },
      { "food_id": "…", "name": "Huevo frito", "protein_g": 6.8 },
      { "food_id": "…", "name": "Pan francés", "protein_g": 5.9 }
    ]
  },
  "meals": [
    {
      "meal": "breakfast",
      "totals": { "kcal": 273.8, "protein_g": 12.7, "carbs_g": 32.0, "fat_g": 10.1 },
      "entries": [
        {
          "id": "…", "food_id": "…", "food_name": "Pan francés",
          "quantity_g": 60, "servings": 2, "serving_label": "1 unidad", "serving_g": 30,
          "kcal": 175.8, "protein_g": 5.94, "carbs_g": 31.62, "fat_g": 2.58,
          "fiber_g": 1.38, "alcohol_g": 0, "animal_protein_g": 0
        }
      ]
    }
  ]
}
```

(En el ejemplo se omiten el huevo frito del desayuno y los tiempos de comida vacíos, que la API sí devuelve con totales en 0 y `entries: []`.)

---

## 8. Frontend

### 8.1 Rutas y navegación

| Ruta | Pantalla | Acceso |
|---|---|---|
| `/login` | Iniciar sesión | pública |
| `/registro` | Crear cuenta | pública |
| `/bienvenida` | Onboarding de 4 pasos | con sesión y sin onboarding |
| `/` | Hoy (diario), con `?fecha=AAAA-MM-DD` | con sesión |
| `/agregar` | Buscar y agregar, con `?comida=almuerzo&fecha=…` | con sesión |
| `/alimentos/:id` | Detalle del alimento | con sesión |
| `/alimentos/nuevo` | Alimento propio (fase 5), con `?nombre=` para precargarlo | con sesión |
| `/alimentos/:id/editar` | Editar un alimento propio (fase 5) | con sesión |
| `/progreso` | Peso, gráficos y promedios | con sesión |
| `/perfil` | Datos, metas, tema, cuenta | con sesión |

En la fase 1, `/agregar` y `/alimentos/:id` son públicas. En móvil, barra inferior fija con Hoy, Agregar, Progreso y Perfil. Desde 1024 px, barra lateral izquierda.

### 8.2 Pantallas

**Hoy**

- Cabecera con la fecha y flechas para el día anterior y el siguiente; tocar la fecha abre un selector; aparece "Ir a hoy" cuando no estás en hoy. La fecha se muestra como "Jueves 24 de setiembre", armada con `Intl.DateTimeFormat('es-PE').formatToParts`, porque el formato por defecto da "jueves, 24 de setiembre".
- Resumen (sección 9.4), sobre `--surface` junto con la fecha: la esfera de calorías con lo que queda en grande ("1,964"), "kcal restantes" y "1,316 de 3,280 kcal". Si te pasaste: "+180" y "kcal de más". Sin metas: "Llevas 1,316 kcal", sin esfera. Un lector de pantalla oye una sola frase: "Te quedan 1,964 kcal. Llevas 1,316 de 3,280 kcal." (o "Te pasaste por 180 kcal.").
- Macros en tres esferas pequeñas (Proteína, Carbohidratos, Grasa) con los gramos en el centro y "de 135 g" debajo; la proteína cumplida dice "Cumplida" con una medalla y un macro pasado dice "+57 g" con una flecha (en ámbar si pasa la meta por más de 10 %, como las kcal; sección 9.4). Cada macro se lee en una frase ("Proteína: 140 de 135 g, meta cumplida"; "Grasa: 148 de 91 g, 57 g de más"). La proteína se cumple con la misma regla que cuenta Progreso (gramos ≥ meta). Una cifra nunca se redondea hasta una meta que no se alcanzó: 134.6 de 135 g se muestra como 134, sin "Cumplida", y 3,279.6 de 3,280 kcal como "1 kcal restantes" y "3,279 de 3,280 kcal". Fuera de ese borde se redondea como siempre, igual que en las tarjetas de las comidas. Un límite se pasa cuando los gramos enteros que se ven superan la meta, así que nunca aparece "+0 g"; en las kcal, cuando el texto dice "kcal de más". La fibra va en una línea secundaria.
- La carta del día: los 5 tiempos de comida, cada uno en su tarjeta. Cada tarjeta muestra el título y sus kcal a la derecha; debajo, sus registros como filas ("Pan francés × 2" a la izquierda y "176 kcal" a la derecha) y la acción "＋ Agregar a desayuno". Tocar un registro abre la hoja de edición (cantidad, tiempo de comida, eliminar). El nombre del alimento se muestra completo y, si no entra, se recorta con "…" (el wireframe de 9.3 lo abrevia solo por espacio).
- "Tu proteína de hoy" (fase 4), en una tarjeta después de las comidas: barra apilada animal/vegetal con porcentajes en texto, los 3 alimentos que más aportaron y la proteína de cada tiempo de comida frente a la referencia.
- Tiempo de comida vacío: "Aún no registras tu almuerzo." con el botón de agregar.
- Copiar (fase 5): un tiempo de comida vacío ofrece "Repetir el desayuno de ayer (274 kcal)" si el día anterior lo tiene, y un día vacío ofrece además "Copiar todo el día de ayer" arriba de la carta. Mirando otro día, dicen "del día anterior". Un toque copia, el foco pasa a ese tiempo de comida y el aviso trae "Deshacer".
- Guardar (fase 5): un tiempo de comida con registros ofrece "Guardar esta comida", que pide un nombre (por defecto, el del tiempo de comida) y la deja en Agregar, en "Comidas guardadas".

**Agregar**

- Buscador con foco automático y espera de 250 ms entre teclas; chips de categorías debajo. Con el buscador vacío se ven Recientes, Comidas guardadas, Favoritos y Creados por ti (fase 5); en Recientes, la cantidad sugerida es la de la última vez.
- Cada resultado muestra nombre, porción típica con sus kcal y proteína ("1 plato: 1,042 kcal, 46 g de proteína") y una marca de "alto en proteína" cuando aplica.
- Tocar un resultado abre la hoja de cantidad, con los enlaces "Ver detalle ›" y, si el alimento es tuyo, "Editar" (el detalle tiene a su vez el botón "Agregar"; al cancelar o guardar la edición vuelves a la búsqueda): porciones con botones −/+ en pasos de 0.5 y atajos ½, 1, 1½ y 2, o gramos; vista previa en vivo de kcal y macros; selector de tiempo de comida con la sugerencia de 4.6; botón "Agregar a almuerzo". Al agregar, la hoja se cierra y la búsqueda sigue ahí, con el aviso y un enlace a Hoy: una comida suele tener varios alimentos.
- Sin resultados: "No encontramos «texto». Revisa cómo se escribe o crea el alimento." y, desde la fase 5, el botón "Crear «texto»" con el nombre ya escrito. Al guardarlo, vuelves a Agregar con la hoja de cantidad del alimento nuevo abierta.
- La hoja de cantidad tiene un botón de favorito y, si el alimento tiene porciones extra, un selector de porción.
- Una comida guardada abre su hoja: sus alimentos con la cantidad y las kcal de hoy (los archivados, tachados y con "Ya no está disponible"), el total con sus macros, el selector de tiempo de comida y "Agregar a almuerzo". Debajo, "Cambiar nombre" y "Eliminar comida" (con "Deshacer"). Si quedó algún alimento fuera, el aviso lo dice.

**Detalle de alimento:** macros por porción y por 100 g, grupo de proteína, origen del dato ("Valor estimado" con una explicación de una línea), notas y, si es receta, "Qué incluye este plato" con componentes y gramos. Desde la fase 5, un botón de favorito y, en los propios, "Creado por ti" con "Editar" y "Eliminar" (con "Deshacer").

**Alimento propio** (fase 5): formulario con las reglas de la sección 5. Un selector dice si la etiqueta es por porción o por 100 g; el campo de carbohidratos dice "Carbohidratos totales (incluye fibra)"; la fuente de proteína es Animal, Vegetal o Mixta (con su %); las porciones extra se agregan y quitan en la misma pantalla, y una vista previa muestra lo que se guardará por porción.

**Onboarding** (4 pasos con progreso visible y sin perder datos al volver): 1) sexo para el cálculo, fecha de nacimiento y talla; 2) peso de hoy; 3) nivel de actividad con sus descripciones; 4) objetivo, ritmo y proteína en g/kg con su valor por defecto. Al final, un resumen de metas con una línea de explicación por número y el botón "Empezar".

**Progreso** (fase 4): peso (línea de 30 o 90 días con el promedio de 7 días al lado, que es la tendencia real, "Registrar peso de hoy" y los últimos pesos para corregirlos o eliminarlos), kcal por día frente a la meta (barras de 7 o 30 días), proteína por día frente a la meta, promedios y cumplimiento.

- El número principal es el promedio de 7 días, con el último peso debajo y una línea que explica que las metas usan ese promedio (o que no cambian, si están personalizadas).
- Los gráficos de consumo muestran los días anteriores y hoy; los promedios y el cumplimiento no cuentan hoy. Un día sin registros queda vacío, no en cero.
- Cada gráfico tiene su leyenda y una tabla con los mismos datos. El de peso, además, una frase que lo resume ("Tu promedio pasó de 74.3 kg a 75 kg en los últimos 30 días.").
- El cumplimiento se cuenta en días y sin juzgar: "Cerca de tu meta de kcal: 3 de 6 días".

**Perfil:** datos personales, metas (sugeridas o personalizadas), tema (fase 6), exportar y eliminar cuenta (fase 6) y cerrar sesión.

### 8.3 Estados

- Esqueletos de carga solo donde la espera supere 300 ms.
- Errores con el mensaje de la API y la acción "Reintentar".
- Actualizaciones optimistas al agregar, editar y eliminar registros, con reversión si falla.
- Avisos breves que repiten el verbo del botón: "Agregado a almuerzo", "Registro eliminado" con "Deshacer". El aviso dura unos 6 segundos, pero el borrado ya está hecho en el servidor; "Deshacer" lo restaura. Los avisos de error se quedan hasta que se cierran.
- Sin conexión, un cambio falla al instante y se revierte con su aviso y "Reintentar"; nunca queda en espera sin decirlo.

### 8.4 Estructura sugerida

```
apps/web/src/
  app/          router, providers, layout
  features/     acceso/ bienvenida/ diario/ alimentos/ progreso/ perfil/
  components/   UI compartida: Boton, Hoja, BarraProgreso, SelectorCantidad, NavegadorFecha...
  lib/          cliente de API (fetch con `credentials: 'same-origin'`) y tipos generados, formateadores Intl es-PE, fechas
  styles/       tokens.css, base.css
```

---

## 9. Sistema de diseño

**Concepto: el marcador.** ArkaFood se siente como una app de gimnasio seria: deportiva y enérgica, pero minimalista y práctica. El resumen del día junta el marcador de un coliseo con la esfera de un cronómetro: cifras grandes y condensadas, una escala que dice cuánto falta sin leer el número y una marca dorada donde está tu meta. Todo lo demás es sobrio: contraste alto y nada de adornos que no informen.

Tres colores protagonistas: azul marino, blanco y dorado. El marino y el blanco se turnan como fondo y como tinta. En modo oscuro, las cifras y los titulares son blancos sobre marino; en modo claro, marinos sobre superficies blancas. El dorado se reserva para la meta y los logros.

La maqueta de referencia es la opción «A + C» de `docs/diseno/hoy-direcciones.html`.

### 9.1 Color

Los tokens viven en `src/styles/tokens.css` en dos capas: una paleta que define cada color una sola vez (`--navy-950`, `--gold-400`, …) y los tokens de rol, que eligen de esa paleta. Para ajustar un tono se cambia una sola línea. Tailwind solo conoce los tokens de rol (`bg-surface`, `text-primary`, `stroke-accent`…); su paleta por defecto está desactivada.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--bg` | `#F4F6FC` | `#050A30` | Fondo de la página y cara de las esferas |
| `--surface` | `#FFFFFF` | `#0E1545` | Resumen de Hoy, tarjetas, barra de navegación, hojas, diálogos e inputs |
| `--ink` | `#050A30` | `#FFFFFF` | Texto principal, cifras y titulares |
| `--ink-soft` | `#5B5F7A` | `#A9AECB` | Texto secundario y marcas largas de la escala |
| `--line` | `#D9DCE8` | `#1F2A5C` | Bordes, divisores y pista de las esferas y las barras |
| `--tick` | `#A9AECB` | `#2B3A7A` | Marcas cortas de la escala (decorativas) |
| `--primary` | `#050A30` | `#FFFFFF` | Relleno de las esferas, botón primario, estado seleccionado y foco |
| `--on-primary` | `#FFFFFF` | `#050A30` | Texto sobre `--primary` |
| `--accent` | `#EDB92B` | `#EDB92B` | Dorado: marca de la meta, logros y rayita del ítem activo del menú |
| `--on-accent` | `#050A30` | `#050A30` | Texto o ícono sobre el dorado |
| `--accent-edge` | `#050A30` | `#EDB92B` | Borde de los gráficos dorados; en oscuro coincide con el dorado y no se ve |
| `--accent-ink` | `#050A30` | `#EDB92B` | Texto de un logro, como "Cumplida" |
| `--protein` | `#7B3294` | `#A872DA` | Maíz morado: proteína |
| `--carbs` | `#B97F00` | `#D58A26` | Ají amarillo: relleno de carbohidratos |
| `--carbs-ink` | `#7E5300` | `#D58A26` | Texto de carbohidratos |
| `--fat` | `#4F7224` | `#33A58F` | Palta: grasa |
| `--danger` | `#B8352A` | `#EC7366` | Rocoto: errores de formulario |
| `--warning` | `#996300` | `#D88D00` | Lúcuma: el exceso de más de 10 % sobre un límite (anillo, vuelta extra y su texto) |
| `--scrim` | `#050A30` al 60 % | `#050A30` al 60 % | Velo detrás de hojas y diálogos |

**Claro y oscuro en Hoy:** en modo claro, el resumen (la fecha, la esfera de calorías y las esferas de macros) va sobre `--surface` blanco, con cifras y anillos marinos. En modo oscuro, el mismo bloque es un tablero marino con cifras y anillos blancos. No hay tablero marino en modo claro. La marca dorada de la meta y el dorado de los logros se mantienen en los dos modos.

**Regla del dorado:**

- Solo marca la meta (a las 12 en cada esfera), los logros (la proteína cumplida) y el ítem activo del menú. No es color de botones, enlaces, cifras ni series de datos.
- En modo claro da 1.8:1 sobre blanco: nunca es texto y sus gráficos llevan un borde en `--accent-edge`. El texto de un logro va en `--accent-ink`, junto a una medalla dorada con borde marino. En oscuro llega a 9.5:1 sobre `--surface` y no necesita borde.
- Una prueba (`src/styles/tokens.test.ts`) falla si algún componente usa `text-accent`.

**Contraste verificado** (la misma prueba lo recalcula desde `tokens.css`):

- Todos los pares de texto llegan a 4.5:1 en claro y en oscuro. Los más justos son la advertencia clara sobre `--bg` (4.7:1), la proteína oscura sobre `--surface` (5.0:1) y la grasa clara sobre `--bg` (5.2:1).
- Los gráficos que informan llegan a 3:1: el relleno de las esferas contra su pista y su cara, las marcas largas, el borde del dorado y los colores de macros contra `--bg` y `--surface`.
- Se aceptan por debajo de 3:1, porque nunca son la única señal: las marcas cortas de la escala (las largas y el texto dan la lectura), el relleno de carbohidratos claro contra la pista (2.5:1; la barra siempre lleva su valor en texto) y la rayita dorada del menú en claro (el ítem activo también va en negrita y con `aria-current`).
- Los tres colores de macros pasan el validador de paleta para daltonismo (deuteranopía, protanopía y tritanopía), en claro sobre blanco y en oscuro sobre `--surface` y `--bg`. Además, cada macro se nombra siempre en texto.
- `--warning` se distingue del rojo de los errores y del dorado de los logros: su distancia OKLab (× 100) es de al menos 10 en los dos modos (11.8 y 11.4 del rojo; 27.1 y 11.5 del dorado), y la prueba lo vigila. Con daltonismo rojo-verde el ámbar y el rojo se acercan, como cualquier par rojo-naranja; por eso el exceso siempre está escrito ("+420", "+57 g") y los errores llevan su ícono.

Proteína animal y vegetal usan el mismo tono de `--protein`: sólido para animal y con rayado diagonal para vegetal, siempre con su porcentaje escrito. El modo oscuro sigue a `prefers-color-scheme`; desde la fase 6 también hay preferencia manual con `data-theme` en `<html>`.

### 9.2 Tipografía

Una sola familia: Archivo variable, autoalojada con `@fontsource-variable/archivo` importando `wdth.css` (familia `'Archivo Variable', system-ui, sans-serif`; ejes de ancho 62–125 % y peso 100–900).

- Cifras del marcador (utilidad `scoreboard`): ancho 62 % y peso 820, como los dígitos de un tablero. La cifra de una esfera mide el 30 % de su ancho: 72 px en la de calorías (86 px en escritorio, donde la esfera mide 288 px) y 26 px en las de macros. Si es larga se achica para caber en el anillo (ver 9.4).
- Titulares (utilidad `headline`): ancho 75 % y peso 800.
- Texto corrido: ancho normal, peso 400 o 500; etiquetas y acciones en 600 o 700.
- Todas las cifras con `font-variant-numeric: tabular-nums`, para que las kcal queden alineadas en columna.
- Escala en px: 13, 15, 17 (base), 20, 26, 34 y 72 para la cifra del día (88 en escritorio). Interlineado 1.45 en texto.
- Números con `Intl.NumberFormat('es-PE')`.

### 9.3 Layout

- Móvil: una columna, con márgenes laterales de 12 a 16 px, texto alineado a la izquierda y cifras a la derecha. Densidad intermedia: a 360 × 720 px, sin scroll, se ven la fecha, la esfera de calorías, las esferas de macros, la fibra y el comienzo del desayuno.
- Escritorio (desde 1024 px): barra lateral y dos columnas. A la izquierda va el resumen, fijo al hacer scroll si entra completo en la ventana, y a la derecha las comidas del día. Ancho máximo de 1120 px y líneas de texto de menos de 80 caracteres.
- Radios con jerarquía: 24 px en el borde inferior del resumen, 16 px en las tarjetas y 8 px en botones e inputs.
- Para agregar y editar: hoja inferior en móvil y diálogo centrado en escritorio.

Wireframe de Hoy en móvil (usa los datos del ejemplo de la sección 7):

```
┌───────────────────────────────────┐
│ ‹    Jueves 24 de setiembre    ›  │  resumen sobre --surface
│                 ╻                 │  ← marca dorada: la meta
│        ╭─────────────────╮        │
│        │      1,964      │        │  esfera de calorías con escala
│        │ kcal restantes  │        │
│        │ 1,316 de 3,280  │        │
│        ╰─────────────────╯        │
│     ◔59        ◔144        ◔55    │  esferas de macros
│   Proteína  Carbohidratos  Grasa  │
│   de 135 g    de 480 g   de 91 g  │
│        Fibra: 9.2 de 46 g         │
├───────────────────────────────────┤
│ ┌───────────────────────────────┐ │
│ │ Desayuno             274 kcal │ │  una tarjeta por tiempo de comida
│ │ Pan francés × 2      176 kcal │ │
│ │ Huevo frito           98 kcal │ │
│ │ + Agregar a desayuno          │ │
│ └───────────────────────────────┘ │
│   Media mañana, Almuerzo, Lonche, │
│   Cena y Tu proteína de hoy       │
├───────────────────────────────────┤
│  Hoy    Agregar   Progreso  Perfil│
└───────────────────────────────────┘
```

### 9.4 Esferas y estado de la meta

- **Esfera de calorías:** 240 px en móvil. Una escala de 40 marcas (una corta cada 2.5 % y una larga cada 25 %), la marca dorada de la meta a las 12 y el anillo que se llena en sentido horario desde ella. En el centro van la cifra ("1,964"), su etiqueta ("kcal restantes") y "1,316 de 3,280 kcal".
- **Esferas de macros:** 88 px, con marcas en los cuartos y la cifra en gramos al centro. Debajo van el nombre y "de 135 g".
- **Te pasas** (calorías, carbohidratos y grasa): el anillo queda lleno y se corta en bloques que caen sobre las marcas de la escala. Una vuelta extra sale de la marca dorada y mide el exceso, hasta una vuelta como máximo. El texto lo dice: "+95" y "kcal de más", o "+57 g" con una flecha hacia arriba. No se usa rojo, que queda para los errores.
- **El exceso se gradúa:** hasta 10 % sobre la meta (3,608 de 3,280 kcal; 100 de 91 g) la esfera mantiene sus colores. Por encima, el anillo, la vuelta extra y su texto ("+420" y "kcal de más", o "+57 g") pasan a `--warning`. La proteína no tiene exceso: pasar la meta es "Cumplida".
- **La cifra siempre cabe:** su tamaño baja con el largo, de modo que su caja, esquinas incluidas, quede dentro del círculo interior del anillo con 3 unidades de margen (de 240) y por encima de las líneas que lleva debajo. El cálculo usa el ancho medido de cada carácter del marcador (dígito 0.422 em, coma y punto 0.204, "+" 0.503) y la altura de los dígitos (0.72 em). En la esfera de calorías, "964" queda en 72 px, "1,964" en 66.5, "+3,861" en 55 y "+12,345" en 48; en las de macros, "148" queda en 26 y "1,234" en 23. El tamaño se expresa en unidades del contenedor (`cqi`), así que la proporción se mantiene a cualquier tamaño de esfera.
- **Cumplida** (proteína): el anillo se vuelve dorado, con borde marino en claro, y debajo dice "Cumplida" con una medalla. Comer más proteína no se marca como exceso.
- El dibujo es decorativo (`aria-hidden`): las cifras y los estados están escritos, así que nada depende del color ni de la forma.

### 9.5 Componentes clave

`Esfera`, `Medalla` (siempre junto a su texto), `SeccionComida`, `SelectorCantidad`, `Hoja`/`Dialogo`, `BuscadorAlimentos`, `ChipsCategorias`, `NavegadorFecha`, `EstadoVacio`, `EstadoError` y `Aviso`. En Progreso: `SelectorPeriodo`, `MarcoGrafico`, `Leyenda` y `TablaDatos`. Los nombres siguen la convención de `CLAUDE.md`: archivo y componente en español.

- Botón primario: fondo `--primary` (marino en claro, blanco en oscuro) con texto `--on-primary`. El secundario lleva un borde de 2 px en `--primary`.
- Enlace de acción: texto en tinta, subrayado fino de 1 px (2 px al pasar el puntero) y, cuando ayuda, un ícono que dice qué hace: ＋ para agregar, › para ir al detalle y un lápiz para editar. Nunca va en dorado ni con subrayado grueso, para no confundirse con un estado seleccionado o una pestaña activa. Un interruptor como "Favorito" no lleva subrayado: su estado lo dice el ícono relleno.
- Estado seleccionado (chips y opciones): relleno o borde en `--primary`, y negrita.
- Menú: el ítem activo va en negrita, con `aria-current` y una rayita dorada. Sigue marcado en las pantallas que se abren desde él: el detalle, el alta y la edición de un alimento marcan "Agregar".
- Errores de formulario: texto y borde en `--danger`, siempre con ícono y en negrita.

### 9.6 Movimiento

Solo en respuesta a acciones del usuario. Al agregar un alimento, la cifra de kcal cuenta hasta su nuevo valor en unos 400 ms, el anillo avanza al mismo ritmo y la fila nueva aparece con un resalte breve. Con `prefers-reduced-motion`, sin animación.

### 9.7 Qué evitar

Tarjetas idénticas con sombra para todo, gradientes decorativos, etiquetas en mayúsculas sobre cada título, flechas "→" en los botones, emojis como íconos, el fondo crema genérico, el dorado como texto sobre fondos claros o en botones y enlaces, el rojo para pasarse de una meta y el color como única señal.

### 9.8 Textos

- Tuteo, oraciones cortas, mayúscula solo al inicio.
- Botones con verbo y objeto: "Agregar a almuerzo", "Guardar cambios", "Registrar peso". El aviso posterior repite el verbo: "Agregado a almuerzo".
- Números siempre con unidad: "46 g de proteína", "1,042 kcal".
- Los estados vacíos invitan a actuar. Los errores dicen qué pasó y cómo seguir. Nunca culpa ni palabras como "trampa" o "malo".
- Glosario fijo: "registro" (no "entrada"), "tiempo de comida", "porción", "meta", "alimento personalizado".

---

## 10. Requisitos no funcionales

**Seguridad**

- Contraseñas con argon2 (pwdlib), mínimo 8 caracteres. Email normalizado a minúsculas.
- JWT HS256 firmado con `JWT_SECRET` (al menos 32 bytes aleatorios) y expiración de 7 días. Cookie `arkafood_session`: httpOnly, SameSite=Lax, Secure en producción, Path=/.
- CORS solo para los orígenes de `CORS_ORIGINS`. En desarrollo, el proxy de Vite sirve `/api` desde el mismo origen; en producción, FastAPI sirve la web y la API en el mismo dominio, así que `CORS_ORIGINS` queda vacío.
- Toda consulta de datos personales filtra por `user_id`, con tests que prueben que el usuario A no ve ni edita lo de B.
- Límite de intentos de login (fase 6): 5 por minuto por IP y por correo.
- Nunca registrar en logs contraseñas, tokens ni cuerpos de peticiones de auth.
- **Requisito obligatorio de la sesión: la web y la API comparten origen** (mismo esquema, dominio y puerto). El cliente usa `fetch` con `credentials: 'same-origin'` y la cookie es SameSite=Lax, así que solo viaja dentro de ese origen. En desarrollo lo garantiza el proxy de Vite; en producción, el único Web Service de Render. `onrender.com` está en la Public Suffix List: dos servicios con subdominios distintos de `onrender.com` serían sitios distintos y la cookie no viajaría entre ellos. Separar la web y la API en dos servicios obliga a rediseñar la sesión antes de hacerlo.

**Privacidad:** peso y hábitos alimentarios son datos personales. Solo su dueño los ve. Exportar y eliminar cuenta llegan en la fase 6. Sin analítica de terceros.

**Rendimiento:** búsqueda en menos de 150 ms en el servidor con el dataset completo; `GET /diary/{date}` sin consultas N+1; bundle inicial de la web por debajo de 250 KB gzip (división por rutas; Recharts solo en `/progreso`).

**Accesibilidad:** WCAG 2.2 AA; navegación completa con teclado; `aria-live="polite"` en el resumen cuando cambia; objetivos táctiles de al menos 44 px; errores de formulario asociados a su campo.

**Idioma:** solo español del Perú; textos agrupados por feature para cambiarlos fácilmente.

**Configuración** (`.env.example`, un solo `.env` en la raíz del repo; `app/config.py` lo busca por ruta absoluta, así funciona desde cualquier carpeta):

En desarrollo, PostgreSQL corre en Docker publicado en `127.0.0.1:5433`: el 5432 suele estar ocupado por un PostgreSQL instalado en el sistema. Las URLs usan `127.0.0.1` y no `localhost` porque Windows intenta primero `::1` y tarda en caer a IPv4.

```
DATABASE_URL=postgresql+psycopg://arkafood:arkafood@127.0.0.1:5433/arkafood
DATABASE_URL_TEST=postgresql+psycopg://arkafood:arkafood@127.0.0.1:5433/arkafood_test
JWT_SECRET=cambia-esto-por-un-valor-aleatorio-largo
JWT_EXPIRES_MINUTES=10080
CORS_ORIGINS=http://localhost:5173
COOKIE_SECURE=false
APP_ENV=development
FOODS_DATA_PATH=../../data/alimentos_peru.json
```

**Observabilidad:** logs estructurados en nivel INFO con un id por petición, y `/health`.

**Despliegue (fase 6): Render + Neon**

- **Render, plan gratis:** un solo Web Service, construido con un Dockerfile multi-etapa (Node compila `apps/web`; Python corre `apps/api`). FastAPI atiende `/api/v1/*` y también sirve el build de React:
  - si la ruta corresponde a un archivo del build, lo entrega (los archivos con hash de `assets/` con caché larga; `index.html` sin caché);
  - si empieza con `/api`, nunca cae al frontend: una ruta inexistente responde el 404 JSON de la sección 7;
  - cualquier otra ruta devuelve `index.html` para que React Router la resuelva.

  Web y API comparten un mismo origen (un solo subdominio de `onrender.com`) con el HTTPS de Render, así que la cookie funciona sin CORS. Es un requisito de la sesión (ver Seguridad). Despliegue automático con cada push a `main`. Sin Caddy y sin VM.
- **Neon, plan gratis:** PostgreSQL administrado con `pg_trgm`. `DATABASE_URL` incluye `sslmode=require`. Las migraciones se aplican contra Neon en el comando de inicio del servicio (`alembic upgrade head` antes de levantar la API; es idempotente). El seed se corre a mano desde tu máquina, con la `DATABASE_URL` de Neon, cuando cambia el dataset.
- **Variables en Render:** `DATABASE_URL` (Neon), `JWT_SECRET`, `JWT_EXPIRES_MINUTES`, `COOKIE_SECURE=true`, `APP_ENV=production`, `FOODS_DATA_PATH`, `WEB_DIST_PATH` (carpeta del build dentro de la imagen) y `FORWARDED_ALLOW_IPS` (Render está detrás de un proxy: sin ella, el límite de intentos de login vería la IP del proxy y no la del cliente). `CORS_ORIGINS` vacío.
- **Limitaciones de los planes gratis:**
  - El servicio de Render se apaga tras 15 minutos sin tráfico y tarda cerca de un minuto en volver: la primera visita después de una pausa es lenta.
  - Neon Free tiene 1 GB por proyecto (confirmado en su documentación; subió de 0.5 GB en octubre de 2026) y apaga el cómputo tras 5 minutos sin actividad, sin opción de desactivarlo en ese plan.
  - Riesgo conocido: como Render y Neon se duermen, la primera petición tras un rato sin uso tiene un arranque en frío de varios segundos (y cerca de un minuto si Render también estaba apagado). La interfaz debe mostrar un estado de carga claro en ese caso.
  - Los backups dependen de la restauración de Neon, no de `pg_dump`.
- **En desarrollo nada cambia:** PostgreSQL sigue en Docker en el puerto 5433, la API en `fastapi dev` y la web en Vite.

---

## 11. Estructura del repositorio

```
arkafood/
├── CLAUDE.md
├── COMO_EMPEZAR.md
├── README.md
├── docker-compose.yml         PostgreSQL de desarrollo (127.0.0.1:5433)
├── docker/postgres/init/      crea la base arkafood_test
├── Dockerfile                 imagen de producción para Render (fase 6)
├── .env.example
├── .gitattributes             LF en todo el repo; CRLF en data/*.csv
├── .claude/skills/fase/SKILL.md
├── data/                      dataset + script de recálculo
├── docs/
│   ├── ESPECIFICACION.md
│   ├── FICHA_TECNICA.md
│   ├── PROGRESO.md
│   └── PROMPTS_CLAUDE_CODE.md
└── apps/
    ├── api/
    │   ├── pyproject.toml, uv.lock, alembic.ini
    │   ├── alembic/versions/
    │   ├── app/
    │   │   ├── main.py, config.py, db.py, deps.py, errors.py
    │   │   ├── models/        SQLAlchemy
    │   │   ├── schemas/       Pydantic
    │   │   ├── routers/       auth, profile, targets, foods, diary, weights, stats
    │   │   ├── services/      nutrition.py, search.py, diary.py, auth.py
    │   │   └── scripts/seed_foods.py
    │   └── tests/
    └── web/
        ├── package.json, vite.config.ts, index.html
        └── src/               ver 8.4
```

## 12. Pruebas

**Backend** (pytest contra una base `arkafood_test` en el mismo contenedor; cada test corre en una transacción que se revierte):

- Unitarias: `nutrition` (casos A y B, piso, piso con GET menor que el piso, topes, carbohidratos negativos, redondeo medio hacia arriba), snapshot y reescalado de registros (incluida la cantidad por porciones redondeada a 1 decimal), normalización de búsqueda. La fecha de hoy se pasa como parámetro.
- API: registro, login, logout y `/auth/me`; rutas protegidas sin sesión dan 401; aislamiento entre usuarios da 404; CRUD del diario y el resumen del ejemplo de la sección 7; criterios de búsqueda de la sección 5; seed idempotente.
- Cobertura objetivo: 80 % o más en `app/services`.

**Frontend** (Vitest + Testing Library): formateadores `es-PE`, vista previa de porciones, `SeccionComida` (subtotales y estado vacío) y el flujo de agregar con la API simulada.

**E2E** (fase 6, Playwright): registrarse, completar el onboarding, agregar 2 panes franceses al desayuno y ver 176 kcal consumidas. Contra Render, la prueba primero "despierta" el servicio con `/api/v1/health` y espera hasta un par de minutos.

---

## 13. Roadmap por fases

Cada fase termina con lint, typecheck y tests en verde, los criterios verificados a mano, `docs/PROGRESO.md` actualizado y un commit.

### Fase 0: Esqueleto

**Alcance:** `docker-compose.yml` con PostgreSQL 16 publicado en `127.0.0.1:5433` (volumen, healthcheck y creación de la base `arkafood_test`); `.gitattributes`; `apps/api` con FastAPI, configuración por entorno, conexión a la BD, Alembic inicializado, manejadores de errores con el formato de la sección 7, id por petición en los logs y `GET /api/v1/health`; `apps/web` con Vite, React, TypeScript, Tailwind v4, tokens de la sección 9, fuente Archivo, router con rutas vacías, layout responsive (barra inferior y lateral) y proxy de `/api`; ESLint, Prettier, ruff, pytest y Vitest con un test cada uno; `.env.example`; README con comandos.

**Criterios:** `/api/v1/health` responde `{"status": "ok", "database": "ok"}` y 503 si la base de datos no responde; la web muestra la navegación bien a 360 px y a 1280 px y cambia a oscuro según el sistema; los tests pasan.

### Fase 1: Base de alimentos

**Alcance:** modelos y migración de `food_categories`, `foods` (con `pg_trgm` e índice, todavía sin `owner_id`) y `recipe_components`; seed idempotente; `GET /foods/categories`, `GET /foods` y `GET /foods/{id}`; pantallas Agregar (búsqueda y chips de categorías) y Detalle, todavía sin registrar.

**Criterios:** el seed carga 222 alimentos y correrlo dos veces no duplica nada; se cumplen los criterios de búsqueda de la sección 5; el detalle de "Lomo saltado con arroz y papas fritas" muestra su porción (598 g, unas 1,042 kcal y 46 g de proteína) y sus 9 componentes.

### Fase 2: Cuentas y metas

**Alcance:** `users`, `profiles`, `nutrition_targets` y `weight_logs` (el onboarding crea el primer peso), y la columna `foods.owner_id`; auth por cookie más `/auth/token`; `app/services/nutrition.py` con sus tests; endpoints de perfil y metas; pantallas de registro, login, onboarding y perfil; rutas protegidas; los endpoints de alimentos pasan a requerir sesión.

**Criterios:** los casos A y B dan exactamente lo indicado; sin sesión, las rutas privadas redirigen a `/login`; tras registrarte entras al onboarding y al terminarlo llegas a Hoy con tus metas visibles.

### Fase 3: Diario

**Alcance:** `meal_entries` con snapshot; endpoints del diario; pantalla Hoy completa (resumen, macros, carta del día y navegación por fechas); agregar desde la búsqueda por porciones o gramos; editar, mover y eliminar registros; tiempo de comida sugerido por la hora; actualizaciones optimistas; borrado lógico con deshacer.

**Criterios:** 2 panes franceses en el desayuno suman 176 kcal y pasar a 3 muestra 264 kcal; mover un registro de tiempo de comida actualiza ambos subtotales; un usuario no puede ver ni editar registros de otro; el día cambia a la medianoche de Lima, no a la de UTC.

### Fase 4: Proteína y progreso

**Alcance:** bloque "Tu proteína de hoy" (animal y vegetal, top de alimentos y reparto por tiempo de comida con la referencia de 0.4 g/kg); endpoints de pesos (la tabla existe desde la fase 2), con recálculo de metas según el promedio de 7 días (4.3); `/stats/daily` y `/stats/summary`; pantalla Progreso con gráficos de Recharts cargados de forma diferida.

**Criterios:** con el día del ejemplo de la sección 7, la proteína total es 59.1 g y 70 % animal; los promedios de 7 y 30 días coinciden con datos sembrados en un test; los gráficos se leen bien a 360 px.

### Fase 5: Productividad

**Alcance:** alimentos personalizados (crear, editar y archivar, derivando `protein_group` y `high_protein` con las reglas del dataset); favoritos; recientes; copiar una comida o un día; comidas guardadas; porciones adicionales por alimento.

**Criterios:** crear "Mi whey" con los datos de su etiqueta y registrarla en 3 toques desde Recientes; copiar el desayuno de ayer en un toque.

### Fase de diseño

**Alcance:** rediseño visual completo de todas las pantallas, entre la fase 5 y la 6, con la skill frontend-design: tokens de la sección 9 (color, tipografía, espaciado y radios), componentes compartidos y cada pantalla de la sección 8, en claro y oscuro. Incluye todas las mejoras anotadas como "Fase de diseño" en `docs/PROGRESO.md`. No cambia reglas, API ni datos. Su plan se presenta para aprobación al terminar la fase 5.

**Criterios:** las mejoras anotadas quedan resueltas; todas las pantallas se ven bien a 360 px y a 1280 px, en claro y oscuro, con contraste AA, foco visible y objetivos de 44 px; la sección 9 describe los tokens nuevos; las pruebas existentes siguen en verde sin debilitarse.

### Fase 6: Pulido y despliegue

**Alcance:** PWA instalable (manifest, íconos y service worker que guarda el shell; sin escritura offline), tema manual, auditoría de accesibilidad (Lighthouse de 90 o más en accesibilidad y buenas prácticas), límite de intentos de login, limpieza periódica de los registros borrados hace más de 30 días, exportar datos y eliminar cuenta, E2E con Playwright y despliegue en Render + Neon: Dockerfile multi-etapa, FastAPI sirviendo el build de React con fallback a `index.html`, migraciones en el arranque, despliegue automático desde `main` y una guía `docs/DESPLIEGUE.md` paso a paso.

**Despliegue:** un Web Service gratis de Render (API y web en el mismo dominio) y PostgreSQL gratis en Neon. El detalle y las limitaciones de los planes gratis están en la sección 10.

**Criterios:** se instala en Android desde Chrome; HTTPS válido (el de `onrender.com`); un push a `main` despliega solo; recargar una ruta del frontend como `/progreso` no da 404 y `/api/v1/no-existe` responde el 404 JSON; el E2E pasa contra Render.

## 14. Ideas futuras

- App Flutter que use la misma API (el login con Bearer ya existe).
- Metas distintas para días de entrenamiento y de descanso.
- Hierro y otros micronutrientes (útil por la anemia en el Perú; la tabla del INS los incluye).
- Escáner de código de barras y lectura de octógonos.
- Registro por foto con IA.
- Recordatorios de registro y de agua.
- Recetas propias con cálculo automático, reutilizando `recipe_components`.
