/** What the charts share. Their colors are the design tokens, which also work inside an SVG. */
export const CHART_HEIGHT = 208;
/** Until the browser measures the space; in tests nothing measures it. */
export const INITIAL_SIZE = { width: 328, height: CHART_HEIGHT };
export const MARGIN = { top: 8, right: 16, bottom: 0, left: 0 };
export const TICK = { fill: 'var(--ink-soft)' };
export const TICK_MARGIN = 8;
export const AXIS_LINE = { stroke: 'var(--line)' };
export const CURSOR_LINE = { stroke: 'var(--ink-soft)', strokeWidth: 1 };
export const CURSOR_BAND = { fill: 'var(--line)', fillOpacity: 0.6 };
