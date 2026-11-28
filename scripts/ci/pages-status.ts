import { appendFileSync } from 'node:fs';

/**
 * Decides whether the docs deploy job may publish: GitHub Pages must be
 * enabled for the repository with the "GitHub Actions" source
 * (https://docs.github.com/en/rest/pages/pages#get-a-apiname-pages-site).
 *
 * Pages not being enabled is an owner setup step (open question Q-1), so it is
 * a `::warning::` and a skipped deploy, never a red main. Any response we do
 * not understand fails the job: guessing would hide a real problem.
 */

export interface Decision {
  enabled: boolean;
  warning?: string;
}

const SETUP =
  'Enable it under Settings > Pages > Source: GitHub Actions; see open question Q-1 in docs/decisions/OPEN-QUESTIONS.md.';

export function decide(status: number, body: unknown, repo: string): Decision {
  if (status === 404) {
    return {
      enabled: false,
      warning: `GitHub Pages is not enabled for ${repo}, so the docs site was built but not published. ${SETUP}`,
    };
  }
  if (status === 200) {
    const buildType = (body as { build_type?: unknown } | null)?.build_type;
    if (buildType === 'workflow') return { enabled: true };
    return {
      enabled: false,
      warning: `GitHub Pages for ${repo} publishes from a branch (build_type ${JSON.stringify(buildType)}), not from GitHub Actions, so the docs deploy was skipped. ${SETUP}`,
    };
  }
  throw new Error(
    `GET /repos/${repo}/pages returned HTTP ${status}; cannot tell if Pages is enabled`,
  );
}

type Fetch = (url: string, init: { headers: Record<string, string> }) => Promise<Response>;

export async function pagesStatus(
  env: Record<string, string | undefined>,
  fetchFn: Fetch,
  log: (line: string) => void,
): Promise<Decision> {
  const need = (name: string): string => {
    const value = env[name];
    if (!value) throw new Error(`${name} is not set`);
    return value;
  };
  const repo = need('GITHUB_REPOSITORY');
  const token = need('GITHUB_TOKEN');
  const output = need('GITHUB_OUTPUT');

  const response = await fetchFn(`https://api.github.com/repos/${repo}/pages`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  const body: unknown = await response.json().catch(() => null);
  const decision = decide(response.status, body, repo);
  if (decision.warning) log(`::warning title=Docs site not published::${decision.warning}`);
  appendFileSync(output, `enabled=${decision.enabled}\n`);
  return decision;
}

if (import.meta.main) {
  await pagesStatus(process.env, fetch, console.log);
}
