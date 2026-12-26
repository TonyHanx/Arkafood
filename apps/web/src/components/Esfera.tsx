import type { ReactNode } from 'react';

import {
  cutDashes,
  DAY_DIAL,
  type DialSpec,
  type GoalKind,
  MACRO_DIAL,
  readDial,
  scaleMarks,
} from './dial';

const DIALS: Record<'day' | 'macro', DialSpec> = { day: DAY_DIAL, macro: MACRO_DIAL };

/** Arcs are drawn on a circle of length 100 that starts at 12 o'clock, so they can animate. */
const ARC_LENGTH = 100;

type Props = {
  value: number;
  goal: number;
  kind: GoalKind;
  variant: 'day' | 'macro';
  /** Sets the size; the dial fills it. */
  className?: string;
  /** What goes in the center: the figure and its label. */
  children: ReactNode;
};

/**
 * The drawing is decorative on purpose, like BarraProgreso: the text in the center and
 * next to it carries the reading. Past a limit the ring is cut into blocks and an extra
 * lap shows how far, so the state never depends on color.
 */
export function Esfera({ value, goal, kind, variant, className = '', children }: Props) {
  const spec = DIALS[variant];
  const { fill, state, lap } = readDial(value, goal, kind);
  const center = spec.size / 2;
  const { radius, width } = spec.ring;
  const achieved = state === 'achieved';
  const turn = `rotate(-90 ${center} ${center})`;
  const cuts = cutDashes(spec);

  return (
    <div data-state={state} className={`relative ${className}`}>
      <svg viewBox={`0 0 ${spec.size} ${spec.size}`} aria-hidden="true" className="block size-full">
        <circle cx={center} cy={center} r={center} className="fill-bg" />
        {scaleMarks(spec).map(({ major, ...line }, index) => (
          <line
            key={index}
            {...line}
            strokeWidth={major ? 2 : 1.5}
            className={major ? 'stroke-ink-soft' : 'stroke-tick'}
          />
        ))}
        <circle
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={width}
          className="fill-none stroke-line"
        />
        {achieved && (
          <circle
            data-part="edge"
            cx={center}
            cy={center}
            r={radius}
            strokeWidth={width + 3}
            className="fill-none stroke-accent-edge"
          />
        )}
        {fill > 0 && (
          <circle
            data-part="fill"
            cx={center}
            cy={center}
            r={radius}
            strokeWidth={width}
            pathLength={ARC_LENGTH}
            strokeDasharray={`${fill * ARC_LENGTH} ${ARC_LENGTH}`}
            strokeLinecap="round"
            transform={turn}
            className={`fill-none transition-[stroke-dasharray] duration-400 ${achieved ? 'stroke-accent' : 'stroke-primary'}`}
          />
        )}
        {state === 'over' && (
          <>
            <circle
              data-part="cuts"
              cx={center}
              cy={center}
              r={radius}
              strokeWidth={width - 3}
              strokeDasharray={cuts.dasharray}
              strokeDashoffset={cuts.dashoffset}
              transform={turn}
              className="fill-none stroke-bg"
            />
            <circle
              data-part="lap"
              cx={center}
              cy={center}
              r={spec.lap.radius}
              strokeWidth={spec.lap.width}
              pathLength={ARC_LENGTH}
              strokeDasharray={`${lap * ARC_LENGTH} ${ARC_LENGTH}`}
              strokeLinecap="round"
              transform={turn}
              className="fill-none stroke-primary"
            />
          </>
        )}
        {goalMark(spec)}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}

/** Gold at 12 o'clock, over a navy edge that gives it contrast on light faces. */
function goalMark(spec: DialSpec) {
  const center = spec.size / 2;
  const { from, to, width } = spec.goal;
  const line = { x1: center, y1: center - to, x2: center, y2: center - from };

  return (
    <g data-part="goal" strokeLinecap="round">
      <line {...line} strokeWidth={width + 2} className="stroke-accent-edge" />
      <line {...line} strokeWidth={width} className="stroke-accent" />
    </g>
  );
}
