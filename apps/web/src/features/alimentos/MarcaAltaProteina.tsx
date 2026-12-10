import { HIGH_PROTEIN } from './texts';

/** Gold is a background here, never a text color: on light themes it fails contrast as text. */
export function MarcaAltaProteina() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
      {HIGH_PROTEIN}
    </span>
  );
}
