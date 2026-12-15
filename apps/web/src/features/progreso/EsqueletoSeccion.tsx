import { useDelayedFlag } from '../../lib/useDelayedFlag';

const DELAY_MS = 300;

export function EsqueletoSeccion() {
  const isSlow = useDelayedFlag(true, DELAY_MS);

  return (
    isSlow && (
      <div aria-hidden="true" className="mt-3">
        <div className="h-5 w-40 animate-pulse rounded bg-line" />
        <div className="mt-2 h-11 w-28 animate-pulse rounded bg-line" />
        <div className="mt-6 h-52 w-full animate-pulse rounded bg-line" />
      </div>
    )
  );
}
