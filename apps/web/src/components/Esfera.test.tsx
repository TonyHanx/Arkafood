import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Esfera } from './Esfera';

type Case = Omit<Parameters<typeof Esfera>[0], 'figure' | 'children'> & { figure?: string };

function renderDial({ figure = '1,964', ...props }: Case) {
  const { container } = render(
    <Esfera {...props} figure={figure}>
      <span>kcal restantes</span>
    </Esfera>,
  );
  const dial = container.firstElementChild as HTMLElement;
  const part = (name: string) => dial.querySelector(`[data-part="${name}"]`);
  return { dial, part };
}

function fontSizeOf(element: Element | null): number {
  return parseFloat((element as HTMLElement).style.fontSize);
}

describe('Esfera', () => {
  it('shows its figure and lines in the center, hidden with the drawing from screen readers', () => {
    const { dial, part } = renderDial({ value: 1316, goal: 3280, kind: 'limit', variant: 'day' });

    expect(part('figure')).toHaveTextContent('1,964');
    expect(screen.getByText('kcal restantes')).toBeInTheDocument();
    expect(dial.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(part('figure')?.parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps the figure in proportion to the dial and shrinks a long one', () => {
    const short = renderDial({
      value: 0,
      goal: 3280,
      kind: 'limit',
      variant: 'day',
      figure: '964',
    });
    expect(short.part('figure')).toHaveStyle({ fontSize: '30.00cqi' });

    const long = renderDial({
      value: 0,
      goal: 3280,
      kind: 'limit',
      variant: 'day',
      figure: '+3,861',
    });
    expect(fontSizeOf(long.part('figure'))).toBeLessThan(25);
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

  it('keeps its colors up to 10 % past a limit and turns the excess amber beyond', () => {
    const near = renderDial({ value: 100, goal: 91, kind: 'limit', variant: 'macro' });
    expect(near.dial).not.toHaveAttribute('data-warning');
    expect(near.part('fill')).toHaveClass('stroke-primary');
    expect(near.part('lap')).toHaveClass('stroke-primary');

    const far = renderDial({ value: 101, goal: 91, kind: 'limit', variant: 'macro' });
    expect(far.dial).toHaveAttribute('data-warning', 'true');
    expect(far.part('fill')).toHaveClass('stroke-warning');
    expect(far.part('lap')).toHaveClass('stroke-warning');
  });

  it('turns gold with an edge when a target is reached, with no excess', () => {
    const { dial, part } = renderDial({
      value: 183.4,
      goal: 135,
      kind: 'target',
      variant: 'macro',
    });

    expect(dial).toHaveAttribute('data-state', 'achieved');
    expect(dial).not.toHaveAttribute('data-warning');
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
