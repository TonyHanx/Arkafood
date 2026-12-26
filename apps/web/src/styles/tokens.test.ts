import { describe, expect, it } from 'vitest';

import tokensCss from './tokens.css?raw';

type Scheme = 'light' | 'dark';
type ResolvedToken = Record<Scheme, string>;

const WCAG_AA_TEXT = 4.5;
const WCAG_AA_GRAPHICS = 3;
/** OKLab distance × 100 that full-color readers tell apart at a glance. */
const DISTINCT_COLORS = 10;
const SCHEMES: Scheme[] = ['light', 'dark'];

// Every foreground/background pair the UI is allowed to use for text.
const TEXT_PAIRS = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink-soft', 'bg'],
  ['ink-soft', 'surface'],
  ['primary', 'bg'],
  ['primary', 'surface'],
  ['on-primary', 'primary'],
  ['on-accent', 'accent'],
  ['accent-ink', 'bg'],
  ['accent-ink', 'surface'],
  ['danger', 'bg'],
  ['danger', 'surface'],
  ['warning', 'bg'],
  ['warning', 'surface'],
  ['protein', 'bg'],
  ['protein', 'surface'],
  ['carbs-ink', 'bg'],
  ['carbs-ink', 'surface'],
  ['fat', 'bg'],
  ['fat', 'surface'],
] as const;

// Every graphic that carries meaning: a dial's fill on its track and face, its long marks,
// the edge of gold on light, the ring far past a limit, and the macro colors of charts.
const GRAPHIC_PAIRS = [
  ['primary', 'line'],
  ['primary', 'bg'],
  ['ink-soft', 'bg'],
  ['accent-edge', 'bg'],
  ['accent-edge', 'surface'],
  ['warning', 'bg'],
  ['warning', 'surface'],
  ['protein', 'bg'],
  ['protein', 'surface'],
  ['carbs', 'bg'],
  ['carbs', 'surface'],
  ['fat', 'bg'],
  ['fat', 'surface'],
] as const;

function parseDeclarations(css: string): Map<string, string> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = new Map<string, string>();
  for (const [, name, value] of withoutComments.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    if (name && value) {
      declarations.set(name, value.trim());
    }
  }
  return declarations;
}

function resolveToken(value: string, declarations: Map<string, string>): ResolvedToken {
  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return { light: value, dark: value };
  }
  const reference = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  if (reference) {
    const target = declarations.get(reference);
    if (!target) {
      throw new Error(`Unknown token --${reference}`);
    }
    return resolveToken(target, declarations);
  }
  const [, light, dark] = /^light-dark\((.+),(.+)\)$/.exec(value) ?? [];
  if (light && dark) {
    return {
      light: resolveToken(light.trim(), declarations).light,
      dark: resolveToken(dark.trim(), declarations).dark,
    };
  }
  throw new Error(`Unsupported token value: ${value}`);
}

function relativeLuminance(hex: string): number {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function oklab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function colorDistance(first: string, second: string): number {
  const [a, b] = [oklab(first), oklab(second)];
  return 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort(
    (a, b) => b - a,
  );
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const declarations = parseDeclarations(tokensCss);

function colorOf(token: string, scheme: Scheme): string {
  const value = declarations.get(token);
  if (!value) {
    throw new Error(`Missing token --${token}`);
  }
  return resolveToken(value, declarations)[scheme];
}

const sourceFiles = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

function casesOf(pairs: readonly (readonly [string, string])[]) {
  return SCHEMES.flatMap((scheme) =>
    pairs.map(([color, background]): [Scheme, string, string] => [scheme, color, background]),
  );
}

function contrastOf(scheme: Scheme, color: string, background: string): number {
  return contrastRatio(colorOf(color, scheme), colorOf(background, scheme));
}

describe('design tokens', () => {
  it.each(casesOf(TEXT_PAIRS))(
    '%s: --%s on --%s reaches WCAG AA for text',
    (scheme, text, background) => {
      expect(contrastOf(scheme, text, background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    },
  );

  it.each(casesOf(GRAPHIC_PAIRS))(
    '%s: --%s on --%s reaches WCAG AA for graphics',
    (scheme, color, background) => {
      expect(contrastOf(scheme, color, background)).toBeGreaterThanOrEqual(WCAG_AA_GRAPHICS);
    },
  );

  // Under red-green color blindness orange and red get close: the excess is also written.
  it.each(
    casesOf([
      ['warning', 'danger'],
      ['warning', 'accent'],
    ]),
  )('%s: --%s is told apart from --%s', (scheme, color, other) => {
    expect(colorDistance(colorOf(color, scheme), colorOf(other, scheme))).toBeGreaterThanOrEqual(
      DISTINCT_COLORS,
    );
  });

  it('dark: gold reaches 3:1 on navy, so it needs no edge', () => {
    expect(contrastOf('dark', 'accent', 'surface')).toBeGreaterThanOrEqual(WCAG_AA_GRAPHICS);
    expect(contrastOf('dark', 'accent', 'bg')).toBeGreaterThanOrEqual(WCAG_AA_GRAPHICS);
    expect(colorOf('accent-edge', 'dark')).toBe(colorOf('accent', 'dark'));
  });

  it('never uses the gold accent as a text color', () => {
    // text-accent-ink is another token: navy on light, gold only on navy.
    const offenders = Object.entries(sourceFiles)
      .filter(([, source]) => /\btext-accent(?![\w-])/.test(source))
      .map(([path]) => path);

    expect(Object.keys(sourceFiles).length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});
