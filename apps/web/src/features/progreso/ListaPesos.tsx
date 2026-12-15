import { useState } from 'react';

import { textButton } from '../../components/buttonStyles';
import { LineaCarta } from '../../components/LineaCarta';
import { formatWeight } from '../../lib/format';
import type { WeightPoint } from './api';
import { dayLabel, LAST_WEIGHTS, SHOW_FEWER, showAllWeights } from './texts';

const SHOWN_AT_FIRST = 5;

type Props = {
  /** From the oldest to the newest, as the API sends them. */
  points: WeightPoint[];
  today: string;
  onSelect: (point: WeightPoint) => void;
};

export function ListaPesos({ points, today, onSelect }: Props) {
  const [showsAll, setShowsAll] = useState(false);
  const newestFirst = points.toReversed();
  const shown = showsAll ? newestFirst : newestFirst.slice(0, SHOWN_AT_FIRST);

  return (
    <section aria-label={LAST_WEIGHTS} className="mt-6">
      <h3 className="headline text-lg">{LAST_WEIGHTS}</h3>
      <ul className="mt-1">
        {shown.map((point) => (
          <li key={point.date}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => onSelect(point)}
              className="-mx-2 block min-h-11 w-[calc(100%+1rem)] rounded-lg px-2 py-2 text-left hover:bg-surface"
            >
              <LineaCarta
                label={dayLabel(point.date, today)}
                value={formatWeight(point.weight_kg)}
              />
            </button>
          </li>
        ))}
      </ul>
      {points.length > SHOWN_AT_FIRST && (
        <button type="button" className={textButton} onClick={() => setShowsAll(!showsAll)}>
          {showsAll ? SHOW_FEWER : showAllWeights(points.length)}
        </button>
      )}
    </section>
  );
}
