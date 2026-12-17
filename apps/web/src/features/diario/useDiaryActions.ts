import { type Notice, useNotify } from '../../components/notices';
import { apiSend, isClientError } from '../../lib/api';
import type { components } from '../../lib/api-types';
import { useToday } from '../../lib/useToday';
import type { ExtraServing, FoodSummary } from '../alimentos/api';
import { type DiaryChange, useDiaryChange } from './api';
import {
  type DiaryDay,
  type DiaryMeal,
  type Placement,
  withEntry,
  withoutEntry,
} from './dayEntries';
import type { Meal } from './meals';
import { dayPath } from './navigation';
import {
  type Amount,
  amountInGrams,
  type DiaryEntry,
  entryPortion,
  foodPortion,
  nutrientsFor,
} from './quantity';
import {
  addedToMeal,
  CHANGES_NOT_SAVED,
  CHANGES_SAVED,
  COPY_NOT_UNDONE,
  COPY_UNDONE,
  DAY_COPIED,
  DAY_NOT_COPIED,
  ENTRY_DELETED,
  ENTRY_NOT_DELETED,
  ENTRY_NOT_RESTORED,
  ENTRY_RESTORED,
  GO_TO_DAY,
  GO_TO_TODAY,
  mealCopied,
  mealNotCopied,
  notAdded,
  RETRY,
  UNDO,
} from './texts';

type DiaryEntryResponse = components['schemas']['DiaryEntryResponse'];

const PENDING_PREFIX = 'pending-';
let pendingCount = 0;

function pendingId(): string {
  pendingCount += 1;
  return `${PENDING_PREFIX}${pendingCount}`;
}

/** Added on screen but not yet confirmed: without its real id it cannot be edited. */
export function isPendingEntry({ id }: DiaryEntry): boolean {
  return id.startsWith(PENDING_PREFIX);
}

function withAmount(amount: Amount, servingG: number) {
  return {
    quantity_g: amountInGrams(amount, servingG),
    servings: 'servings' in amount ? amount.servings : null,
  };
}

function pendingEntry(food: FoodSummary, amount: Amount, serving?: ExtraServing): DiaryEntry {
  const portion = foodPortion(food, serving);
  const quantity = withAmount(amount, portion.servingG);
  const nutrients = nutrientsFor(portion, quantity.quantity_g);
  return {
    id: pendingId(),
    food_id: food.id,
    food_name: food.name,
    serving_label: portion.servingLabel,
    serving_g: portion.servingG,
    animal_protein_g: (nutrients.protein_g * food.animal_protein_pct) / 100,
    ...quantity,
    ...nutrients,
  };
}

function withNewAmount(entry: DiaryEntry, amount: Amount): DiaryEntry {
  const quantity = withAmount(amount, entry.serving_g);
  return {
    ...entry,
    ...quantity,
    ...nutrientsFor(entryPortion(entry), quantity.quantity_g),
    animal_protein_g: (entry.animal_protein_g * quantity.quantity_g) / entry.quantity_g,
  };
}

function withoutEntries(day: DiaryDay, placements: Placement[]): DiaryDay {
  return placements.reduce((current, { entry }) => withoutEntry(current, entry.id), day);
}

/** Changes to one day: each one shows at once, says so, and is taken back if it fails. */
export function useDiaryActions(date: string) {
  const today = useToday();
  const notify = useNotify();
  const { mutate } = useDiaryChange();

  function run(
    change: Pick<DiaryChange, 'send' | 'apply' | 'undo'>,
    done: Notice,
    failedMessage: string,
  ) {
    notify(done);
    mutate({
      ...change,
      date,
      onFailure: (error) =>
        notify({
          isError: true,
          message: `${failedMessage} ${error.message}`,
          action: isClientError(error)
            ? undefined
            : { label: RETRY, onPress: () => run(change, done, failedMessage) },
        }),
    });
  }

  /** With `serving`, the amount counts that extra serving instead of the typical one. */
  function addEntry(food: FoodSummary, meal: Meal, amount: Amount, serving?: ExtraServing) {
    const entry = pendingEntry(food, amount, serving);
    const servingId = serving && { serving_id: serving.id };
    run(
      {
        send: () =>
          apiSend('POST', '/diary/entries', {
            date,
            meal,
            food_id: food.id,
            ...amount,
            ...servingId,
          }),
        apply: (day) => withEntry(day, { meal, index: Infinity, entry }),
        undo: (day) => withoutEntry(day, entry.id),
      },
      {
        message: addedToMeal(meal),
        action: {
          label: date === today ? GO_TO_TODAY : GO_TO_DAY,
          to: dayPath(date, today),
        },
      },
      notAdded(food.name),
    );
  }

  function updateEntry(placement: Placement, meal: Meal, amount?: Amount) {
    const { entry } = placement;
    const isMoved = meal !== placement.meal;
    if (!isMoved && !amount) {
      return;
    }
    const changed: Placement = {
      meal,
      index: isMoved ? Infinity : placement.index,
      entry: amount ? withNewAmount(entry, amount) : entry,
    };
    run(
      {
        send: () =>
          apiSend('PATCH', `/diary/entries/${entry.id}`, {
            ...(isMoved && { meal }),
            ...amount,
          }),
        apply: (day) => withEntry(day, changed),
        undo: (day) => withEntry(day, placement),
      },
      { message: CHANGES_SAVED },
      CHANGES_NOT_SAVED,
    );
  }

  function restoreEntry(placement: Placement) {
    run(
      {
        send: () => apiSend('POST', `/diary/entries/${placement.entry.id}/restore`),
        apply: (day) => withEntry(day, placement),
        undo: (day) => withoutEntry(day, placement.entry.id),
      },
      { message: ENTRY_RESTORED },
      ENTRY_NOT_RESTORED,
    );
  }

  function deleteEntry(placement: Placement) {
    run(
      {
        send: () => apiSend('DELETE', `/diary/entries/${placement.entry.id}`),
        apply: (day) => withoutEntry(day, placement.entry.id),
        undo: (day) => withEntry(day, placement),
      },
      {
        message: ENTRY_DELETED,
        action: { label: UNDO, onPress: () => restoreEntry(placement) },
      },
      ENTRY_NOT_DELETED,
    );
  }

  /**
   * Repeats the entries of another day, of one meal or of the whole day. "Deshacer" needs the
   * ids of the copies, so it waits for the API to create them.
   */
  function copyEntries(fromDate: string, meals: DiaryMeal[], meal?: Meal) {
    const copies: Placement[] = meals.flatMap(({ meal: name, entries }) =>
      entries.map((entry) => ({
        meal: name,
        index: Infinity,
        entry: { ...entry, id: pendingId() },
      })),
    );
    let markCreated: (entries: DiaryEntryResponse[]) => void = () => undefined;
    const created = new Promise<DiaryEntryResponse[]>((resolve) => {
      markCreated = resolve;
    });
    run(
      {
        send: async () => {
          const entries = await apiSend<DiaryEntryResponse[]>('POST', `/diary/${date}/copy`, {
            from_date: fromDate,
            ...(meal && { meal }),
          });
          markCreated(entries);
          return entries;
        },
        apply: (day) => copies.reduce(withEntry, day),
        undo: (day) => withoutEntries(day, copies),
      },
      {
        message: meal ? mealCopied(meal) : DAY_COPIED,
        action: { label: UNDO, onPress: () => void created.then(deleteCopies) },
      },
      meal ? mealNotCopied(meal) : DAY_NOT_COPIED,
    );
  }

  function deleteCopies(entries: DiaryEntryResponse[]) {
    const placements = entries.map((entry) => ({ meal: entry.meal, index: Infinity, entry }));
    run(
      {
        send: () => Promise.all(entries.map(({ id }) => apiSend('DELETE', `/diary/entries/${id}`))),
        apply: (day) => withoutEntries(day, placements),
        undo: (day) => placements.reduce(withEntry, day),
      },
      { message: COPY_UNDONE },
      COPY_NOT_UNDONE,
    );
  }

  return { addEntry, updateEntry, deleteEntry, copyEntries };
}
