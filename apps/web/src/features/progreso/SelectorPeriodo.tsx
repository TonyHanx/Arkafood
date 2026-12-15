import { useId } from 'react';

import { IconoCheck } from '../../components/iconos';
import { periodLabel } from './texts';

type Props<Days extends number> = {
  legend: string;
  options: readonly Days[];
  selected: Days;
  onSelect: (days: Days) => void;
};

export function SelectorPeriodo<Days extends number>({
  legend,
  options,
  selected,
  onSelect,
}: Props<Days>) {
  const name = useId();

  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex gap-2">
        {options.map((days) => (
          <label
            key={days}
            className="relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 border-line bg-surface px-4 text-sm font-medium not-has-checked:hover:border-ink-soft has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name={name}
              checked={days === selected}
              onChange={() => onSelect(days)}
              className="sr-only"
            />
            {days === selected && <IconoCheck className="-ml-1 size-4" />}
            {periodLabel(days)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
