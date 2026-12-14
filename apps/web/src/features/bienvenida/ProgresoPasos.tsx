type Props = {
  step: number;
  total: number;
};

export function ProgresoPasos({ step, total }: Props) {
  return (
    <div className="pb-6">
      <p className="text-sm font-medium text-ink-soft">
        Paso {step} de {total}
      </p>
      <div aria-hidden="true" className="mt-2 flex gap-1.5">
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={`h-1.5 flex-1 rounded-full ${index < step ? 'bg-accent' : 'bg-line'}`}
          />
        ))}
      </div>
    </div>
  );
}
