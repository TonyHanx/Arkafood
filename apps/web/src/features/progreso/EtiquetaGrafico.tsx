type Props = {
  title: string;
  lines: readonly { value: string; name?: string }[];
};

/** What appears over a chart when pointing at a day. */
export function EtiquetaGrafico({ title, lines }: Props) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
      <p className="text-ink-soft">{title}</p>
      {lines.map(({ value, name }) => (
        <p key={name ?? value}>
          <span className="font-semibold">{value}</span>
          {name && <span className="text-ink-soft"> {name}</span>}
        </p>
      ))}
    </div>
  );
}
