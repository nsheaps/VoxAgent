import { describe, expect, it } from 'vitest';
import { sidebarFor } from './sidebar';

describe('sidebarFor', () => {
  it('orders known folders first and the rest alphabetically', () => {
    const groups = sidebarFor(['zeta', 'research', 'alpha', 'product', 'decisions']);
    expect(groups.map((g) => g.items[0]?.autogenerate.directory)).toEqual([
      'product',
      'decisions',
      'research',
      'alpha',
      'zeta',
    ]);
  });

  it('labels known folders and title-cases unknown ones', () => {
    const labels = sidebarFor(['specs', 'ops']).map((g) => g.label);
    expect(labels).toEqual(['Specifications', 'Ops']);
  });

  it('is empty without folders', () => {
    expect(sidebarFor([])).toEqual([]);
  });
});
