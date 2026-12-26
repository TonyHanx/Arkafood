import { FilaDato } from '../../components/FilaDato';
import { unitText } from '../../components/textStyles';
import { formatKcalNumber } from '../../lib/format';
import type { DiaryEntry } from './quantity';
import { entryQuantity } from './texts';
import { isPendingEntry } from './useDiaryActions';

type Props = {
  entry: DiaryEntry;
  isNew: boolean;
  onSelect: () => void;
};

export function FilaRegistro({ entry, isNew, onSelect }: Props) {
  const quantity = entryQuantity(entry);

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      disabled={isPendingEntry(entry)}
      onClick={onSelect}
      className={`-mx-2 block min-h-11 w-[calc(100%+1rem)] rounded-lg px-2 py-2 text-left hover:bg-bg ${isNew ? 'new-entry' : ''}`}
    >
      <FilaDato
        // A long name is cut, but never its quantity.
        label={
          <span className="flex">
            <span className="truncate">{entry.food_name}</span>{' '}
            {quantity && <span className="ml-1 shrink-0">{quantity}</span>}
          </span>
        }
        value={
          <>
            {formatKcalNumber(entry.kcal)} <span className={unitText}>kcal</span>
          </>
        }
      />
    </button>
  );
}
