import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Esfera } from './Esfera';

type Case = Parameters<typeof Esfera>[0];

function renderDial(props: Omit<Case, 'children'>) {
  const { container } = render(
    <Esfera {...props}>
      <span>Centro</span>
    </Esfera>,
  );
  const dial = container.firstElementChild as HTMLElement;
  const part = (name: string) => dial.querySelector(`[data-part="${name}"]`);
  return { dial, part };
}

describe('Esfera', () => {
  it('shows its center as text and hides the drawing from screen readers', () => {
    const { dial } = renderDial({ value: 1316, goal: 3280, kind: 'limit', variant: 'day' });

    expect(screen.getByText('Centro')).toBeVisible();
    expect(dial.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('fills the share eaten and marks the goal, with no excess', () => {
    const { dial, part } = renderDial({ value: 1316, goal: 3280, kind: 'limit', variant: 'day' });

    expect(dial).toHaveAttribute('data-state', 'progress');
    expect(part('fill')).toHaveAttribute('stroke-dasharray', `${(1316 / 3280) * 100} 100`);
    expect(part('goal')).toBeInTheDocument();
    expect(part('edge')).not.toBeInTheDocument();
    expect(part('cuts')).not.toBeInTheDocument();
    expect(part('lap')).not.toBeInTheDocument();
  });

  it('cuts the ring and adds a lap as long as the excess past a limit', () => {
    const { dial, part } = renderDial({ value: 148.1, goal: 91, kind: 'limit', variant: 'macro' });

    expect(dial).toHaveAttribute('data-state', 'over');
    expect(part('fill')).toHaveAttribute('stroke-dasharray', '100 100');
    expect(part('cuts')).toBeInTheDocument();
    const lapShare = Number(part('lap')?.getAttribute('stroke-dasharray')?.split(' ')[0]);
    expect(lapShare).toBeCloseTo((57.1 / 91) * 100);
  });

  it('turns gold with an edge when a target is reached, with no excess', () => {
    const { dial, part } = renderDial({
      value: 183.4,
      goal: 135,
      kind: 'target',
      variant: 'macro',
    });

    expect(dial).toHaveAttribute('data-state', 'achieved');
    expect(part('fill')).toHaveClass('stroke-accent');
    expect(part('edge')).toHaveClass('stroke-accent-edge');
    expect(part('cuts')).not.toBeInTheDocument();
    expect(part('lap')).not.toBeInTheDocument();
  });

  it('draws only the track and the goal when nothing is eaten', () => {
    const { part } = renderDial({ value: 0, goal: 3280, kind: 'limit', variant: 'day' });

    expect(part('fill')).not.toBeInTheDocument();
    expect(part('goal')).toBeInTheDocument();
  });
});
