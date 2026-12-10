import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useDebouncedValue } from '../../lib/useDebouncedValue';
import { useFoodCategories, useFoodSearch } from './api';
import { BuscadorAlimentos } from './BuscadorAlimentos';
import { ChipsCategorias } from './ChipsCategorias';
import { ListaResultados } from './ListaResultados';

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
  const [searchParams, setSearchParams] = useSearchParams();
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
        <h1 className="headline text-2xl xl:col-span-2">Agregar</h1>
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
        />
      </div>
    </>
  );
}
