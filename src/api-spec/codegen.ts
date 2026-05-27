/**
 * Generates the WebContainer-bound source from the route spec.
 *
 *   - `serverRoutesSource()` → `/server/routes.mjs`: imports each handler,
 *     parses query parameters, and dispatches by `${method} ${path}`.
 *   - `apiClientSource()` → `/app/api-client.ts`: a typed fetch client the UI
 *     imports. Methods are named after `route.name` and accept the query type.
 *
 * Both outputs are derived purely from `routes` + `types.ts`. Adding an
 * endpoint anywhere else is a bug.
 */

import { routes, type RouteSpec } from './spec';

function paramParseExpression(p: { name: string; kind: 'string' | 'number'; default?: string }): string {
  const raw = `url.searchParams.get('${p.name}')`;
  if (p.kind === 'number') {
    return p.default !== undefined
      ? `(${raw} !== null ? Number(${raw}) : ${p.default})`
      : `(${raw} !== null ? Number(${raw}) : undefined)`;
  }
  return p.default !== undefined ? `(${raw} ?? ${p.default})` : `(${raw} ?? undefined)`;
}

function dispatchEntry(r: RouteSpec): string {
  const key = `'${r.method} ${r.path}'`;
  if (!r.query) {
    return `  [${key}]: async () => ${r.handlerExport}(),`;
  }
  const obj = r.query.params
    .map((p) => `${p.name}: ${paramParseExpression(p)}`)
    .join(', ');
  return `  [${key}]: async (url) => ${r.handlerExport}({ ${obj} }),`;
}

export function serverRoutesSource(): string {
  const imports = routes
    .map((r) => `import { ${r.handlerExport} } from './handlers/${r.handlerModule}.mjs';`)
    .join('\n');
  const entries = routes.map(dispatchEntry).join('\n');
  return `// AUTO-GENERATED from src/api-spec/spec.ts. Do not edit by hand.
// Adding routes? Edit spec.ts in the outer app.

${imports}

export const routeTable = {
${entries}
};
`;
}

function clientMethod(r: RouteSpec): string {
  const path = JSON.stringify(r.path);
  if (!r.query) {
    return `  ${r.name}(): Promise<${r.responseType}> {
    return get<${r.responseType}>(${path});
  },`;
  }
  const argDecl = r.query.optional
    ? `query: ${r.query.typeName} = {}`
    : `query: ${r.query.typeName}`;
  const queryBuild = r.query.params
    .map(
      (p) =>
        `if (query.${p.name} !== undefined) qs.set('${p.name}', String(query.${p.name}));`,
    )
    .join('\n    ');
  return `  ${r.name}(${argDecl}): Promise<${r.responseType}> {
    const qs = new URLSearchParams();
    ${queryBuild}
    const suffix = qs.toString() ? '?' + qs.toString() : '';
    return get<${r.responseType}>(${path} + suffix);
  },`;
}

export function apiClientSource(): string {
  const typeImports = Array.from(
    new Set(
      routes.flatMap((r) => [r.responseType, r.query?.typeName].filter(Boolean) as string[]),
    ),
  );

  const methods = routes.map(clientMethod).join('\n\n');

  return `// AUTO-GENERATED from src/api-spec/spec.ts in the outer app.
// Do not edit — your changes will be overwritten on the next mount.
//
// This is a typed client over the fixed backend contract. The agent should
// use \`api.<name>()\` rather than writing inline fetch calls. Re-exporting
// the response/query types as a convenience for components.

export type {
${typeImports.map((t) => `  ${t},`).join('\n')}
} from './api-types';

import type {
${typeImports.map((t) => `  ${t},`).join('\n')}
} from './api-types';

async function get<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw new Error(\`\${path} → \${r.status}\`);
  return r.json();
}

export const api = {
${methods}
};
`;
}
