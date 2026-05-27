/**
 * Node-side codegen runner. Called from the outer app's Vite plugin at
 * dev/build start (and again whenever the spec or handlers change), this
 * function projects the api-spec into the on-disk template/ tree so the WC
 * mounts the same files the IDE typechecks.
 *
 * Outputs (all gitignored):
 *   - template/app/api-types.ts   ← copy of src/api-spec/types.ts
 *   - template/app/api-client.ts  ← codegen
 *   - template/server/index.mjs   ← copy of src/api-spec/server-runtime.mjs
 *   - template/server/routes.mjs  ← codegen
 *   - template/server/handlers/*.mjs ← copy of each src/api-spec/handlers/*.mjs
 *
 * Anything we copy ends up in the WebContainer's filesystem; the agent's
 * tools sandbox hides /server/ at runtime.
 */

import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiClientSource, serverRoutesSource } from './codegen';

const HEADER_NOTICE =
  '// THIS FILE IS GENERATED FROM src/api-spec/. Edits will be overwritten.\n' +
  '// Source of truth lives in the outer app — do not edit here.\n\n';

async function ensureDir(path: string): Promise<void> {
  await mkdir(path, { recursive: true });
}

async function writeIfChanged(target: string, contents: string): Promise<boolean> {
  await ensureDir(dirname(target));
  let prior: string | null = null;
  try {
    prior = await readFile(target, 'utf-8');
  } catch {
    /* file doesn't exist yet — fall through to write */
  }
  if (prior === contents) return false;
  await writeFile(target, contents);
  return true;
}

export interface CodegenResult {
  written: string[];
  unchanged: string[];
}

export async function runCodegen(rootDir: string): Promise<CodegenResult> {
  const root = resolve(rootDir);
  const apiSpec = join(root, 'src', 'api-spec');
  const templateApp = join(root, 'template', 'app');
  const templateServer = join(root, 'template', 'server');

  const writes: Array<{ target: string; contents: string }> = [];

  // app/api-types.ts ← types.ts (verbatim).
  const typesSource = await readFile(join(apiSpec, 'types.ts'), 'utf-8');
  writes.push({
    target: join(templateApp, 'api-types.ts'),
    contents: HEADER_NOTICE + typesSource,
  });

  // app/api-client.ts ← codegen.
  writes.push({
    target: join(templateApp, 'api-client.ts'),
    contents: apiClientSource(),
  });

  // server/index.mjs ← server-runtime.mjs (verbatim).
  const runtime = await readFile(join(apiSpec, 'server-runtime.mjs'), 'utf-8');
  writes.push({
    target: join(templateServer, 'index.mjs'),
    contents: runtime,
  });

  // server/routes.mjs ← codegen.
  writes.push({
    target: join(templateServer, 'routes.mjs'),
    contents: serverRoutesSource(),
  });

  // server/handlers/*.mjs ← each src/api-spec/handlers/*.mjs (verbatim).
  const handlersDir = join(apiSpec, 'handlers');
  const handlerFiles = (await readdir(handlersDir)).filter((f) => f.endsWith('.mjs'));
  for (const f of handlerFiles) {
    const contents = await readFile(join(handlersDir, f), 'utf-8');
    writes.push({
      target: join(templateServer, 'handlers', f),
      contents,
    });
  }

  const written: string[] = [];
  const unchanged: string[] = [];
  for (const { target, contents } of writes) {
    const didWrite = await writeIfChanged(target, contents);
    (didWrite ? written : unchanged).push(target);
  }
  return { written, unchanged };
}

/** Allow `node --import tsx src/api-spec/codegen-fs.ts` for one-off runs. */
const isMain = (() => {
  try {
    return process.argv[1] === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  runCodegen(root).then((r) => {
    console.log(`[api-spec codegen] wrote ${r.written.length}, unchanged ${r.unchanged.length}`);
  });
}
