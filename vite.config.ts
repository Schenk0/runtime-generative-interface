import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { runCodegen } from './src/api-spec/codegen-fs';

// WebContainer requires the page to be cross-origin isolated.
// These headers must be present on every response from the dev server
// (and from whatever hosts this app in production).
const crossOriginIsolationHeaders = {
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/**
 * Project the api-spec into template/ at dev/build time.
 *
 * The on-disk template/ becomes the canonical "what the WebContainer mounts"
 * tree, and the IDE typechecks the components against the same generated
 * api-client.ts the user's browser will see. On change to anything under
 * src/api-spec/, regenerate.
 */
function apiSpecCodegen(): Plugin {
  const root = resolve(__dirname);
  return {
    name: 'rgi-api-spec-codegen',
    // `buildStart` fires for `vite build` and for the dev server's first
    // module request — the latter is too late, since the request itself
    // tries to resolve template/app/api-client.ts. We also generate eagerly
    // in `configureServer` so the files exist before any module load.
    async buildStart() {
      const r = await runCodegen(root);
      if (r.written.length > 0) {
        console.log(`[api-spec] regenerated ${r.written.length} file(s)`);
      }
    },
    async configureServer(server) {
      const r = await runCodegen(root);
      console.log(
        `[api-spec] generated ${r.written.length + r.unchanged.length} files into template/ ` +
          `(${r.written.length} new/changed)`,
      );

      // Watch the spec source and re-run codegen on change. The Vite dev
      // server already watches files for HMR; we only need to re-run our
      // generator when the inputs change.
      const trigger = async (path: string) => {
        if (!path.includes('/src/api-spec/') && !path.includes('\\src\\api-spec\\')) return;
        const result = await runCodegen(root);
        if (result.written.length > 0) {
          console.log(`[api-spec] regenerated ${result.written.length} file(s) after change to ${path}`);
        }
      };
      server.watcher.on('change', trigger);
      server.watcher.on('add', trigger);
    },
  };
}

export default defineConfig({
  plugins: [apiSpecCodegen(), tailwindcss(), react()],
  server: {
    headers: crossOriginIsolationHeaders,
  },
  preview: {
    headers: crossOriginIsolationHeaders,
  },
  // The WebContainer template lives outside src/ but we want Vite to
  // pick up its files via import.meta.glob at build time.
  // No special config needed — `../template/**/*` is resolvable from src/.
});
