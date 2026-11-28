/**
 * Generates apps/docs/src/content/docs/ from the repository's docs/ folder.
 * Run by `bun run build` and `bun run dev` in apps/docs before Astro; the
 * output is gitignored. Edit docs/*.md, never the generated files.
 *
 *   DOCS_BASE=/VoxAgent/pr-12/ bun scripts/sync-content.ts
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { toPage } from '../src/lib/content';
import { siteConfig } from '../src/lib/site';

const appDir = path.resolve(import.meta.dirname, '..');
const repoRoot = path.resolve(appDir, '../..');
const outDir = path.join(appDir, 'src/content/docs');
const { base } = siteConfig(process.env);

function listMarkdown(dir: string): string[] {
  return readdirSync(path.join(repoRoot, dir), { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) return listMarkdown(rel);
      return entry.name.endsWith('.md') ? [rel] : [];
    });
}

function kindOf(repoPath: string): 'file' | 'dir' | undefined {
  const abs = path.join(repoRoot, repoPath);
  if (!existsSync(abs)) return undefined;
  return statSync(abs).isDirectory() ? 'dir' : 'file';
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const routes = new Map<string, string>();
const sources = listMarkdown('docs');
for (const sourcePath of sources) {
  const markdown = readFileSync(path.join(repoRoot, sourcePath), 'utf8');
  const page = toPage(sourcePath, markdown, { sourcePath, base, kindOf });
  const clash = routes.get(page.route);
  if (clash) throw new Error(`${sourcePath} and ${clash} both map to /${page.route}/`);
  routes.set(page.route, sourcePath);
  const target = path.join(outDir, page.outPath);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, page.content);
}

// The landing page is site chrome (hero, cards), so it lives with the app.
copyFileSync(path.join(appDir, 'src/landing/index.mdx'), path.join(outDir, 'index.mdx'));

console.log(`docs: generated ${sources.length} pages from docs/ (base ${base})`);
