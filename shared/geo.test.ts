import { describe, expect, it } from 'vitest';
import { isRoughlyInFinland, roundToGrid } from './geo';

describe('roundToGrid', () => {
  it('pyöristää 0,05 asteen ruudukkoon', () => {
    expect(roundToGrid(61.1712)).toBe(61.15);
    expect(roundToGrid(28.7749)).toBe(28.75);
    expect(roundToGrid(28.776)).toBe(28.8);
  });

  it('ei jätä liukulukuvirheitä', () => {
    expect(String(roundToGrid(60.3))).toBe('60.3');
  });
});

describe('isRoughlyInFinland', () => {
  it('hyväksyy Saimaan ja hylkää Tukholman', () => {
    expect(isRoughlyInFinland(61.17, 28.77)).toBe(true);
    expect(isRoughlyInFinland(59.33, 18.06)).toBe(false);
  });
});
