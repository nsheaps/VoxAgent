import { describe, expect, it } from 'vitest';
import { isCompatible, parseVersion, PROTOCOL_VERSION } from './index';

describe('parseVersion', () => {
  it('parses major.minor.patch', () => {
    expect(parseVersion('1.20.3')).toEqual({ major: 1, minor: 20, patch: 3 });
  });

  it('rejects anything else', () => {
    for (const bad of ['', '1', '1.2', '1.2.3.4', 'v1.2.3', '1.2.x', '1.2.3-rc.1', ' 1.2.3']) {
      expect(parseVersion(bad), bad).toBeUndefined();
    }
  });
});

describe('isCompatible', () => {
  it('requires the same major once stable', () => {
    expect(isCompatible('1.0.0', '1.9.4')).toBe(true);
    expect(isCompatible('1.0.0', '2.0.0')).toBe(false);
  });

  it('requires the same minor while the major is 0', () => {
    expect(isCompatible('0.1.0', '0.1.7')).toBe(true);
    expect(isCompatible('0.1.0', '0.2.0')).toBe(false);
  });

  it('is false when either side is unparseable', () => {
    expect(isCompatible('nope', '1.0.0')).toBe(false);
    expect(isCompatible('1.0.0', 'nope')).toBe(false);
  });

  it('is compatible with itself', () => {
    expect(isCompatible(PROTOCOL_VERSION, PROTOCOL_VERSION)).toBe(true);
  });
});
