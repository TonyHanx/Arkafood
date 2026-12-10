import { useId, useRef, type FormEvent } from 'react';

import { IconoBuscar, IconoCerrar } from '../../components/iconos';
import { CLEAR_SEARCH, SEARCH_LABEL, SEARCH_PLACEHOLDER } from './texts';

type Props = {
  value: string;
  onChange: (value: string) => void;
};

export function BuscadorAlimentos({ value, onChange }: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  function clear() {
    onChange('');
    inputRef.current?.focus();
  }

  // Results update while typing; Enter only closes the mobile keyboard.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    inputRef.current?.blur();
  }

  return (
    <form role="search" className="mt-5" onSubmit={handleSubmit}>
      <label htmlFor={inputId} className="text-sm font-medium text-ink-soft">
        {SEARCH_LABEL}
      </label>
      <div className="relative mt-1.5">
        <IconoBuscar className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-ink-soft" />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={SEARCH_PLACEHOLDER}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={100}
          className="h-14 w-full rounded-xl border-2 border-line bg-surface pr-12 pl-13 text-lg text-ink placeholder:text-ink-soft focus:border-primary [&::-webkit-search-cancel-button]:appearance-none"
        />
        {value && (
          <button
            type="button"
            onClick={clear}
            aria-label={CLEAR_SEARCH}
            className="absolute top-1/2 right-1.5 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-ink-soft hover:text-ink"
          >
            <IconoCerrar className="size-5" />
          </button>
        )}
      </div>
    </form>
  );
}
