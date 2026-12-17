# Base de alimentos peruanos de ArkaFood

222 alimentos de consumo diario en el Perú: 180 alimentos base (ingredientes, productos, frutas, bebidas) y 42 recetas estándar (platos de menú, sopas, comida al paso, salsas y bebidas caseras). Cada plato se calcula a partir de sus ingredientes, así que sus valores son coherentes con el resto de la tabla.

## Archivos

| Archivo | Para qué sirve | ¿Se edita a mano? |
|---|---|---|
| `alimentos_peru.csv` | Tabla principal (base + recetas). Ábrela en Excel o LibreOffice. | Sí |
| `recetas_componentes.csv` | Ingredientes de cada receta: `receta_id, componente_id, gramos`. | Sí |
| `alimentos_peru.json` | Salida generada que consume el seed de la API. | No, se regenera |
| `recalcular_platos.py` | Recalcula recetas, valida todo y regenera el JSON. Solo usa la librería estándar de Python. | Solo si cambian las reglas |

Ambos CSV están en UTF-8 con BOM, para que Excel en Windows muestre bien las tildes. Si ves caracteres raros, importa con *Datos > Desde texto/CSV* y elige UTF-8.

## Unidades y convenciones

Todos los nutrientes están **por 100 g de porción comestible**. En bebidas se asume 100 ml ≈ 100 g. Los carbohidratos son **totales (incluyen la fibra)**. El alcohol está en gramos (7 kcal/g). `porcion_g` es el peso de la porción típica descrita en `porcion_desc`; en recetas con `porcion_g` vacía, la porción es el peso total de la receta (un plato).

## Columnas

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | texto | Identificador estable en snake_case, sin tildes. No lo cambies: la app lo usa como `slug`. |
| `nombre` | texto | Nombre visible, en español del Perú. |
| `categoria` | texto | Una de las categorías de la tabla de abajo. |
| `estado` | texto | `crudo`, `cocido`, `frito`, `preparado`, `fresco`, `procesado` o `bebida`. |
| `kcal` | número | Energía por 100 g. |
| `proteina_g`, `carbohidratos_g`, `grasa_g`, `fibra_g`, `alcohol_g` | número | Gramos por 100 g. |
| `porcion_desc` | texto | Porción típica en lenguaje casero ("1 unidad", "1 taza", "1 plato"). |
| `porcion_g` | número | Gramos de esa porción. |
| `proteina_animal_pct` | 0–100 | Porcentaje de la proteína que es de origen animal. En recetas se calcula. |
| `grupo_proteina` | derivado | `animal` (≥ 80 %), `vegetal` (≤ 20 %), `mixta`, o vacío si hay < 1 g de proteína por 100 g. Se calcula con el `proteina_animal_pct` entero que se guarda. |
| `alto_en_proteina` | derivado | `true` si más del 20 % de las kcal vienen de proteína y la porción típica aporta ≥ 5 g. |
| `alias` | lista | Sinónimos de búsqueda separados por barra vertical ("aguacate", "cebiche", "chela"). |
| `origen_dato` | texto | `referencia`, `estimado` o `receta` (ver abajo). |
| `notas` | texto | Aclaraciones para el usuario. |

Las columnas derivadas las reescribe el script; no las edites a mano.

## Categorías

| Categoría | id | Cantidad | Ejemplos |
|---|---|---|---|
| Platos de fondo | `platos_fondo` | 21 | Lomo saltado, ají de gallina, arroz con pollo, seco con frejoles, chaufa |
| Entradas | `entradas` | 3 | Ceviche solo, causa limeña, papa a la huancaína |
| Sopas y caldos | `sopas` | 3 | Caldo de gallina, sopa de casa, aguadito |
| Sánguches y comida al paso | `sanguches_calle` | 11 | Pan con chicharrón, pan con pollo, anticuchos, tamal, salchipapa |
| Cereales, panes y granos | `cereales` | 19 | Arroz graneado, pan francés, quinua, cancha, choclo |
| Tubérculos, raíces y plátanos | `tuberculos` | 11 | Papa amarilla, camote, yuca, olluco, plátano frito |
| Menestras y legumbres | `menestras` | 8 | Lentejas, frejol canario, pallares, tarwi |
| Carnes, aves y vísceras | `carnes_aves` | 17 | Pechuga, pollo a la brasa, bistec, hígado, sangrecita |
| Pescados y mariscos | `pescados_mariscos` | 17 | Bonito, jurel, caballa, perico, pota, atún |
| Huevos | `huevos` | 6 | Huevo sancochado, frito, clara, codorniz |
| Lácteos | `lacteos` | 9 | Leche evaporada, queso fresco, yogurt griego |
| Verduras | `verduras` | 18 | Cebolla roja, tomate, ají amarillo, rocoto |
| Frutas | `frutas` | 24 | Plátano de seda, lúcuma, chirimoya, aguaymanto, palta |
| Frutos secos y semillas | `frutos_secos_semillas` | 8 | Maní, pecanas, castañas, chía |
| Aceites y grasas | `grasas_aceites` | 6 | Aceite vegetal, mantequilla, mayonesa |
| Dulces y postres | `dulces_postres` | 15 | Manjar blanco, alfajor, picarones, mazamorra morada |
| Snacks y galletas | `snacks` | 3 | Galletas de soda, chifles |
| Bebidas | `bebidas` | 13 | Chicha morada, emoliente, jugo de juguería, cerveza |
| Condimentos y salsas | `condimentos_salsas` | 9 | Salsa criolla, huancaína, sillao, limón |
| Suplementos | `suplementos` | 1 | Proteína whey (genérica) |

## De dónde salen los valores (y cuánto confiar en ellos)

- **`referencia` (139):** valores típicos de tablas de composición para ese alimento, del orden de los que publican USDA FoodData Central y las tablas latinoamericanas. Son aproximados y fueron compilados sin consultar una edición específica.
- **`estimado` (41):** productos o preparaciones peruanas cuyo valor se estimó a partir de alimentos similares (pan francés, papa amarilla, tarwi, sangrecita, picarones, chicha morada, etc.). Son los primeros que conviene verificar.
- **`receta` (42):** calculados desde una receta estándar de casa o de menú (ver `recetas_componentes.csv`). Un mismo plato puede variar entre 20 y 30 % según quién lo cocine, cuánto aceite lleve y el tamaño del plato.

La referencia oficial peruana son las **Tablas Peruanas de Composición de Alimentos** del Instituto Nacional de Salud (INS/CENAN). Antes de usar esta base de forma profesional, contrasta los alimentos clave con esa tabla y con las etiquetas de los productos de marca. Esta base es un punto de partida para uso personal y educativo, no un sustituto de una fuente oficial.

Orden sugerido para verificar primero (son los que más se registran): arroz graneado, pan francés, papa blanca y amarilla, pollo (pechuga y pierna), huevo, leche evaporada, queso fresco, frejol canario, lentejas, choclo, camote, palta, plátano de seda, cancha, quinua, yogurt, pollo a la brasa y lomo saltado.

## Validaciones que corre el script

Errores (bloquean la exportación): ids duplicados o inválidos, categoría/estado/origen desconocidos, nutrientes negativos, más de 100 g de macros por 100 g, fibra mayor que los carbohidratos, % animal fuera de 0–100, porciones ≤ 0, recetas sin componentes, componentes inexistentes y ciclos entre recetas.

Avisos: cuando las kcal declaradas difieren de las calculadas con factores de Atwater (4 kcal/g proteína y carbohidrato disponible, 2 kcal/g fibra, 9 kcal/g grasa, 7 kcal/g alcohol) en más de 15 % o 12 kcal. Algunos alimentos muy bajos en calorías o ácidos (limón) quedan cerca del límite por cómo se miden; es esperado.

## Cómo editar

```bash
# desde la raíz del repo
python data/recalcular_platos.py --check   # valida sin escribir
python data/recalcular_platos.py           # recalcula recetas y regenera el JSON
```

**Corregir un valor:** edita la fila en `alimentos_peru.csv`, guarda como CSV UTF-8 y corre el script. Las recetas que usan ese alimento se recalculan solas.

**Agregar un alimento:** agrega una fila con un `id` nuevo en snake_case, `origen_dato` = `referencia` o `estimado`, y deja vacías las columnas derivadas (`grupo_proteina`, `alto_en_proteina`). Si dejas vacío `proteina_animal_pct`, se usa 100 para carnes, pescados, huevos y lácteos, y 0 para lo demás.

**Agregar un plato:** agrega una fila con `origen_dato` = `receta` y los nutrientes vacíos; luego agrega sus ingredientes en `recetas_componentes.csv` con los gramos tal como se sirven (cocidos). Un componente puede ser otra receta (por ejemplo `arroz_graneado` o `salsa_criolla`).

Después de cambiar los datos, vuelve a correr el seed de la API para cargarlos en la base de datos.
