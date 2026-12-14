import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';

import { primaryButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import { IconoAtras } from '../../components/iconos';
import { ApiError } from '../../lib/api';
import { formatGrams, formatKcalNumber, formatPercent } from '../../lib/format';
import { useDelayedFlag } from '../../lib/useDelayedFlag';
import { useToday } from '../../lib/useToday';
import { HojaAgregar } from '../diario/HojaAgregar';
import { dayFromParams, mealFromParams } from '../diario/navigation';
import { type FoodDetail, useFood, useFoodCategories } from './api';
import { ListaIngredientes } from './ListaIngredientes';
import { MarcaAltaProteina } from './MarcaAltaProteina';
import { backToSearch, searchParamsOf } from './navigation';
import { TablaNutrientes } from './TablaNutrientes';
import {
  ADD,
  ARCHIVED_NOTICE,
  BACK_TO_SEARCH,
  DATA_ORIGIN_TITLE,
  DATA_ORIGINS,
  FOOD_NOT_FOUND_MESSAGE,
  FOOD_NOT_FOUND_TITLE,
  SEARCH_FOODS,
  proteinSourceText,
  servingCaption,
} from './texts';

const SKELETON_DELAY_MS = 300;

/** A malformed id gets a 422 from the API; for the person it is the same missing page. */
function isMissingFood(error: Error): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 422);
}

export function PaginaDetalleAlimento() {
  const { id = '' } = useParams();
  const routerState: unknown = useLocation().state;
  const backTo = backToSearch(routerState);
  const food = useFood(id);
  const showSkeleton = useDelayedFlag(food.isPending, SKELETON_DELAY_MS);

  return (
    <div className="max-w-5xl">
      <Link
        to={backTo}
        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-ink-soft hover:text-ink"
      >
        <IconoAtras className="size-5" />
        {BACK_TO_SEARCH}
      </Link>
      {food.isSuccess ? (
        <FichaAlimento food={food.data} backTo={backTo} />
      ) : food.isError && isMissingFood(food.error) ? (
        <AlimentoNoEncontrado />
      ) : food.isError ? (
        <EstadoError
          message={food.error.message}
          onRetry={() => void food.refetch()}
          isRetrying={food.isFetching}
        />
      ) : (
        showSkeleton && <EsqueletoFicha />
      )}
    </div>
  );
}

type FichaProps = {
  food: FoodDetail;
  backTo: string;
};

function FichaAlimento({ food, backTo }: FichaProps) {
  const today = useToday();
  const [isAdding, setIsAdding] = useState(false);
  const target = searchParamsOf(backTo);
  const categories = useFoodCategories();
  const categoryName = categories.data?.find(({ id }) => id === food.category_id)?.name;
  const origin = DATA_ORIGINS[food.data_origin];

  return (
    <article className="mt-2">
      <title>{`${food.name} · ArkaFood`}</title>
      <header>
        <h1 className="headline max-w-3xl text-2xl text-balance">{food.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {categoryName && <p className="text-ink-soft">{categoryName}</p>}
          {food.high_protein && <MarcaAltaProteina />}
        </div>
        {food.is_archived && <p className="mt-3 text-sm text-ink-soft">{ARCHIVED_NOTICE}</p>}
      </header>

      <div className="lg:grid lg:grid-cols-2 lg:gap-x-16">
        <div>
          <p className="mt-8">
            <span className="headline text-hero lg:text-hero-lg">
              {formatKcalNumber(food.per_serving.kcal)}
            </span>
            <span className="headline ml-2 text-xl">kcal</span>
          </p>
          <p className="mt-1 text-ink-soft">
            {servingCaption(food.serving_label, formatGrams(food.serving_g))}
          </p>
          <p className="mt-4 text-lg">
            <span className="font-semibold">{formatGrams(food.per_serving.protein_g)}</span> de
            proteína.{' '}
            {proteinSourceText(food.protein_group, formatPercent(food.animal_protein_pct))}
          </p>
          {!food.is_archived && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setIsAdding(true)}
              className={`${primaryButton} mt-6 w-full sm:w-auto sm:px-10`}
            >
              {ADD}
            </button>
          )}
          <TablaNutrientes food={food} />
        </div>

        <div className="lg:pt-8">
          <section className="mt-10 lg:mt-0">
            <h2 className="headline text-xl">{DATA_ORIGIN_TITLE}</h2>
            <p className="mt-2 font-semibold">{origin.title}</p>
            <p className="mt-1 max-w-prose text-ink-soft">{origin.explanation}</p>
            {food.notes && <p className="mt-3 max-w-prose">{food.notes}</p>}
          </section>
          {food.components.length > 0 && (
            <ListaIngredientes components={food.components} linkState={{ backTo }} />
          )}
        </div>
      </div>
      {isAdding && (
        <HojaAgregar
          food={food}
          date={dayFromParams(target, today)}
          meal={mealFromParams(target)}
          onClose={() => setIsAdding(false)}
        />
      )}
    </article>
  );
}

function AlimentoNoEncontrado() {
  return (
    <div className="mt-2">
      <title>{`${FOOD_NOT_FOUND_TITLE} · ArkaFood`}</title>
      <h1 className="headline text-2xl">{FOOD_NOT_FOUND_TITLE}</h1>
      <p className="mt-2 text-ink-soft">{FOOD_NOT_FOUND_MESSAGE}</p>
      <Link to="/agregar" className={`${primaryButton} mt-6`}>
        {SEARCH_FOODS}
      </Link>
    </div>
  );
}

function EsqueletoFicha() {
  return (
    <div aria-hidden="true" className="mt-2">
      <div className="h-9 w-3/4 animate-pulse rounded bg-line" />
      <div className="mt-10 h-14 w-40 animate-pulse rounded bg-line" />
      <div className="mt-8 h-48 w-full max-w-md animate-pulse rounded bg-line" />
    </div>
  );
}
