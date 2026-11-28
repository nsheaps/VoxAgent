/**
 * Turns the repository's docs/ Markdown into Starlight pages.
 *
 * docs/ stays the single source of truth: it is written for GitHub, with
 * relative links between `.md` files and a `# Title` on the first line. The
 * site needs Starlight frontmatter and links to site routes, so
 * `scripts/sync-content.ts` runs every file through `toPage` before
 * `astro build`. Everything here is pure; the filesystem is reached only
 * through `LinkContext.kindOf`. Pattern from nsheaps/qontacts apps/docs.
 */
import path from 'node:path';
import type { Definition, Image, Link, Nodes } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';

export const REPO_URL = 'https://github.com/nsheaps/VoxAgent';
export const REPO_BRANCH = 'main';
/** The docs/ index (docs/README.md); the landing page owns the site root. */
export const DOCUMENTS_ROUTE = 'documents';

export interface LinkContext {
  /** Repository-relative path of the Markdown file being converted. */
  sourcePath: string;
  /** Site base path, with leading and trailing slashes (`/VoxAgent/`). */
  base: string;
  /** Whether a repository-relative path is a file, a directory, or missing. */
  kindOf: (repoPath: string) => 'file' | 'dir' | undefined;
}

export interface Page {
  route: string;
  /** Path under src/content/docs/. */
  outPath: string;
  content: string;
}

const isReadme = (p: string) => path.posix.basename(p) === 'README.md';

export function routeForSource(sourcePath: string): string {
  if (!sourcePath.startsWith('docs/')) throw new Error(`${sourcePath} is outside docs/`);
  if (!sourcePath.endsWith('.md')) throw new Error(`${sourcePath} is not a Markdown file`);
  if (sourcePath === 'docs/README.md') return DOCUMENTS_ROUTE;
  const rel = sourcePath.slice('docs/'.length);
  return isReadme(rel) ? path.posix.dirname(rel) : rel.slice(0, -'.md'.length);
}

export function outPathForRoute(route: string, isIndex: boolean): string {
  return isIndex ? `${route}/index.md` : `${route}.md`;
}

/** Removes inline Markdown (code, emphasis, links) so a heading reads as plain text. */
function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_]/g, '')
    .trim();
}

export function extractTitle(markdown: string): { title: string; body: string } {
  const lines = markdown.split('\n');
  let fence: string | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const fenceMatch = /^\s*(```|~~~)/.exec(line);
    if (fenceMatch) {
      if (fence === undefined) fence = fenceMatch[1];
      else if (line.trim().startsWith(fence)) fence = undefined;
      continue;
    }
    if (fence !== undefined) continue;
    const h1 = /^# (.+?)\s*#*\s*$/.exec(line);
    if (h1?.[1]) {
      const rest = lines.slice(i + 1);
      while (rest[0] !== undefined && rest[0].trim() === '') rest.shift();
      return { title: plainText(h1[1]), body: [...lines.slice(0, i), ...rest].join('\n') };
    }
  }
  throw new Error('no H1 (`# Title`) found');
}

/**
 * Rewrites one link target from a docs/ file. Site pages become routes under
 * the base; anything else in the repository becomes a GitHub URL; external
 * links and same-page fragments are returned unchanged. Broken links throw,
 * so the build fails instead of publishing them.
 */
export function rewriteHref(href: string, ctx: LinkContext): string {
  if (href === '' || href.startsWith('#') || href.startsWith('//')) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return href;

  const hashAt = href.indexOf('#');
  const target = hashAt === -1 ? href : href.slice(0, hashAt);
  const fragment = hashAt === -1 ? '' : href.slice(hashAt);
  if (target.includes('?'))
    throw new Error(`${ctx.sourcePath}: query strings are not supported in ${href}`);

  let decoded: string;
  try {
    decoded = decodeURI(target);
  } catch {
    throw new Error(`${ctx.sourcePath}: malformed percent-encoding in ${href}`);
  }
  const joined = decoded.startsWith('/')
    ? decoded.slice(1)
    : path.posix.join(path.posix.dirname(ctx.sourcePath), decoded);
  const resolved = path.posix.normalize(joined).replace(/\/$/, '');
  if (resolved === '..' || resolved.startsWith('../')) {
    throw new Error(`${ctx.sourcePath}: link ${href} points outside the repository`);
  }

  const kind = ctx.kindOf(resolved);
  if (kind === undefined) throw new Error(`${ctx.sourcePath}: broken link ${href} (${resolved})`);

  const inDocs = resolved === 'docs' || resolved.startsWith('docs/');
  if (inDocs && kind === 'file' && resolved.endsWith('.md')) {
    return `${ctx.base}${routeForSource(resolved)}/${fragment}`;
  }
  if (inDocs && kind === 'dir' && ctx.kindOf(`${resolved}/README.md`) === 'file') {
    return `${ctx.base}${routeForSource(`${resolved}/README.md`)}/${fragment}`;
  }
  const view = kind === 'dir' ? 'tree' : 'blob';
  return `${REPO_URL}/${view}/${REPO_BRANCH}/${encodeURI(resolved)}${fragment}`;
}

type LinkLike = Link | Image | Definition;

/** Offsets of the raw destination inside `markdown`, starting the search at `from`. */
function destinationRange(markdown: string, from: number, end: number): [number, number] {
  let i = from;
  while (i < end && /\s/.test(markdown[i] ?? '')) i++;
  if (markdown[i] === '<') {
    const close = markdown.indexOf('>', i);
    return [i + 1, close];
  }
  let depth = 0;
  let j = i;
  for (; j < end; j++) {
    const ch = markdown[j] ?? '';
    if (ch === '\\') {
      j++;
      continue;
    }
    if (/\s/.test(ch)) break;
    if (ch === '(') depth++;
    if (ch === ')') {
      if (depth === 0) break;
      depth--;
    }
  }
  return [i, j];
}

function collect(node: Nodes, out: LinkLike[]): void {
  if (node.type === 'link' || node.type === 'image' || node.type === 'definition') out.push(node);
  if ('children' in node) for (const child of node.children) collect(child, out);
}

/** Rewrites every link and definition target in `markdown`, leaving the rest byte-for-byte. */
export function rewriteLinks(markdown: string, ctx: LinkContext): string {
  const tree = fromMarkdown(markdown, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  });
  const nodes: LinkLike[] = [];
  collect(tree, nodes);

  const edits: { start: number; end: number; text: string }[] = [];
  for (const node of nodes) {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) continue;
    const next = rewriteHref(node.url, ctx);
    if (next === node.url) continue;

    let from: number;
    if (node.type === 'definition') {
      from = markdown.indexOf(']:', start) + 2;
    } else {
      // Autolinks (`<https://…>`, bare URLs) are external and never reach here.
      const labelEnd =
        node.type === 'link' && node.children.length > 0
          ? (node.children.at(-1)?.position?.end.offset ?? start)
          : start;
      from = markdown.indexOf('](', labelEnd) + 2;
    }
    if (from < 2 || from > end) {
      throw new Error(`${ctx.sourcePath}: could not locate the target of ${node.url}`);
    }
    const [destStart, destEnd] = destinationRange(markdown, from, end);
    edits.push({ start: destStart, end: destEnd, text: next });
  }

  let result = markdown;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }
  return result;
}

/** Routes Astro's default id generation leaves unchanged (lower-case letters, digits, `-`, `/`). */
const ASTRO_SAFE_ROUTE = /^[a-z0-9/-]+$/;

export function toPage(sourcePath: string, markdown: string, ctx: LinkContext): Page {
  const route = routeForSource(sourcePath);
  const isIndex = isReadme(sourcePath) && sourcePath !== 'docs/README.md';
  let extracted: { title: string; body: string };
  try {
    extracted = extractTitle(markdown);
  } catch (error) {
    throw new Error(`${sourcePath}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const { title, body } = extracted;
  const frontmatter = [
    '---',
    `title: ${JSON.stringify(title)}`,
    `editUrl: ${JSON.stringify(`${REPO_URL}/edit/${REPO_BRANCH}/${sourcePath}`)}`,
    // Astro slugifies each path segment of an entry's id (github-slugger), so a
    // name such as `0.1` would lose its dot. Pin the route whenever slugifying
    // would change it.
    ...(ASTRO_SAFE_ROUTE.test(route) ? [] : [`slug: ${JSON.stringify(route)}`]),
    ...(isIndex ? ['sidebar:', '  order: 0'] : []),
    '---',
    '',
    `<!-- Generated from ${sourcePath} by apps/docs/scripts/sync-content.ts. Edit the source, not this file. -->`,
    '',
  ];
  return {
    route,
    outPath: outPathForRoute(route, isIndex),
    content: `${frontmatter.join('\n')}\n${rewriteLinks(body, ctx)}`,
  };
}
