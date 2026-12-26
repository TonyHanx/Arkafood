import { useRef } from 'react';
import { Link, useNavigate } from 'react-router';

import { textButton } from '../../components/buttonStyles';
import { IconoAtras, IconoSiguiente } from '../../components/iconos';
import { addDays, formatDayTitle, isIsoDate } from '../../lib/dates';
import { dayPath } from './navigation';
import { CHOOSE_DAY, GO_TO_TODAY, NEXT_DAY, PREVIOUS_DAY } from './texts';

// On phones it sits on the summary board; on desktop, on the page.
const HOVER = 'hover:bg-bg lg:hover:bg-surface';
const ARROW =
  `grid size-11 shrink-0 place-items-center rounded-lg text-ink ${HOVER} ` +
  'aria-disabled:cursor-not-allowed aria-disabled:text-ink-soft/50 aria-disabled:hover:bg-transparent';

type Props = {
  date: string;
  today: string;
};

export function NavegadorFecha({ date, today }: Props) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const isToday = date === today;

  function goTo(day: string) {
    if (isIsoDate(day) && day <= today) {
      void navigate(dayPath(day, today));
    }
  }

  function openPicker() {
    try {
      inputRef.current?.showPicker();
    } catch {
      // Without showPicker, the field itself lets people type the date.
      inputRef.current?.focus();
    }
  }

  return (
    <header>
      <div className="-mx-2 flex items-center justify-between lg:justify-start lg:gap-2">
        <button
          type="button"
          aria-label={PREVIOUS_DAY}
          onClick={() => goTo(addDays(date, -1))}
          className={ARROW}
        >
          <IconoAtras />
        </button>
        <div className="relative">
          <h1 className="headline text-lg lg:text-2xl">
            <button
              type="button"
              title={CHOOSE_DAY}
              onClick={openPicker}
              className={`min-h-11 rounded-lg px-2 leading-tight ${HOVER}`}
            >
              {formatDayTitle(date)}
            </button>
          </h1>
          <input
            ref={inputRef}
            type="date"
            aria-label={CHOOSE_DAY}
            tabIndex={-1}
            value={date}
            max={today}
            onChange={(event) => goTo(event.target.value)}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0"
          />
        </div>
        {/* Not "disabled": reaching today with the keyboard would lose the focus. */}
        <button
          type="button"
          aria-label={NEXT_DAY}
          aria-disabled={isToday}
          onClick={() => goTo(addDays(date, 1))}
          className={ARROW}
        >
          <IconoSiguiente />
        </button>
      </div>
      {!isToday && (
        <p className="text-center lg:text-left">
          <Link to="/" className={textButton}>
            {GO_TO_TODAY}
          </Link>
        </p>
      )}
    </header>
  );
}
