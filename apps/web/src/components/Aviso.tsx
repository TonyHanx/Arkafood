import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { IconoAlerta, IconoCerrar } from './iconos';
import type { Notice } from './notices';

const VISIBLE_MS = 6000;
const ACTION =
  'inline-flex min-h-11 items-center rounded-lg font-semibold underline decoration-2 ' +
  'underline-offset-4 hover:no-underline focus-visible:outline-bg';

type Props = {
  notice: Notice;
  onClose: () => void;
};

export function Aviso({ notice: { message, action, isError = false }, onClose }: Props) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  // Someone reading it or about to press its action gets all the time they need.
  const staysOpen = isError || isHovered || isFocused;

  useEffect(() => {
    if (staysOpen) {
      return;
    }
    const timer = setTimeout(onClose, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [staysOpen, onClose]);

  return (
    <div
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      className="pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-xl bg-ink py-1.5 pr-1.5 pl-4 text-bg"
    >
      {isError && <IconoAlerta className="mr-1.5 size-5 shrink-0" />}
      {/* Errors are long: their action goes below, so the text keeps its width on a phone. */}
      <div className={`flex min-w-0 flex-1 ${isError ? 'flex-col items-start' : 'items-center'}`}>
        <p role={isError ? 'alert' : undefined} className="flex-1 py-1 text-sm">
          {message}
        </p>
        {action &&
          ('to' in action ? (
            <Link to={action.to} onClick={onClose} className={`${ACTION} px-2`}>
              {action.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={action.onPress}
              className={`${ACTION} ${isError ? '' : 'px-2'}`}
            >
              {action.label}
            </button>
          ))}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar aviso"
        className="grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-bg"
      >
        <IconoCerrar className="size-5" />
      </button>
    </div>
  );
}
