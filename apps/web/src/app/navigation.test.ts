import { describe, expect, it } from 'vitest';

import { currentOf, NAV_ITEMS, type NavItem } from './navigation';

function item(label: string): NavItem {
  const found = NAV_ITEMS.find((navItem) => navItem.label === label);
  if (!found) {
    throw new Error(`No nav item ${label}`);
  }
  return found;
}

describe('currentOf', () => {
  it.each([
    ['Hoy', '/', 'page'],
    ['Agregar', '/agregar', 'page'],
    ['Agregar', '/agregar/', 'page'],
    ['Agregar', '/alimentos/123', 'true'],
    ['Agregar', '/alimentos/123/editar', 'true'],
    ['Agregar', '/alimentos', undefined],
    ['Agregar', '/alimentosx/1', undefined],
    ['Hoy', '/progreso', undefined],
    ['Progreso', '/progreso/no-existe', undefined],
  ] as const)('%s on %s is %s', (label, pathname, expected) => {
    expect(currentOf(item(label), pathname)).toBe(expected);
  });
});
