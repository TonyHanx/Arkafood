import type { ComponentProps } from 'react';

import { BarraProgreso } from '../../components/BarraProgreso';
import { formatKcalNumber as formatWhole } from '../../lib/format';

type Props = {
  name: string;
  value: number;
  target: number;
  fill: ComponentProps<typeof BarraProgreso>['fill'];
};

export function FilaMacro({ name, value, target, fill }: Props) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span className="flex-1 font-medium">{name}</span>
      <span aria-hidden="true">
        <span className="font-semibold">{formatWhole(value)}</span>
        <span className="text-ink-soft"> / {formatWhole(target)} g</span>
      </span>
      <span className="sr-only">
        : {formatWhole(value)} de {formatWhole(target)} g
      </span>
      <BarraProgreso value={value} max={target} fill={fill} className="h-2 w-20 lg:w-28" />
    </li>
  );
}
