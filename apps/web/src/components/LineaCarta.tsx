import type { ReactNode } from 'react';

type Props = {
  label: ReactNode;
  value: ReactNode;
  className?: string;
};

/**
 * A menu-board line: label on the left, value on the right, joined by dot leaders.
 * The label is cut with "…" when it does not fit; the value never shrinks.
 */
export function LineaCarta({ label, value, className = '' }: Props) {
  return (
    <span className={`flex items-baseline gap-1.5 ${className}`}>
      <span className="min-w-0 truncate">{label}</span>
      <span
        aria-hidden="true"
        className="min-w-6 flex-1 border-b-2 border-dotted border-ink-soft/40"
      />
      <span className="shrink-0 tabular-nums">{value}</span>
    </span>
  );
}
