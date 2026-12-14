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
export const FOOD_NOT_FOUND_TITLE = 'No encontramos este alimento';
export const FOOD_NOT_FOUND_MESSAGE = 'Puede que el enlace esté incompleto. Búscalo de nuevo.';
export const SEARCH_FOODS = 'Buscar alimentos';
export const ARCHIVED_NOTICE = 'Este alimento ya no aparece en la búsqueda.';
export const ADD = 'Agregar';
export const RECIPE_TITLE = 'Qué incluye este plato';
export const RECIPE_HINT = 'Ingredientes de la receta, en gramos tal como se sirven.';
export const NUTRIENTS_CAPTION = 'Nutrientes por porción y por 100 g';
export const DATA_ORIGIN_TITLE = 'De dónde sale este valor';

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
    title: 'Alimento personalizado',
    explanation: 'Lo creaste tú, con los valores que ingresaste.',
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
