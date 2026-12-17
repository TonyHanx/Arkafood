import { Link } from 'react-router';

import { IconoAtras } from '../../components/iconos';

type Props = {
  to: string;
  label: string;
  state?: unknown;
};

export function EnlaceVolver({ to, label, state }: Props) {
  return (
    <Link
      to={to}
      state={state}
      className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-ink-soft hover:text-ink"
    >
      <IconoAtras className="size-5" />
      {label}
    </Link>
  );
}
