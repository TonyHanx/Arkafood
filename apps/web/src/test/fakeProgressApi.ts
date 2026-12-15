import type { DayStats, StatsSummary, WeightPoint } from '../features/progreso/api';
import { addDays, daysBetween, todayInLima } from '../lib/dates';
import { CASE_A_TARGETS } from './fakeAccountApi';
import type { FetchHandler } from './mockFetch';
import { errorResponse, jsonResponse } from './responses';

const NO_INTAKE = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, alcohol_g: 0 };

type Intake = { kcal: number; protein_g: number };

type Options = {
  /** Kilograms by date. */
  weights?: Record<string, number>;
  /** What was eaten by date; the other days have no entries. */
  intake?: Record<string, Intake>;
  summary?: Partial<StatsSummary>;
};

function round(value: number, places: number): number {
  return Number(value.toFixed(places));
}

function weightPoints(weights: Map<string, number>): WeightPoint[] {
  const dates = [...weights.keys()].sort();
  return dates.map((date) => {
    const window = dates.filter((other) => other <= date && daysBetween(other, date) < 7);
    const total = window.reduce((sum, other) => sum + (weights.get(other) ?? 0), 0);
    return {
      date,
      weight_kg: weights.get(date) ?? 0,
      average_kg: round(total / window.length, 2),
    };
  });
}

function dayStats(date: string, intake: Intake | undefined): DayStats {
  const { kcal, protein_g, carbs_g, fat_g, fiber_g } = CASE_A_TARGETS;
  return {
    date,
    has_entries: intake !== undefined,
    targets: { kcal, protein_g, carbs_g, fat_g, fiber_g },
    totals: { ...NO_INTAKE, ...intake },
    animal_g: 0,
    plant_g: intake?.protein_g ?? 0,
  };
}

/** Answers like the weight and statistics endpoints and remembers the weights. */
export function createProgressApi({ weights = {}, intake = {}, summary }: Options = {}) {
  const saved = new Map(Object.entries(weights));
  /** The test decides when a change moves the targets: the rule belongs to the API. */
  const server: { newTargetKcal: number | null } = { newTargetKcal: null };

  const handler: FetchHandler = (url, { method, body }) => {
    const path = url.pathname.replace('/api/v1', '');
    const [, resource, date = ''] = path.split('/');
    if (path === '/stats/daily') {
      const from = url.searchParams.get('from') ?? '';
      const length = daysBetween(from, url.searchParams.get('to') ?? '') + 1;
      const dates = Array.from({ length }, (_, index) => addDays(from, index));
      return jsonResponse(dates.map((day) => dayStats(day, intake[day])));
    }
    if (path === '/stats/summary') {
      const today = todayInLima();
      const empty: StatsSummary = {
        start_date: addDays(today, -Number(url.searchParams.get('days'))),
        end_date: addDays(today, -1),
        logged_days: 0,
        averages: null,
        kcal_on_target: null,
        protein_on_target: null,
      };
      return jsonResponse({ ...empty, ...summary });
    }
    if (resource !== 'weights') {
      return undefined;
    }
    if (method === 'PUT') {
      const { weight_kg } = body as { weight_kg: number };
      saved.set(date, weight_kg);
      return jsonResponse({ date, weight_kg, new_target_kcal: server.newTargetKcal });
    }
    if (method === 'DELETE') {
      if (saved.size === 1) {
        const message = 'Es tu único peso registrado. Puedes corregirlo, pero no eliminarlo.';
        return errorResponse(409, 'conflict', message);
      }
      saved.delete(date);
      return jsonResponse({ new_target_kcal: server.newTargetKcal });
    }
    return jsonResponse(weightPoints(saved));
  };
  return { handler, server };
}
