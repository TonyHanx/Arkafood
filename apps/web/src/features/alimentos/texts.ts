import { formatNumber } from '../../lib/format';
import type { DataOrigin, ProteinGroup } from './api';

export const SEARCH_LABEL = 'Busca un alimento o plato';
export const SEARCH_PLACEHOLDER = 'Lomo saltado, pan francés, huevo…';
export const CLEAR_SEARCH = 'Borrar la búsqueda';
export const FILTERS_LABEL = 'Filtros';
export const HIGH_PROTEIN = 'Alto en proteína';
export const SHOW_MORE = 'Mostrar más alimentos';
export const SEARCHING = 'Buscando…';
export const RESULTS_LABEL = 'Resultados';
export const CLEAR_FILTERS = 'Quitar filtros';
export const NO_MATCHES_FOR_FILTERS = 'No hay alimentos con estos filtros.';
export const BACK_TO_SEARCH = 'Volver a la búsqueda';
export const BACK_TO_FOOD = 'Volver al alimento';
export const FOOD_NOT_FOUND_TITLE = 'No encontramos este alimento';
export const FOOD_NOT_FOUND_MESSAGE = 'Puede que el enlace esté incompleto. Búscalo de nuevo.';
export const SEARCH_FOODS = 'Buscar alimentos';
export const ARCHIVED_NOTICE = 'Este alimento ya no aparece en la búsqueda.';
export const ADD = 'Agregar';
export const RECIPE_TITLE = 'Qué incluye este plato';
export const RECIPE_HINT = 'Ingredientes de la receta, en gramos tal como se sirven.';
export const NUTRIENTS_CAPTION = 'Nutrientes por porción y por 100 g';
export const DATA_ORIGIN_TITLE = 'De dónde sale este valor';
export const CREATE_FOOD = 'Crear alimento';
export const NEW_FOOD_TITLE = 'Nuevo alimento';
export const EDIT_FOOD_TITLE = 'Editar alimento';
export const FORM_LEAD = 'Copia los valores de la etiqueta. Solo tú verás este alimento.';
export const NAME = 'Nombre';
export const CATEGORY = 'Categoría';
export const CHOOSE_CATEGORY = 'Elige una categoría';
export const SERVING_TITLE = 'Porción típica';
export const SERVING_LABEL = 'Nombre de la porción';
export const SERVING_LABEL_HINT = 'Por ejemplo, 1 scoop, 1 unidad o 1 vaso.';
export const SERVING_GRAMS = 'Gramos';
export const NUTRIENTS_TITLE = 'Valores nutricionales';
export const LABEL_VALUES = 'Los valores de la etiqueta son';
export const PER_SERVING = 'Por porción';
export const PER_100_G = 'Por 100 g';
export const ENERGY = 'Energía';
export const PROTEIN = 'Proteína';
export const CARBS = 'Carbohidratos totales (incluye fibra)';
export const FAT = 'Grasa';
export const FIBER = 'Fibra (opcional)';
export const ALCOHOL = 'Alcohol (opcional)';
export const PROTEIN_SOURCE = 'De dónde viene la proteína';
export const PROTEIN_SOURCE_OPTIONS = [
  { value: 'animal', label: 'Animal' },
  { value: 'vegetal', label: 'Vegetal' },
  { value: 'mixta', label: 'Mixta' },
] as const;
export const ANIMAL_PERCENT = 'Parte de origen animal';
export const ANIMAL_PERCENT_HINT = 'Por ejemplo, 50 % si lleva tanta leche como soya.';
export const EXTRA_SERVINGS_TITLE = 'Otras porciones';
export const EXTRA_SERVINGS_HINT =
  'Opcional. Por ejemplo, 1 cucharada de 10 g, para registrar con ella.';
export const ADD_SERVING = 'Agregar otra porción';
export const PREVIEW_TITLE = 'Así se verá en tu búsqueda';
export const UNNAMED_FOOD = 'Tu alimento';
export const UNNAMED_SERVING = 'una porción';
export const PREVIEW_EMPTY = 'Completa la porción y los valores para ver cómo queda.';
export const SAVE_FOOD = 'Guardar alimento';
export const SAVING = 'Guardando…';
export const CANCEL = 'Cancelar';
export const SAVE_ANYWAY = 'Guardar de todas formas';
export const FOOD_CREATED = 'Alimento creado';
export const CHANGES_SAVED = 'Cambios guardados';
export const FOOD_DELETED = 'Alimento eliminado';
export const FOOD_NOT_DELETED = 'No se eliminó el alimento.';
export const FOOD_RESTORED = 'Alimento restaurado';
export const FOOD_NOT_RESTORED = 'No se restauró el alimento.';
export const CREATED_BY_YOU = 'Creado por ti';
export const EDIT = 'Editar';
export const DELETE = 'Eliminar';
export const UNDO = 'Deshacer';
export const FAVORITE = 'Favorito';
export const FAVORITE_NOT_SAVED = 'No se guardó el favorito.';
export const NOT_EDITABLE_TITLE = 'Este alimento no se puede editar';
export const NOT_EDITABLE_MESSAGE = 'Solo puedes editar los alimentos que creaste.';
export const RECENT = 'Recientes';
export const FAVORITES = 'Favoritos';
export const CREATED_BY_YOU_LIST = 'Creados por ti';
export const ALL_FOODS = 'Todos los alimentos';
export const SHOW_LESS = 'Ver menos';

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count.toLocaleString('es-PE')} ${count === 1 ? singular : pluralForm}`;
}

export function resultsSummary(total: number, query: string): string {
  if (!query) {
    return plural(total, 'alimento', 'alimentos');
  }
  return `${plural(total, 'resultado', 'resultados')} para «${query}»`;
}

export function savedOnDay(day: string): string {
  return `Se guardará en el ${day}.`;
}

export function createNamed(name: string): string {
  return `Crear «${name}»`;
}

export function showAll(count: number): string {
  return `Ver los ${count.toLocaleString('es-PE')}`;
}

export function servingOption(label: string, grams: string): string {
  return `${label} (${grams})`;
}

export function extraServingTitle(position: number): string {
  return `Porción extra ${position}`;
}

export function removeServing(position: number): string {
  return `Quitar la porción ${position}`;
}

export function expectedKcalText(kcal: string, isPer100g: boolean): string {
  return `Con esos macros serían unas ${kcal} ${isPer100g ? 'por cada 100 g' : 'por porción'}.`;
}

export function per100gLine(kcal: string, protein: string): string {
  return `Por 100 g: ${kcal} y ${protein} de proteína.`;
}

/** "2 × 1 unidad", "1 plato" or "45 g": how much was logged the last time. */
export function lastAmountText(servings: number | null, label: string, grams: string): string {
  if (servings === null) {
    return `La última vez: ${grams}`;
  }
  return `La última vez: ${servings === 1 ? label : `${formatNumber(servings)} × ${label}`}`;
}

export function noResultsMessage(query: string): string {
  return `No encontramos «${query}». Revisa cómo se escribe o crea el alimento.`;
}

/** Protein goes first: on narrow screens the line is cut at the end, never at the protein. */
export function proteinInServing(protein: string, servingLabel: string): string {
  return `${protein} de proteína en ${servingLabel}`;
}

export function servingCaption(servingLabel: string, servingGrams: string): string {
  return `en ${servingLabel} (${servingGrams})`;
}

export const DATA_ORIGINS: Record<DataOrigin, { title: string; explanation: string }> = {
  referencia: {
    title: 'Valor de referencia',
    explanation: 'Valor típico de las tablas de composición para este alimento.',
  },
  estimado: {
    title: 'Valor estimado',
    explanation: 'Se estimó a partir de alimentos parecidos; tómalo como aproximado.',
  },
  receta: {
    title: 'Calculado desde su receta',
    explanation:
      'Suma los ingredientes de una receta casera; puede variar entre 20 y 30 % según quién lo prepare.',
  },
  usuario: {
    title: 'Valores de tu etiqueta',
    explanation: 'Los ingresaste tú. Si algo no cuadra, edita el alimento.',
  },
};

export function proteinSourceText(group: ProteinGroup, animalPercent: string): string {
  switch (group) {
    case null:
      return 'Aporta menos de 1 g de proteína por 100 g.';
    case 'vegetal':
      return 'Proteína vegetal.';
    case 'animal':
      return `Proteína animal: ${animalPercent} de origen animal.`;
    case 'mixta':
      return `Proteína mixta: ${animalPercent} de origen animal.`;
  }
}
