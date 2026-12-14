type Props = {
  value: number;
  max: number;
  /** Fill color, as a background class of the design tokens. */
  fill: 'bg-accent' | 'bg-protein' | 'bg-carbs' | 'bg-fat';
  className?: string;
};

/** Decorative on purpose: whoever uses it writes the value next to it. */
export function BarraProgreso({ value, max, fill, className = '' }: Props) {
  const percent = max > 0 ? Math.min((value / max) * 100, 100) : 0;

  return (
    <div aria-hidden="true" className={`overflow-hidden rounded-full bg-line ${className}`}>
      <div
        className={`h-full rounded-full transition-[width] duration-400 ${fill}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
