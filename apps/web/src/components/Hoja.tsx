import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';

import { IconoCerrar } from './iconos';

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * A bottom sheet on phones and a centered dialog on desktop. It is open while it is mounted;
 * the native dialog traps the focus, closes with Escape and hides the rest of the page.
 */
export function Hoja({ title, onClose, children }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const pressTarget = useRef<EventTarget | null>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // Not the first field: on phones it would open the keyboard over the sheet.
    titleRef.current?.focus();
    // Closing it before React removes it gives the focus back to the button that opened it.
    return () => dialog?.close();
  }, []);

  function handlePointerDown(event: PointerEvent<HTMLDialogElement>) {
    pressTarget.current = event.target;
  }

  // A selection that starts in a field and ends outside also sends its click to the dialog:
  // only a press that started on the backdrop closes it.
  function handleBackdropClick({ target, currentTarget: dialog }: MouseEvent<HTMLDialogElement>) {
    if (pressTarget.current === dialog && target === dialog) {
      onClose();
    }
  }

  // "close" arrives late: by then this dialog may be open again or already gone.
  function handleNativeClose({ currentTarget: dialog }: SyntheticEvent<HTMLDialogElement>) {
    if (dialog.isConnected && !dialog.open) {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onClick={handleBackdropClick}
      onClose={handleNativeClose}
      className="sheet fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-surface text-ink backdrop:bg-scrim lg:inset-0 lg:m-auto lg:h-fit lg:max-w-md lg:rounded-2xl"
    >
      <div className="px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:px-6 lg:pt-5 lg:pb-6">
        <div className="flex items-start justify-between gap-3">
          <h2
            ref={titleRef}
            id={titleId}
            tabIndex={-1}
            className="headline pt-2 text-xl leading-tight text-balance outline-none"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-ink"
          >
            <IconoCerrar className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
