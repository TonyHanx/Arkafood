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
};

export const DAY_DIAL: DialSpec = {
  size: 240,
  ring: { radius: 88, width: 13 },
  scale: { count: 40, majorEvery: 10, minorFrom: 104, majorFrom: 100, to: 112 },
  goal: { from: 98, to: 116, width: 4 },
  lap: { radius: 108, width: 4 },
  cuts: { count: 40, width: 3.5 },
};

export const MACRO_DIAL: DialSpec = {
  size: 88,
  ring: { radius: 30, width: 7 },
  scale: { count: 4, majorEvery: 1, minorFrom: 37, majorFrom: 37, to: 42 },
  goal: { from: 36, to: 43, width: 3 },
  lap: { radius: 39.5, width: 3 },
  cuts: { count: 20, width: 2.5 },
};

/** A closed lap would hide where it ends. */
const MAX_LAP = 0.995;

export type GoalKind = 'limit' | 'target';

export type DialReading = {
  /** Share of the ring that is full, from 0 to 1. */
  fill: number;
  state: 'progress' | 'over' | 'achieved';
  /** Share of the extra lap, from 0 to MAX_LAP. */
  lap: number;
};

/**
 * A limit (kcal, carbs, fat) shows how far past it you went. A target (protein) is an
 * achievement once reached, and eating more of it is never marked as excess.
 */
export function readDial(value: number, goal: number, kind: GoalKind): DialReading {
  if (!(goal > 0)) {
    return { fill: 0, state: 'progress', lap: 0 };
  }
  const fraction = Math.max(value, 0) / goal;
  const fill = Math.min(fraction, 1);
  if (kind === 'target') {
    return { fill, state: fraction >= 1 ? 'achieved' : 'progress', lap: 0 };
  }
  return fraction > 1
    ? { fill, state: 'over', lap: Math.min(fraction - 1, MAX_LAP) }
    : { fill, state: 'progress', lap: 0 };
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
