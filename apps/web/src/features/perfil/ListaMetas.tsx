import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams, formatKcalNumber } from '../../lib/format';
import type { Targets } from './api';

const NUTRIENTS = [
  { name: 'protein_g', label: 'Proteína' },
  { name: 'carbs_g', label: 'Carbohidratos' },
  { name: 'fat_g', label: 'Grasa' },
  { name: 'fiber_g', label: 'Fibra' },
] as const;

type NutrientName = (typeof NUTRIENTS)[number]['name'];

type Props = {
  targets: Pick<Targets, 'kcal' | NutrientName>;
  kcalExplanation?: string;
  explanations?: Record<NutrientName, string>;
};

/** The daily targets, written like the menu of the day: name, dot leaders and amount. */
export function ListaMetas({ targets, kcalExplanation, explanations }: Props) {
  return (
    <div>
      <p>
        <span className="scoreboard text-hero lg:text-hero-lg">
          {formatKcalNumber(targets.kcal)}
        </span>
        <span className="headline ml-2 text-xl">kcal al día</span>
      </p>
      {kcalExplanation && <p className="mt-2 text-ink-soft">{kcalExplanation}</p>}
      <ul className="mt-5 grid gap-3">
        {NUTRIENTS.map(({ name, label }) => (
          <li key={name}>
            <LineaCarta
              label={label}
              value={<span className="font-semibold">{formatGrams(targets[name])}</span>}
              className="text-lg"
            />
            {explanations && <p className="text-sm text-ink-soft">{explanations[name]}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
