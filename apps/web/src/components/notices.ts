import { createContext, useContext } from 'react';

type NoticeAction = { label: string; to: string } | { label: string; onPress: () => void };

export type Notice = {
  message: string;
  action?: NoticeAction;
  /** Errors stay until they are closed or another notice takes their place. */
  isError?: boolean;
};

export type Notify = (notice: Notice) => void;

export const NoticeContext = createContext<Notify | null>(null);

/** Shows a short notice at the bottom of the screen; only one at a time. */
export function useNotify(): Notify {
  const notify = useContext(NoticeContext);
  if (!notify) {
    throw new Error('useNotify needs ProveedorAvisos');
  }
  return notify;
}
