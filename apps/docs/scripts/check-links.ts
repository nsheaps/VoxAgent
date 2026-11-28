/**
 * Link check for the built site (apps/docs/dist): fails the build on any
 * internal link, asset or fragment that does not resolve. Offline; external
 * links are not fetched. Run by `bun run build` after `astro build`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { checkSite } from '../src/lib/links';
import { siteConfig } from '../src/lib/site';

const distDir = path.resolve(import.meta.dirname, '../dist');
const { base } = siteConfig(process.env);

function walk(dir: string): string[] {
  return readdirSync(path.join(distDir, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = dir === '' ? entry.name : `${dir}/${entry.name}`;
    return entry.isDirectory() ? walk(rel) : [rel];
  });
}

const all = new Set(walk(''));
const html = new Map(
  [...all]
    .filter((file) => file.endsWith('.html'))
    .map((file) => [file, readFileSync(path.join(distDir, file), 'utf8')] as const),
);

const problems = checkSite({ all, html }, base);
for (const { page, href, reason } of problems) {
  console.error(`${page}: ${href}: ${reason}`);
}
if (problems.length > 0) {
  console.error(`docs: ${problems.length} broken link(s) in the built site`);
  process.exit(1);
}
console.log(`docs: checked ${html.size} pages, no broken internal links (base ${base})`);
