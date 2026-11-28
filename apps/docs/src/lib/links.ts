/**
 * Link check for the built site: every internal `href` and `src` in the
 * generated HTML must resolve to a file in the build output, and every
 * `#fragment` must be an `id` in its target page. Pure: the caller reads the
 * output folder (`scripts/check-links.ts`). External links are not fetched, so
 * the check runs offline.
 */

export interface SiteFiles {
  /** Every file in the build output, as posix paths relative to it. */
  all: ReadonlySet<string>;
  /** The HTML pages: relative path to contents. */
  html: ReadonlyMap<string, string>;
}

export interface LinkProblem {
  page: string;
  href: string;
  reason: string;
}

const ATTRIBUTE = /\s(?:href|src)=(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/g;

const decodeEntities = (value: string): string =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

export function extractTargets(html: string): string[] {
  const targets: string[] = [];
  for (const match of html.matchAll(ATTRIBUTE)) {
    targets.push(decodeEntities(match[1] ?? match[2] ?? match[3] ?? ''));
  }
  return targets;
}

function hasId(html: string, id: string): boolean {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\s(?:id|name)=(?:"${escaped}"|'${escaped}'|${escaped}(?=[\\s>]))`).test(html);
}

/** The file in the output a URL path (relative to the base) is served from, if any. */
export function resolveFile(urlPath: string, all: ReadonlySet<string>): string | undefined {
  const trimmed = urlPath.replace(/^\/+/, '');
  const candidates =
    trimmed === '' || trimmed.endsWith('/')
      ? [`${trimmed}index.html`]
      : [trimmed, `${trimmed}/index.html`, `${trimmed}.html`];
  return candidates.find((candidate) => all.has(candidate));
}

/** Problems in every page of `site`, whose pages are served under `base` (`/VoxAgent/`). */
export function checkSite(site: SiteFiles, base: string): LinkProblem[] {
  const problems: LinkProblem[] = [];
  for (const [page, html] of site.html) {
    const pageUrl = new URL(`https://site.invalid${base}${page}`);
    for (const raw of extractTargets(html)) {
      if (raw === '' || /^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) continue;
      const url = new URL(raw, pageUrl);
      if (!url.pathname.startsWith(base)) {
        problems.push({ page, href: raw, reason: `outside the site base ${base}` });
        continue;
      }
      let pathname: string;
      try {
        pathname = decodeURIComponent(url.pathname.slice(base.length));
      } catch {
        problems.push({ page, href: raw, reason: 'malformed percent-encoding' });
        continue;
      }
      const file = resolveFile(pathname, site.all);
      if (file === undefined) {
        problems.push({ page, href: raw, reason: 'no such page or file in the build' });
        continue;
      }
      const fragment = decodeURIComponent(url.hash.slice(1));
      if (fragment === '' || !file.endsWith('.html')) continue;
      const target = site.html.get(file);
      if (target !== undefined && !hasId(target, fragment)) {
        problems.push({ page, href: raw, reason: `no #${fragment} in ${file}` });
      }
    }
  }
  return problems;
}
