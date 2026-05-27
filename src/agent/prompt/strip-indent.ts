export function stripIndents(value: string): string;
export function stripIndents(strings: TemplateStringsArray, ...values: unknown[]): string;
export function stripIndents(arg0: string | TemplateStringsArray, ...values: unknown[]) {
  if (typeof arg0 === 'string') return strip(arg0);
  const combined = arg0.reduce((acc, part, index) => acc + part + (values[index] ?? ''), '');
  return strip(combined);
}

function strip(value: string) {
  let minIndent = Number.POSITIVE_INFINITY;
  for (const line of value.split('\n')) {
    const trimmed = line.trimStart();
    if (!trimmed) continue;
    minIndent = Math.min(minIndent, line.length - trimmed.length);
  }

  if (!Number.isFinite(minIndent)) return value.trim();
  return value
    .split('\n')
    .map((line) => line.slice(minIndent).trimEnd())
    .join('\n')
    .trim();
}
