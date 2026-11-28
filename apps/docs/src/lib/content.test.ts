import { describe, expect, it } from 'vitest';
import {
  extractTitle,
  outPathForRoute,
  rewriteHref,
  rewriteLinks,
  routeForSource,
  toPage,
  type LinkContext,
} from './content';

const files = new Set([
  'docs/README.md',
  'docs/decisions/README.md',
  'docs/decisions/0002-nx-tag-taxonomy.md',
  'docs/research/stack-options.md',
  'CLAUDE.md',
  'packages/protocol/src/index.ts',
]);
const dirs = new Set(['docs', 'docs/decisions', 'docs/research', 'packages/protocol']);

function ctx(sourcePath: string): LinkContext {
  return {
    sourcePath,
    base: '/VoxAgent/',
    kindOf: (p) => (files.has(p) ? 'file' : dirs.has(p) ? 'dir' : undefined),
  };
}

describe('routeForSource', () => {
  it('maps pages, indexes and the docs index', () => {
    expect(routeForSource('docs/research/stack-options.md')).toBe('research/stack-options');
    expect(routeForSource('docs/decisions/README.md')).toBe('decisions');
    expect(routeForSource('docs/README.md')).toBe('documents');
  });

  it('rejects files outside docs/ and non-Markdown files', () => {
    expect(() => routeForSource('README.md')).toThrow(/outside docs/);
    expect(() => routeForSource('docs/a.txt')).toThrow(/not a Markdown/);
  });
});

describe('outPathForRoute', () => {
  it('puts an index in its own folder', () => {
    expect(outPathForRoute('decisions', true)).toBe('decisions/index.md');
    expect(outPathForRoute('research/x', false)).toBe('research/x.md');
  });
});

describe('extractTitle', () => {
  it('takes the first H1 and removes it', () => {
    const { title, body } = extractTitle('# The `title`\n\nText\n');
    expect(title).toBe('The title');
    expect(body).toBe('Text\n');
  });

  it('ignores a `# ` line inside a code fence', () => {
    const md = '```sh\n# comment\n```\n\n# Real\n\nbody';
    expect(extractTitle(md).title).toBe('Real');
  });

  it('throws without an H1', () => {
    expect(() => extractTitle('no heading')).toThrow(/no H1/);
  });
});

describe('rewriteHref', () => {
  const c = ctx('docs/decisions/0002-nx-tag-taxonomy.md');

  it('leaves external links and fragments alone', () => {
    expect(rewriteHref('https://example.org/x', c)).toBe('https://example.org/x');
    expect(rewriteHref('#section', c)).toBe('#section');
    expect(rewriteHref('mailto:a@b.c', c)).toBe('mailto:a@b.c');
  });

  it('maps a docs page to a site route and keeps the fragment', () => {
    expect(rewriteHref('../research/stack-options.md#x', c)).toBe(
      '/VoxAgent/research/stack-options/#x',
    );
  });

  it('maps a docs directory with a README to its route', () => {
    expect(rewriteHref('./', c)).toBe('/VoxAgent/decisions/');
  });

  it('sends files outside the site to GitHub', () => {
    expect(rewriteHref('../../CLAUDE.md', c)).toBe(
      'https://github.com/nsheaps/VoxAgent/blob/main/CLAUDE.md',
    );
    expect(rewriteHref('../../packages/protocol', c)).toBe(
      'https://github.com/nsheaps/VoxAgent/tree/main/packages/protocol',
    );
  });

  it('fails on a broken link', () => {
    expect(() => rewriteHref('missing.md', c)).toThrow(/broken link/);
  });

  it('fails on a link outside the repository and on query strings', () => {
    expect(() => rewriteHref('../../../x.md', c)).toThrow(/outside the repository/);
    expect(() => rewriteHref('x.md?a=1', c)).toThrow(/query strings/);
  });
});

describe('rewriteLinks', () => {
  it('rewrites links, images and definitions and nothing else', () => {
    const c = ctx('docs/decisions/0002-nx-tag-taxonomy.md');
    const md = [
      'See [stack](../research/stack-options.md) and [ext](https://example.org).',
      '',
      '[ref]: ../research/stack-options.md',
      '',
      '`[not](a-link.md)`',
    ].join('\n');
    expect(rewriteLinks(md, c)).toBe(
      [
        'See [stack](/VoxAgent/research/stack-options/) and [ext](https://example.org).',
        '',
        '[ref]: /VoxAgent/research/stack-options/',
        '',
        '`[not](a-link.md)`',
      ].join('\n'),
    );
  });

  it('throws for a broken relative link', () => {
    expect(() => rewriteLinks('[x](nope.md)', ctx('docs/README.md'))).toThrow(/broken link/);
  });
});

describe('toPage', () => {
  it('writes frontmatter with title and edit URL, and rewrites links', () => {
    const page = toPage(
      'docs/research/stack-options.md',
      '# Stack options\n\n[d](../decisions/README.md)\n',
      ctx('docs/research/stack-options.md'),
    );
    expect(page.route).toBe('research/stack-options');
    expect(page.outPath).toBe('research/stack-options.md');
    expect(page.content).toContain('title: "Stack options"');
    expect(page.content).toContain(
      'editUrl: "https://github.com/nsheaps/VoxAgent/edit/main/docs/research/stack-options.md"',
    );
    expect(page.content).toContain('[d](/VoxAgent/decisions/)');
  });

  it('puts a README first in its sidebar group', () => {
    const page = toPage(
      'docs/decisions/README.md',
      '# Decisions\n',
      ctx('docs/decisions/README.md'),
    );
    expect(page.outPath).toBe('decisions/index.md');
    expect(page.content).toContain('sidebar:\n  order: 0');
  });

  it('pins the slug when Astro would change the route', () => {
    const page = toPage('docs/specs/v1.0/a.md', '# A\n', {
      ...ctx('docs/specs/v1.0/a.md'),
    });
    expect(page.content).toContain('slug: "specs/v1.0/a"');
  });

  it('names the file when the title is missing', () => {
    expect(() => toPage('docs/a.md', 'text', ctx('docs/a.md'))).toThrow(/docs\/a\.md: no H1/);
  });
});
