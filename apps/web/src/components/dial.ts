/** Sizes in viewBox units: a dial scales with the box it is given. */
export type DialSpec = {
  size: number;
  ring: { radius: number; width: number };
  /** Marks around the ring; the one at 12 o'clock is the goal, drawn apart. */
  scale: { count: number; majorEvery: number; minorFrom: number; majorFrom: number; to: number };
  goal: { from: number; to: number; width: number };
  /** The extra lap that shows how far past the goal you went. */
  lap: { radius: number; width: number };
  /** Past the goal the ring is cut into blocks that fall on the marks of the scale. */
  cuts: { count: number; width: number };
  /** The figure in the center at its full size, and the height of the lines under it. */
  figure: { size: number; linesBelow: number };
};

export const DAY_DIAL: DialSpec = {
  size: 240,
  ring: { radius: 88, width: 13 },
  scale: { count: 40, majorEvery: 10, minorFrom: 104, majorFrom: 100, to: 112 },
  goal: { from: 98, to: 116, width: 4 },
  lap: { radius: 108, width: 4 },
  cuts: { count: 40, width: 3.5 },
  // Under the figure: "kcal restantes" and "1,316 de 3,280 kcal", two 13 px lines and a gap.
  figure: { size: 72, linesBelow: 46 },
};

export const MACRO_DIAL: DialSpec = {
  size: 88,
  ring: { radius: 30, width: 7 },
  scale: { count: 4, majorEvery: 1, minorFrom: 37, majorFrom: 37, to: 42 },
  goal: { from: 36, to: 43, width: 3 },
  lap: { radius: 39.5, width: 3 },
  cuts: { count: 20, width: 2.5 },
  figure: { size: 26, linesBelow: 0 },
};

/** A closed lap would hide where it ends. */
const MAX_LAP = 0.995;

/** Up to this share past a limit, the excess keeps the colors of the dial. */
const WARNING_SHARE = 0.1;

export type GoalKind = 'limit' | 'target';

export type DialState = 'progress' | 'over' | 'achieved';

export type DialReading = {
  /** Share of the ring that is full, from 0 to 1. */
  fill: number;
  state: DialState;
  /** Share of the extra lap, from 0 to MAX_LAP. */
  lap: number;
  /** More than 10 % past a limit: the excess turns to the warning color. */
  warning: boolean;
};

/**
 * A limit (kcal, carbs, fat) shows how far past it you went. A target (protein) is an
 * achievement once reached, and eating more of it is never marked as excess.
 */
export function readDial(value: number, goal: number, kind: GoalKind): DialReading {
  if (!(goal > 0)) {
    return { fill: 0, state: 'progress', lap: 0, warning: false };
  }
  const fraction = Math.max(value, 0) / goal;
  const fill = Math.min(fraction, 1);
  if (kind === 'target') {
    return { fill, state: fraction >= 1 ? 'achieved' : 'progress', lap: 0, warning: false };
  }
  if (fraction <= 1) {
    return { fill, state: 'progress', lap: 0, warning: false };
  }
  // The excess over the goal, and not fraction - 1, so that exactly 10 % reads as 0.1.
  const excess = (value - goal) / goal;
  return { fill, state: 'over', lap: Math.min(excess, MAX_LAP), warning: excess > WARNING_SHARE };
}

/** Advance of each scoreboard figure in em (Archivo at 62 % and weight 820, tabular), measured. */
const FIGURE_ADVANCE_EM: Record<string, number> = { ',': 0.204, '.': 0.204, '+': 0.503 };
const DIGIT_ADVANCE_EM = 0.422;
/** The digits' ink is 0.72 em high and sits on the middle of a 1 em line. */
const FIGURE_HEIGHT_EM = 0.72;
/** Room between the figure and the inside of the ring, in viewBox units. */
const FIGURE_MARGIN = 3;

export function figureWidthEm(text: string): number {
  return [...text].reduce(
    (width, char) => width + (FIGURE_ADVANCE_EM[char] ?? DIGIT_ADVANCE_EM),
    0,
  );
}

/**
 * The share of its full size a figure takes so that its box, corners included, stays inside
 * the ring: the largest size f with (width·f/2)² + (linesBelow/2 + height·f/2)² ≤ room².
 */
export function figureScale(text: string, spec: DialSpec): number {
  const halfWidth = figureWidthEm(text) / 2;
  const halfHeight = FIGURE_HEIGHT_EM / 2;
  const lift = spec.figure.linesBelow / 2;
  const room = spec.ring.radius - spec.ring.width / 2 - FIGURE_MARGIN;
  const a = halfWidth ** 2 + halfHeight ** 2;
  const b = 2 * lift * halfHeight;
  const c = lift ** 2 - room ** 2;
  const largest = (-b + Math.sqrt(b ** 2 - 4 * a * c)) / (2 * a);
  return Math.min(1, largest / spec.figure.size);
}

/** A point at a share of the turn, starting at 12 o'clock and going clockwise. */
export function pointOn(center: number, radius: number, fraction: number): [number, number] {
  const angle = fraction * 2 * Math.PI - Math.PI / 2;
  return [center + radius * Math.cos(angle), center + radius * Math.sin(angle)];
}

export type ScaleMark = { x1: number; y1: number; x2: number; y2: number; major: boolean };

export function scaleMarks({ size, scale }: DialSpec): ScaleMark[] {
  const center = size / 2;
  return Array.from({ length: scale.count - 1 }, (_, index) => {
    const step = index + 1;
    const major = step % scale.majorEvery === 0;
    const [x1, y1] = pointOn(center, major ? scale.majorFrom : scale.minorFrom, step / scale.count);
    const [x2, y2] = pointOn(center, scale.to, step / scale.count);
    return { x1, y1, x2, y2, major };
  });
}

/** Dashes for the cuts: one centered on each block boundary, starting at the goal. */
export function cutDashes({ ring, cuts }: DialSpec): { dasharray: string; dashoffset: number } {
  const period = (2 * Math.PI * ring.radius) / cuts.count;
  return {
    dasharray: `${cuts.width} ${(period - cuts.width).toFixed(3)}`,
    dashoffset: cuts.width / 2,
  };
}
