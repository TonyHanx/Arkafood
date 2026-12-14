import { type ReactNode, useCallback, useState } from 'react';

import { Aviso } from './Aviso';
import { type Notice, NoticeContext } from './notices';

type Props = {
  children: ReactNode;
};

export function ProveedorAvisos({ children }: Props) {
  const [current, setCurrent] = useState<{ id: number; notice: Notice } | null>(null);

  const notify = useCallback((notice: Notice) => {
    setCurrent((previous) => ({ id: (previous?.id ?? 0) + 1, notice }));
  }, []);
  const close = useCallback(() => setCurrent(null), []);

  return (
    <NoticeContext value={notify}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 flex justify-center px-4 lg:bottom-6 lg:left-60"
      >
        {current && <Aviso key={current.id} notice={current.notice} onClose={close} />}
      </div>
    </NoticeContext>
  );
}
