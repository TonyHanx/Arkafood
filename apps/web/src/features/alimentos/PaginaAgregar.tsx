import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';

import { secondaryButton, textButton } from '../../components/buttonStyles';
import { IconoEditar, IconoMas, IconoSiguiente } from '../../components/iconos';
import { formatDay } from '../../lib/dates';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import { useToday } from '../../lib/useToday';
import { HojaAgregar } from '../diario/HojaAgregar';
import { HojaComidaGuardada } from '../diario/HojaComidaGuardada';
import { dayFromParams, mealFromParams } from '../diario/navigation';
import type { SavedMeal } from '../diario/savedMeals';
import { VIEW_DETAIL } from '../diario/texts';
import {
  type FoodSummary,
  isOwnFood,
  type LastAmount,
  useFoodCategories,
  useFoodSearch,
} from './api';
import { BuscadorAlimentos } from './BuscadorAlimentos';
import { ChipsCategorias } from './ChipsCategorias';
import { ListaResultados } from './ListaResultados';
import {
  editFoodPath,
  editLinkState,
  foodLinkState,
  foodPath,
  foodToAdd,
  newFoodPath,
} from './navigation';
import { CREATE_FOOD, createNamed, EDIT, savedOnDay } from './texts';
import { TusAlimentos } from './TusAlimentos';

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

type Selection = { food: FoodSummary; lastAmount?: LastAmount };

export function PaginaAgregar() {
  const today = useToday();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // A food just created comes back here with its quantity sheet open.
  const [selection, setSelection] = useState<Selection | null>(() => {
    const created = foodToAdd(location.state);
    return created ? { food: created } : null;
  });
  const [savedMeal, setSavedMeal] = useState<SavedMeal | null>(null);
  const date = dayFromParams(searchParams, today);
  const [text, setText] = useState(() => searchParams.get(PARAMS.query) ?? '');
  const query = useDebouncedValue(text.trim(), SEARCH_DELAY_MS);
  const categoryId = searchParams.get(PARAMS.category) ?? undefined;
  const highProteinOnly = searchParams.get(PARAMS.protein) === HIGH_PROTEIN_VALUE;

  const hasFilters = Boolean(categoryId) || highProteinOnly;
  const categories = useFoodCategories();
  const search = useFoodSearch({ query, categoryId, highProteinOnly });
  const linkState = foodLinkState(location.search);

  // Once open, a reload or a step back in history should not open the sheet again.
  useEffect(() => {
    if (foodToAdd(location.state)) {
      void navigate({ search: location.search }, { replace: true, state: null });
    }
  }, [location, navigate]);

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
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h1 className="headline text-2xl">Agregar</h1>
            <Link to={newFoodPath()} state={linkState} className={textButton}>
              <IconoMas className="size-5" />
              {CREATE_FOOD}
            </Link>
          </div>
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
        <div>
          {!text.trim() && !hasFilters && (
            <TusAlimentos onSelect={setSelection} onSelectMeal={setSavedMeal} />
          )}
          <ListaResultados
            search={search}
            query={query}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
            onSelectFood={(food) => setSelection({ food })}
            createAction={
              <Link to={newFoodPath(query)} state={linkState} className={secondaryButton}>
                {createNamed(query)}
              </Link>
            }
          />
        </div>
      </div>
      {savedMeal && (
        <HojaComidaGuardada
          savedMeal={savedMeal}
          date={date}
          meal={mealFromParams(searchParams)}
          onClose={() => setSavedMeal(null)}
        />
      )}
      {selection && (
        <HojaAgregar
          food={selection.food}
          lastAmount={selection.lastAmount}
          date={date}
          meal={mealFromParams(searchParams)}
          onClose={() => setSelection(null)}
          links={
            <>
              <Link to={foodPath(selection.food.id)} state={linkState} className={textButton}>
                {VIEW_DETAIL}
                <IconoSiguiente className="size-4" strokeWidth={2.25} />
              </Link>
              {isOwnFood(selection.food) && (
                <Link
                  to={editFoodPath(selection.food.id)}
                  state={editLinkState(linkState.backTo)}
                  className={textButton}
                >
                  <IconoEditar className="size-4" />
                  {EDIT}
                </Link>
              )}
            </>
          }
        />
      )}
    </>
  );
}
