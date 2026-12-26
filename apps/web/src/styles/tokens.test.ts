import { describe, expect, it } from 'vitest';

import tokensCss from './tokens.css?raw';

type Scheme = 'light' | 'dark';
type ResolvedToken = Record<Scheme, string>;

const WCAG_AA_TEXT = 4.5;
const WCAG_AA_GRAPHICS = 3;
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
  ['protein', 'bg'],
  ['protein', 'surface'],
  ['carbs-ink', 'bg'],
  ['carbs-ink', 'surface'],
  ['fat', 'bg'],
  ['fat', 'surface'],
] as const;

// Every graphic that carries meaning: a dial's fill on its track and face, its long marks,
// the edge of gold on light, and the macro colors of bars and charts.
const GRAPHIC_PAIRS = [
  ['primary', 'line'],
  ['primary', 'bg'],
  ['ink-soft', 'bg'],
  ['accent-edge', 'bg'],
  ['accent-edge', 'surface'],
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

  it('dark: gold reaches 3:1 on navy, so it needs no edge', () => {
    expect(contrastOf('dark', 'accent', 'surface')).toBeGreaterThanOrEqual(WCAG_AA_GRAPHICS);
    expect(contrastOf('dark', 'accent', 'bg')).toBeGreaterThanOrEqual(WCAG_AA_GRAPHICS);
    expect(colorOf('accent-edge', 'dark')).toBe(colorOf('accent', 'dark'));
  });

  it('never uses the gold accent as a text color', () => {
    const offenders = Object.entries(sourceFiles)
      .filter(([, source]) => /\btext-accent\b/.test(source))
      .map(([path]) => path);

    expect(Object.keys(sourceFiles).length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});
