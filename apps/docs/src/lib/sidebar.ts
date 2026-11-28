/**
 * The sidebar: one group per top-level folder of docs/, in a fixed order for
 * the folders we know and alphabetical after. A folder that is added later
 * (specs, architecture, ...) shows up without a config change.
 */

export interface SidebarGroup {
  label: string;
  items: { autogenerate: { directory: string } }[];
}

const ORDER = [
  'product',
  'specs',
  'architecture',
  'decisions',
  'process',
  'research',
  'reference',
] as const;

const LABELS: Record<string, string> = {
  product: 'Product',
  specs: 'Specifications',
  architecture: 'Architecture',
  decisions: 'Decisions',
  process: 'Process',
  research: 'Research',
  reference: 'Reference',
};

const titleCase = (dir: string): string => dir.charAt(0).toUpperCase() + dir.slice(1);

export function sidebarFor(directories: readonly string[]): SidebarGroup[] {
  const rank = (dir: string): number => {
    const i = (ORDER as readonly string[]).indexOf(dir);
    return i === -1 ? ORDER.length : i;
  };
  return [...directories]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((dir) => ({
      label: LABELS[dir] ?? titleCase(dir),
      items: [{ autogenerate: { directory: dir } }],
    }));
}
