import type { ReactNode } from 'react';

type Props = {
  message: string;
  action?: ReactNode;
};

export function EstadoVacio({ message, action }: Props) {
  return (
    <div className="border-t border-line py-8">
      <p className="max-w-prose text-ink">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
