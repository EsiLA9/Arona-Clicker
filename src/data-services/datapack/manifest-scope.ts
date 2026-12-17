import { assertAuthorJsonRewrite } from '../authoring/json-source';
import { declarationKey, usesManifestOrder } from './declarations';
import { isAuthorControl } from './author-organization';
import type { PackManifest } from './manifest';
import type { AuthorFileCommit } from './pack-file-storage';
import type { AuthorPackPreview } from './pack-authoring-source';

interface Change { path: string; before?: string; after?: string }

/** Retain rank when a key moves between files in one transaction. Never activate an existing draft. */
export function updateScope(manifest: PackManifest, changes: readonly Change[],
  onRemoved?: (path: string, table: string, key: string) => void): PackManifest {
  if (manifest.formatVersion !== 2) return manifest;
  const paths = new Set(manifest.definitions);
  const removed = new Map<string, Set<string>>();
  const added = new Map<string, Set<string>>();
  function scan(text: string | undefined, target: Map<string, Set<string>>, deletedPath?: string) {
    if (text === undefined) return true;
    let doc;
    try { doc = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return false; }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return false;
    for (const [table, values] of Object.entries(doc ?? {})) {
      if (!Array.isArray(values)) continue;
      const ordered = usesManifestOrder(table);
      if (!ordered && !onRemoved) continue;
      const keys = target.get(table) ?? new Set<string>();
      for (const value of values) {
        const key = declarationKey(table, value);
        if (!key) continue;
        if (ordered) keys.add(key);
        if (deletedPath) onRemoved?.(deletedPath, table, key);
      }
      if (ordered) target.set(table, keys);
    }
    return true;
  }
  for (const { path, before, after } of changes) {
    if (!/\.json$/i.test(path) || path === 'datapack.json' || isAuthorControl(path)) continue;
    if (!paths.has(path) && before !== undefined) continue;
    if (after === undefined) paths.delete(path);
    else paths.add(path);
    // A temporary syntax error is not a deletion. Recover the original rank when repaired.
    if (scan(after, added)) scan(before, removed, after === undefined ? path : undefined);
  }
  const order = { ...manifest.order };
  for (const table of new Set([...removed.keys(), ...added.keys()])) {
    const keys = new Set(order[table]);
    for (const key of removed.get(table) ?? []) if (!added.get(table)?.has(key)) keys.delete(key);
    for (const key of added.get(table) ?? []) keys.add(key);
    if (keys.size) order[table] = [...keys];
    else delete order[table];
  }
  return { ...manifest, definitions: [...paths], order };
}

export async function scopeCommit(preview: AuthorPackPreview, commit: AuthorFileCommit): Promise<AuthorFileCommit> {
  const root = preview.files.find(file => file.path === 'datapack.json');
  if (!root || commit.files.some(change => change.path === root.path)) return commit;
  const edits = commit.files.filter(change => /\.json$/i.test(change.path) && !isAuthorControl(change.path));
  if (!edits.length) return commit;
  const raw = await root.bytes.text();
  const manifest: PackManifest = JSON.parse(raw);
  if (manifest.formatVersion !== 2) return commit;
  const files = new Map(preview.files.map(file => [file.path, file]));
  const next = updateScope(manifest, await Promise.all(edits.map(async ({ path, file }) => ({
    path, before: await files.get(path)?.bytes.text(), after: await file?.bytes.text(),
  }))));
  if (JSON.stringify(next) === JSON.stringify(manifest)) return commit;
  assertAuthorJsonRewrite(raw, root.path);
  return { ...commit, files: [...commit.files, { path: root.path, expectedFileRevision: root.fileRevision,
    file: { path: root.path, kind: 'json', bytes: new Blob([JSON.stringify(next, null, 2)]) } }] };
}
