import { formatGrams, formatKcal } from '../../lib/format';
import type { FoodDetail } from './api';
import { NUTRIENTS_CAPTION } from './texts';

type Nutrients = FoodDetail['per_100g'];

type Row = {
  label: string;
  format: (nutrients: Nutrients) => string;
};

const ROWS: Row[] = [
  { label: 'Energía', format: (nutrients) => formatKcal(nutrients.kcal) },
  { label: 'Proteína', format: (nutrients) => formatGrams(nutrients.protein_g) },
  { label: 'Carbohidratos', format: (nutrients) => formatGrams(nutrients.carbs_g) },
  { label: 'Grasa', format: (nutrients) => formatGrams(nutrients.fat_g) },
  { label: 'Fibra', format: (nutrients) => formatGrams(nutrients.fiber_g) },
];
const ALCOHOL_ROW: Row = {
  label: 'Alcohol',
  format: (nutrients) => formatGrams(nutrients.alcohol_g),
};

type Props = {
  food: FoodDetail;
};

export function TablaNutrientes({ food }: Props) {
  const rows = food.per_100g.alcohol_g > 0 ? [...ROWS, ALCOHOL_ROW] : ROWS;

  return (
    <table className="mt-8 w-full text-left">
      <caption className="sr-only">{NUTRIENTS_CAPTION}</caption>
      <thead>
        <tr className="border-b-2 border-ink text-sm">
          <th scope="col" className="py-2 font-medium text-ink-soft">
            <span className="sr-only">Nutriente</span>
          </th>
          <th scope="col" className="py-2 text-right font-semibold">
            {food.serving_label}
          </th>
          <th scope="col" className="py-2 pl-4 text-right font-medium text-ink-soft">
            100 g
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-b border-line">
            <th scope="row" className="py-2.5 font-normal">
              {row.label}
            </th>
            <td className="py-2.5 text-right font-semibold tabular-nums">
              {row.format(food.per_serving)}
            </td>
            <td className="py-2.5 pl-4 text-right text-ink-soft tabular-nums">
              {row.format(food.per_100g)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
