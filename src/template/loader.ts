import type { FileSystemTree } from '@webcontainer/api';

/**
 * Bundle every file under ../../template/** as a raw string at build time,
 * then convert the flat path map into the nested FileSystemTree shape
 * WebContainer expects.
 *
 * The on-disk template/ is the canonical "what the WC mounts" tree. Hand-
 * written UI files live alongside files projected from src/api-spec/ (the
 * api-spec Vite plugin in vite.config.ts writes those at dev/build start —
 * see src/api-spec/codegen-fs.ts).
 *
 * Editing files under template/ on disk requires restarting the Vite dev
 * server because the glob is resolved at build time, not on hot reload.
 */
const rawFiles = import.meta.glob('../../template/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function loadTemplateTree(): FileSystemTree {
  const tree: FileSystemTree = {};
  const TEMPLATE_PREFIX = '../../template/';

  for (const [absPath, contents] of Object.entries(rawFiles)) {
    const relative = absPath.startsWith(TEMPLATE_PREFIX)
      ? absPath.slice(TEMPLATE_PREFIX.length)
      : absPath;
    insert(tree, relative.split('/'), contents);
  }
  return tree;
}

function insert(tree: FileSystemTree, parts: string[], contents: string) {
  const [head, ...rest] = parts;
  if (rest.length === 0) {
    tree[head] = { file: { contents } };
    return;
  }
  let next = tree[head];
  if (!next || !('directory' in next)) {
    next = { directory: {} };
    tree[head] = next;
  }
  insert((next as { directory: FileSystemTree }).directory, rest, contents);
}
