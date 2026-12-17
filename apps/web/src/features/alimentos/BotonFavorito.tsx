import { useState } from 'react';

import { IconoEstrella } from '../../components/iconos';
import { useNotify } from '../../components/notices';
import { useFoodChanges } from './api';
import { FAVORITE, FAVORITE_NOT_SAVED } from './texts';

type Props = {
  foodId: string;
  isFavorite: boolean;
  className?: string;
};

/** Changes at once and goes back if the API says no: a star should not keep you waiting. */
export function BotonFavorito({ foodId, isFavorite: savedFavorite, className = '' }: Props) {
  const [isFavorite, setIsFavorite] = useState(savedFavorite);
  const [lastSaved, setLastSaved] = useState(savedFavorite);
  const { setFavorite } = useFoodChanges();
  const notify = useNotify();
  // The same food may change somewhere else on screen; the newest saved value wins.
  if (savedFavorite !== lastSaved) {
    setLastSaved(savedFavorite);
    setIsFavorite(savedFavorite);
  }

  function toggle() {
    const next = !isFavorite;
    setIsFavorite(next);
    setFavorite(foodId, next).catch((error: Error) => {
      setIsFavorite(!next);
      notify({ isError: true, message: `${FAVORITE_NOT_SAVED} ${error.message}` });
    });
  }

  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      onClick={toggle}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-ink-soft hover:text-ink aria-pressed:text-ink ${className}`}
    >
      <IconoEstrella filled={isFavorite} className="size-5" />
      {FAVORITE}
    </button>
  );
}
