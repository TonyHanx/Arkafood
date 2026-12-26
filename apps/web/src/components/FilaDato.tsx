import type { ReactNode } from 'react';

type Props = {
  label: ReactNode;
  value: ReactNode;
  className?: string;
};

/** Label on the left and value on the right. The label is cut with "…"; the value never shrinks. */
export function FilaDato({ label, value, className = '' }: Props) {
  return (
    <span className={`flex items-baseline justify-between gap-3 ${className}`}>
      <span className="min-w-0 truncate">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </span>
  );
}
