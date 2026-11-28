/**
 * Placeholder for the VoxAgent wire protocol. It carries one real, tested
 * function so every Nx target (build, typecheck, test:unit) has something to
 * run. The product protocol arrives with its spec in docs/specs/ (spec-driven
 * rule): nothing here defines product behaviour.
 */

/** Version of the protocol surface, `major.minor.patch`. */
export const PROTOCOL_VERSION = '0.0.0';

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

/** Parses `major.minor.patch`; returns undefined for anything else. */
export function parseVersion(
  version: string,
): { major: number; minor: number; patch: number } | undefined {
  const match = SEMVER.exec(version);
  if (!match) return undefined;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

/**
 * Two peers can talk when they share a major version (semver). While the major
 * is 0 the minor must match too, because 0.x makes no compatibility promise.
 * Unparseable versions are never compatible.
 */
export function isCompatible(a: string, b: string): boolean {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (!va || !vb) return false;
  if (va.major !== vb.major) return false;
  return va.major !== 0 || va.minor === vb.minor;
}
