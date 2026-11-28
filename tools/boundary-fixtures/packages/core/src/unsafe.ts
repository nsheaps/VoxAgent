// VIOLATIONS: no `any`, no @ts-ignore, no @ts-expect-error (CLAUDE.md toolchain rule).
export function parse(input: any): string {
  // @ts-ignore
  return input.value;
}

// @ts-expect-error
export const bad: number = 'text';
