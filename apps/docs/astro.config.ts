/**
 * Astro Starlight config for the VoxAgent docs site.
 * Content is generated from the repository's docs/ by scripts/sync-content.ts.
 * Base path: DOCS_BASE (default /VoxAgent/; other bases are marked noindex).
 */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import starlight from '@astrojs/starlight';
import { defineConfig, passthroughImageService } from 'astro/config';
import { REPO_URL } from './src/lib/content';
import { sidebarFor } from './src/lib/sidebar';
import { robotsHead, siteConfig } from './src/lib/site';

const { site, base } = siteConfig(process.env);
const docsDir = fileURLToPath(new URL('../../docs', import.meta.url));

function hasMarkdown(dir: string): boolean {
  return readdirSync(dir, { withFileTypes: true }).some((entry) =>
    entry.isDirectory() ? hasMarkdown(path.join(dir, entry.name)) : entry.name.endsWith('.md'),
  );
}

const folders = readdirSync(docsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && hasMarkdown(path.join(docsDir, entry.name)))
  .map((entry) => entry.name);

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // No image optimisation: keeps native image libraries (sharp) out of the build.
  image: { service: passthroughImageService() },
  integrations: [
    starlight({
      title: 'VoxAgent',
      description: 'Let AI agents join and take part in voice conferences.',
      social: [{ icon: 'github', label: 'Source code (GPL-3.0)', href: REPO_URL }],
      head: robotsHead(base),
      sidebar: [
        // docs/README.md is the index; its page exists only when the file does.
        ...(existsSync(path.join(docsDir, 'README.md'))
          ? [{ label: 'All documents', slug: 'documents' }]
          : []),
        ...sidebarFor(folders),
      ],
    }),
  ],
});
