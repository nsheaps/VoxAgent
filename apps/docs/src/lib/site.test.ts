import { describe, expect, it } from 'vitest';
import { DEFAULT_BASE, DEFAULT_SITE, normalizeBase, robotsHead, siteConfig } from './site';

describe('normalizeBase', () => {
  it('adds the missing slashes', () => {
    expect(normalizeBase('VoxAgent/pr-12')).toBe('/VoxAgent/pr-12/');
    expect(normalizeBase('/VoxAgent/')).toBe('/VoxAgent/');
  });

  it('accepts the root', () => {
    expect(normalizeBase('/')).toBe('/');
  });

  it.each(['/a b/', '/../x/', '/a/./b/', '/a?b/'])('rejects %s', (raw) => {
    expect(() => normalizeBase(raw)).toThrow(/DOCS_BASE/);
  });
});

describe('siteConfig', () => {
  it('defaults to the production site', () => {
    expect(siteConfig({})).toEqual({ site: DEFAULT_SITE, base: DEFAULT_BASE });
  });

  it('reads DOCS_SITE and DOCS_BASE', () => {
    expect(siteConfig({ DOCS_SITE: 'https://example.org', DOCS_BASE: 'x' })).toEqual({
      site: 'https://example.org',
      base: '/x/',
    });
  });

  it('rejects a site that is not an origin', () => {
    expect(() => siteConfig({ DOCS_SITE: 'https://example.org/path' })).toThrow(/DOCS_SITE/);
  });
});

describe('robotsHead', () => {
  it('lets only the production base be indexed', () => {
    expect(robotsHead(DEFAULT_BASE)).toEqual([]);
    expect(robotsHead('/VoxAgent/pr-1/')[0]?.attrs.content).toBe('noindex, nofollow');
  });
});
