const SWATCHES = {
  kcal: 'size-3 rounded-sm bg-accent',
  protein: 'size-3 rounded-sm bg-protein',
  target: 'w-5 border-t-2 border-dashed border-ink',
  weight: 'size-2 rounded-full bg-ink-soft',
  average: 'h-1 w-5 rounded-full bg-primary',
} as const;

export type LegendItem = { swatch: keyof typeof SWATCHES; label: string };

type Props = {
  items: readonly LegendItem[];
};

export function Leyenda({ items }: Props) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
      {items.map(({ swatch, label }) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className={SWATCHES[swatch]} />
          {label}
        </li>
      ))}
    </ul>
  );
}
