import type { ReactNode } from 'react';

import { IconoCheck } from '../../components/iconos';
import type { FoodCategory } from './api';
import { FILTERS_LABEL, HIGH_PROTEIN } from './texts';

type Props = {
  categories: FoodCategory[];
  selectedCategoryId?: string;
  highProteinOnly: boolean;
  onSelectCategory: (categoryId: string | undefined) => void;
  onToggleHighProtein: () => void;
  className?: string;
};

export function ChipsCategorias({
  categories,
  selectedCategoryId,
  highProteinOnly,
  onSelectCategory,
  onToggleHighProtein,
  className = '',
}: Props) {
  return (
    <div
      role="group"
      aria-label={FILTERS_LABEL}
      className={`-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] xl:mx-0 xl:mt-5 xl:flex-wrap xl:content-start xl:overflow-visible xl:px-0 ${className}`}
    >
      <Chip pressed={highProteinOnly} onClick={onToggleHighProtein}>
        {HIGH_PROTEIN}
      </Chip>
      <span aria-hidden="true" className="my-2 w-px shrink-0 bg-line xl:my-1 xl:h-px xl:w-full" />
      {categories.map((category) => {
        const isSelected = category.id === selectedCategoryId;
        return (
          <Chip
            key={category.id}
            pressed={isSelected}
            onClick={() => onSelectCategory(isSelected ? undefined : category.id)}
          >
            {category.name}
          </Chip>
        );
      })}
    </div>
  );
}

type ChipProps = {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
};

function Chip({ pressed, onClick, children }: ChipProps) {
  const look = pressed
    ? 'border-primary bg-primary text-on-primary'
    : 'border-line bg-surface text-ink hover:border-ink-soft';
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-medium whitespace-nowrap ${look}`}
    >
      {pressed && <IconoCheck className="-ml-1 size-4" />}
      {children}
    </button>
  );
}
