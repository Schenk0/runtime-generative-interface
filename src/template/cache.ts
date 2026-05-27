import type { FileSystemTree } from '@webcontainer/api';

/**
 * IndexedDB cache for the WebContainer's installed `node_modules`.
 *
 * First boot runs `npm install` (~20–40s). After it completes we snapshot
 * `node_modules` and stash it under a key derived from the template's
 * `package.json`. On subsequent visits, if the cached key still matches, we
 * mount the snapshot and skip `npm install` entirely.
 *
 * The cache is invalidated automatically when `package.json` changes (different
 * hash → cache miss → reinstall + re-snapshot). Bump CACHE_SCHEMA to invalidate
 * everything (e.g., if the snapshot format ever changes).
 */

const DB_NAME = 'fos-wc-cache';
const STORE = 'snapshots';
const VERSION = 1;
// Bump when the contents we cache change shape (e.g., a snapshot taken under
// the old install flags is no longer valid). v2: install now uses
// `--include=dev`, so v1 snapshots are missing devDependencies. v3: we
// always re-run `npm install --offline` after restore to rematerialize bin
// links. v4: switched to `npm rebuild` after restore (the proper tool for
// re-linking binstubs); old v3 caches that survived the broken-bin state are
// invalidated to force a clean reinstall.
const CACHE_SCHEMA = 'v4';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function readSnapshot(key: string): Promise<FileSystemTree | null> {
  try {
    const db = await openDb();
    return await new Promise<FileSystemTree | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as FileSystemTree | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function writeSnapshot(key: string, tree: FileSystemTree): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(tree, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearSnapshots(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function snapshotKey(packageJsonRaw: string): Promise<string> {
  const data = new TextEncoder().encode(`${CACHE_SCHEMA}:${packageJsonRaw}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
