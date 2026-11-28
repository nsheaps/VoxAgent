import { describe, expect, it } from 'vitest';
import { checkSite, extractTargets, resolveFile, type SiteFiles } from './links';

const BASE = '/VoxAgent/';

function site(pages: Record<string, string>, extra: string[] = []): SiteFiles {
  return { all: new Set([...Object.keys(pages), ...extra]), html: new Map(Object.entries(pages)) };
}

describe('extractTargets', () => {
  it('reads quoted and unquoted attributes and decodes entities', () => {
    const html = '<a href="/a/?x=1&amp;y=2">a</a><a href=/b/>b</a><img src=\'/c.png\'>';
    expect(extractTargets(html)).toEqual(['/a/?x=1&y=2', '/b/', '/c.png']);
  });
});

describe('resolveFile', () => {
  const all = new Set(['index.html', 'a/index.html', 'b.html', 'c.css']);
  it('maps directory URLs, bare names and assets', () => {
    expect(resolveFile('', all)).toBe('index.html');
    expect(resolveFile('a/', all)).toBe('a/index.html');
    expect(resolveFile('a', all)).toBe('a/index.html');
    expect(resolveFile('b', all)).toBe('b.html');
    expect(resolveFile('c.css', all)).toBe('c.css');
    expect(resolveFile('missing/', all)).toBeUndefined();
  });
});

describe('checkSite', () => {
  it('accepts links that resolve, with and without fragments', () => {
    const s = site(
      {
        'index.html':
          '<a href="/VoxAgent/a/#intro">a</a><a href="a/">rel</a><a href="https://x.org">x</a>',
        'a/index.html': '<h2 id=intro>Intro</h2><link href="/VoxAgent/style.css">',
      },
      ['style.css'],
    );
    expect(checkSite(s, BASE)).toEqual([]);
  });

  it('reports a missing page', () => {
    const s = site({ 'index.html': '<a href="/VoxAgent/gone/">x</a>' });
    expect(checkSite(s, BASE)).toEqual([
      { page: 'index.html', href: '/VoxAgent/gone/', reason: 'no such page or file in the build' },
    ]);
  });

  it('reports a missing fragment', () => {
    const s = site({
      'index.html': '<a href="/VoxAgent/a/#nope">x</a>',
      'a/index.html': '<h2 id="intro">Intro</h2>',
    });
    const [problem] = checkSite(s, BASE);
    expect(problem?.reason).toBe('no #nope in a/index.html');
  });

  it('reports a link that escapes the base', () => {
    const s = site({ 'index.html': '<a href="/other/">x</a>' });
    expect(checkSite(s, BASE)[0]?.reason).toMatch(/outside the site base/);
  });

  it('skips mailto and protocol-relative links', () => {
    const s = site({ 'index.html': '<a href="mailto:a@b.c">m</a><a href="//cdn.org/x">c</a>' });
    expect(checkSite(s, BASE)).toEqual([]);
  });
});
