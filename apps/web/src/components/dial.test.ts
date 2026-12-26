import { describe, expect, it } from 'vitest';

import {
  cutDashes,
  DAY_DIAL,
  type DialSpec,
  figureScale,
  figureWidthEm,
  MACRO_DIAL,
  pointOn,
  readDial,
  scaleMarks,
} from './dial';

describe('readDial', () => {
  it('fills the share eaten while under the goal', () => {
    expect(readDial(1316, 3280, 'limit')).toEqual({
      fill: 1316 / 3280,
      state: 'progress',
      lap: 0,
      warning: false,
    });
  });

  it('is full but not over right at a limit', () => {
    expect(readDial(91, 91, 'limit')).toEqual({
      fill: 1,
      state: 'progress',
      lap: 0,
      warning: false,
    });
  });

  it('shows the excess past a limit as an extra lap', () => {
    const reading = readDial(148.1, 91, 'limit');

    expect(reading.fill).toBe(1);
    expect(reading.state).toBe('over');
    expect(reading.lap).toBeCloseTo(57.1 / 91);
  });

  it('warns only past 10 % over a limit', () => {
    expect(readDial(3460, 3280, 'limit').warning).toBe(false);
    expect(readDial(3608, 3280, 'limit').warning).toBe(false);
    expect(readDial(3609, 3280, 'limit').warning).toBe(true);
    expect(readDial(100, 91, 'limit').warning).toBe(false);
    expect(readDial(101, 91, 'limit').warning).toBe(true);
  });

  it('keeps the extra lap open when the excess is a whole goal or more', () => {
    expect(readDial(400, 100, 'limit').lap).toBe(0.995);
  });

  it('turns a target into an achievement and never marks more of it as excess', () => {
    expect(readDial(183.4, 135, 'target')).toEqual({
      fill: 1,
      state: 'achieved',
      lap: 0,
      warning: false,
    });
    expect(readDial(135, 135, 'target').state).toBe('achieved');
    expect(readDial(59.1, 135, 'target').state).toBe('progress');
  });

  it('stays empty without a goal or with nothing eaten', () => {
    expect(readDial(500, 0, 'limit')).toEqual({
      fill: 0,
      state: 'progress',
      lap: 0,
      warning: false,
    });
    expect(readDial(0, 3280, 'limit').fill).toBe(0);
    expect(readDial(-5, 3280, 'limit').fill).toBe(0);
  });
});

describe('pointOn', () => {
  it('starts at 12 o’clock and turns clockwise', () => {
    const [topX, topY] = pointOn(120, 100, 0);
    const [rightX, rightY] = pointOn(120, 100, 0.25);

    expect(topX).toBeCloseTo(120);
    expect(topY).toBeCloseTo(20);
    expect(rightX).toBeCloseTo(220);
    expect(rightY).toBeCloseTo(120);
  });
});

describe('scaleMarks', () => {
  it('leaves 12 o’clock to the goal and makes every quarter a long mark', () => {
    const marks = scaleMarks(DAY_DIAL);

    expect(marks).toHaveLength(39);
    expect(marks.filter((mark) => mark.major)).toHaveLength(3);
    const [, , , , , , , , , quarter] = marks;
    expect(quarter?.major).toBe(true);
    expect(quarter?.x1).toBeCloseTo(120 + 100);
    expect(quarter?.x2).toBeCloseTo(120 + 112);
  });

  it('gives a macro dial only its three quarters', () => {
    const marks = scaleMarks(MACRO_DIAL);

    expect(marks).toHaveLength(3);
    expect(marks.every((mark) => mark.major)).toBe(true);
  });
});

describe('cutDashes', () => {
  it.each([DAY_DIAL, MACRO_DIAL])('cuts the ring into blocks that fall on the marks', (spec) => {
    const { dasharray, dashoffset } = cutDashes(spec);
    const [cut, gap] = dasharray.split(' ').map(Number);

    expect(cut).toBe(spec.cuts.width);
    expect(((cut ?? 0) + (gap ?? 0)) * spec.cuts.count).toBeCloseTo(
      2 * Math.PI * spec.ring.radius,
      1,
    );
    expect(dashoffset).toBe(spec.cuts.width / 2);
    expect(spec.cuts.count % spec.scale.count).toBe(0);
  });
});

describe('figureWidthEm', () => {
  it('adds the measured widths of the scoreboard figures', () => {
    expect(figureWidthEm('964')).toBeCloseTo(3 * 0.422);
    expect(figureWidthEm('+3,861')).toBeCloseTo(0.503 + 0.204 + 4 * 0.422);
  });
});

describe('figureScale', () => {
  /** Where the top corners of the figure's digits land, from the center, in viewBox units. */
  function cornerDistance(text: string, spec: DialSpec): number {
    const size = figureScale(text, spec) * spec.figure.size;
    const halfWidth = (figureWidthEm(text) * size) / 2;
    const top = spec.figure.linesBelow / 2 + 0.36 * size;
    return Math.hypot(halfWidth, top);
  }

  const innerRadius = ({ ring }: DialSpec) => ring.radius - ring.width / 2;

  it.each([
    ['964', DAY_DIAL],
    ['+95', DAY_DIAL],
    ['59', MACRO_DIAL],
    ['148', MACRO_DIAL],
  ])('leaves a short figure like %s at its full size', (text, spec) => {
    expect(figureScale(text, spec)).toBe(1);
  });

  it.each([
    ['1,964', DAY_DIAL],
    ['7,777', DAY_DIAL],
    ['+3,861', DAY_DIAL],
    ['+12,345', DAY_DIAL],
    ['1,234', MACRO_DIAL],
    ['12,345', MACRO_DIAL],
  ])('keeps the corners of %s inside the ring', (text, spec) => {
    expect(figureScale(text, spec)).toBeLessThan(1);
    expect(cornerDistance(text, spec)).toBeLessThan(innerRadius(spec));
  });

  it('makes a longer figure smaller, but a usual day stays large', () => {
    expect(figureScale('+3,861', DAY_DIAL)).toBeLessThan(figureScale('1,964', DAY_DIAL));
    expect(figureScale('1,964', DAY_DIAL)).toBeGreaterThan(0.85);
  });
});
