import { IconoCheck } from './iconos';

/** Marks an achievement next to its text, never alone. The edge gives gold contrast on light. */
export function Medalla() {
  return (
    <span
      aria-hidden="true"
      className="inline-grid size-4.5 shrink-0 place-items-center rounded-full bg-accent text-on-accent ring-1 ring-accent-edge"
    >
      <IconoCheck className="size-3" strokeWidth={3} />
    </span>
  );
}
