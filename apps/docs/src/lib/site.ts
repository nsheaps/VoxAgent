/**
 * Where the docs site is served from. Production is
 * https://nsheaps.github.io/VoxAgent/; a build for another path sets
 * `DOCS_BASE` (for example `/VoxAgent/pr-12/` for a PR preview). Only the
 * production base may be indexed by search engines.
 */
export const DEFAULT_SITE = 'https://nsheaps.github.io';
export const DEFAULT_BASE = '/VoxAgent/';

export interface SiteConfig {
  /** Origin, without a trailing slash. */
  site: string;
  /** Path prefix with leading and trailing slashes. */
  base: string;
}

export function normalizeBase(raw: string): string {
  const base = `/${raw.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
  const segments = base.split('/').slice(1, -1);
  if (
    base !== '/' &&
    !segments.every((s) => /^[A-Za-z0-9._-]+$/.test(s) && s !== '.' && s !== '..')
  ) {
    throw new Error(
      `DOCS_BASE must be a plain path such as /VoxAgent/pr-12/, got ${JSON.stringify(raw)}`,
    );
  }
  return base;
}

export function siteConfig(env: Record<string, string | undefined>): SiteConfig {
  const site = env.DOCS_SITE || DEFAULT_SITE;
  if (!/^https?:\/\/[^/]+$/.test(site)) {
    throw new Error(
      `DOCS_SITE must be an origin such as https://example.org, got ${JSON.stringify(site)}`,
    );
  }
  return { site, base: env.DOCS_BASE ? normalizeBase(env.DOCS_BASE) : DEFAULT_BASE };
}

export interface HeadEntry {
  tag: 'meta';
  attrs: Record<string, string>;
}

/** Extra `<head>` tags for a base path: anything but production is `noindex`. */
export function robotsHead(base: string): HeadEntry[] {
  return base === DEFAULT_BASE
    ? []
    : [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } }];
}
