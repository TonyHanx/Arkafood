import { useId } from 'react';

import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams, formatKcal } from '../../lib/format';
import { type LabelPreview, looksHighProtein } from './foodForm';
import { MarcaAltaProteina } from './MarcaAltaProteina';
import {
  PREVIEW_EMPTY,
  PREVIEW_TITLE,
  per100gLine,
  proteinInServing,
  UNNAMED_FOOD,
  UNNAMED_SERVING,
} from './texts';

type Props = {
  name: string;
  preview: LabelPreview | undefined;
};

/** The food as a line of the menu, the same way the search will show it. */
export function VistaPreviaAlimento({ name, preview }: Props) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="text-sm font-medium text-ink-soft">
        {PREVIEW_TITLE}
      </h2>
      {preview ? (
        <>
          <div className="mt-2 border-y border-line py-3">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-ink">{name.trim() || UNNAMED_FOOD}</span>
              {looksHighProtein(preview) && <MarcaAltaProteina />}
            </p>
            <LineaCarta
              className="mt-1 text-sm text-ink-soft"
              label={proteinInServing(
                formatGrams(preview.perServing.protein_g),
                preview.servingLabel || UNNAMED_SERVING,
              )}
              value={
                <span className="font-semibold text-ink">
                  {formatKcal(preview.perServing.kcal)}
                </span>
              }
            />
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            {per100gLine(formatKcal(preview.per100g.kcal), formatGrams(preview.per100g.protein_g))}
          </p>
        </>
      ) : (
        <p className="mt-2 border-y border-line py-3 text-ink-soft">{PREVIEW_EMPTY}</p>
      )}
    </section>
  );
}
