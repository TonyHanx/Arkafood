import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';

import { textButton } from '../../components/buttonStyles';
import { formatDay } from '../../lib/dates';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import { useToday } from '../../lib/useToday';
import { HojaAgregar } from '../diario/HojaAgregar';
import { dayFromParams, mealFromParams } from '../diario/navigation';
import { VIEW_DETAIL } from '../diario/texts';
import { type FoodSummary, useFoodCategories, useFoodSearch } from './api';
import { BuscadorAlimentos } from './BuscadorAlimentos';
import { ChipsCategorias } from './ChipsCategorias';
import { ListaResultados } from './ListaResultados';
import { foodLinkState } from './navigation';
import { savedOnDay } from './texts';

const SEARCH_DELAY_MS = 250;
const PARAMS = { query: 'q', category: 'categoria', protein: 'proteina' } as const;
const HIGH_PROTEIN_VALUE = 'alta';

function withParam(params: URLSearchParams, name: string, value: string | undefined) {
  const next = new URLSearchParams(params);
  if (value) {
    next.set(name, value);
  } else {
    next.delete(name);
  }
  return next;
}

export function PaginaAgregar() {
  const today = useToday();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedFood, setSelectedFood] = useState<FoodSummary | null>(null);
  const date = dayFromParams(searchParams, today);
  const [text, setText] = useState(() => searchParams.get(PARAMS.query) ?? '');
  const query = useDebouncedValue(text.trim(), SEARCH_DELAY_MS);
  const categoryId = searchParams.get(PARAMS.category) ?? undefined;
  const highProteinOnly = searchParams.get(PARAMS.protein) === HIGH_PROTEIN_VALUE;

  const categories = useFoodCategories();
  const search = useFoodSearch({ query, categoryId, highProteinOnly });

  // The URL keeps the search, so coming back from a food's detail shows the same results.
  useEffect(() => {
    if ((searchParams.get(PARAMS.query) ?? '') !== query) {
      setSearchParams((params) => withParam(params, PARAMS.query, query), { replace: true });
    }
  }, [query, searchParams, setSearchParams]);

  function setFilter(name: string, value: string | undefined) {
    setSearchParams((params) => withParam(params, name, value), { replace: true });
  }

  function clearFilters() {
    setSearchParams(
      (params) =>
        withParam(withParam(params, PARAMS.category, undefined), PARAMS.protein, undefined),
      { replace: true },
    );
  }

  return (
    <>
      <title>Agregar · ArkaFood</title>
      <div className="max-w-2xl xl:grid xl:max-w-none xl:grid-cols-[minmax(0,42rem)_15rem] xl:grid-rows-[auto_auto_1fr] xl:gap-x-12">
        <div className="xl:col-span-2">
          <h1 className="headline text-2xl">Agregar</h1>
          {date !== today && <p className="text-ink-soft">{savedOnDay(formatDay(date))}</p>}
        </div>
        <BuscadorAlimentos value={text} onChange={setText} />
        <ChipsCategorias
          categories={categories.data ?? []}
          selectedCategoryId={categoryId}
          highProteinOnly={highProteinOnly}
          onSelectCategory={(id) => setFilter(PARAMS.category, id)}
          onToggleHighProtein={() =>
            setFilter(PARAMS.protein, highProteinOnly ? undefined : HIGH_PROTEIN_VALUE)
          }
          className="xl:col-start-2 xl:row-span-2 xl:row-start-2"
        />
        <ListaResultados
          search={search}
          query={query}
          hasFilters={Boolean(categoryId) || highProteinOnly}
          onClearFilters={clearFilters}
          onSelectFood={setSelectedFood}
        />
      </div>
      {selectedFood && (
        <HojaAgregar
          food={selectedFood}
          date={date}
          meal={mealFromParams(searchParams)}
          onClose={() => setSelectedFood(null)}
          link={
            <Link
              to={`/alimentos/${selectedFood.id}`}
              state={foodLinkState(location.search)}
              className={textButton}
            >
              {VIEW_DETAIL}
            </Link>
          }
        />
      )}
    </>
  );
}
