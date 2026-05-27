/**
 * Renders the API contract section of the system prompt from the route spec
 * and the raw types.ts source. The agent sees this as part of every turn's
 * context — keeping it derived from the spec means it cannot drift.
 */

import { routes } from './spec';
import typesSource from './types.ts?raw';

function summariseRoute(r: (typeof routes)[number]): string {
  const queryNote = r.query
    ? ` (query: \`${r.query.typeName}\`${r.query.optional ? ', optional' : ''})`
    : '';
  return `- \`${r.method} ${r.path}\` → \`${r.responseType}\`${queryNote}\n  ${r.doc}`;
}

export function renderApiContract(): string {
  const list = routes.map(summariseRoute).join('\n');
  return [
    '## Backend contract (fixed — do not invent endpoints)',
    '',
    'The mock backend runs at `http://localhost:4000` inside the same WebContainer.',
    'The Vite dev server proxies `/api/*` to it, so the UI just calls `/api/...`.',
    'These are the only endpoints; their shapes are guaranteed.',
    '',
    list,
    '',
    'The full TypeScript types for every response and query shape:',
    '',
    '```ts',
    typesSource.trim(),
    '```',
    '',
    'A typed client over this contract is mounted at `app/api-client.ts` (read-only).',
    'Always use `api.<name>()` from that module instead of writing inline `fetch` calls.',
  ].join('\n');
}
