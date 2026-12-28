import type { AuthorPackPreview } from './author-pack-preview';
import type { PackWorkingCopy, WorkingFile } from './working-copy-contract';
import type { PackManifest } from './manifest';
import { freezeDocument } from './source-snapshot';
import { FolderPackSource, type PackSource } from './source';
import { readProject } from './project-source';
import type { ProjectRead } from './project-contract';
import { isAuthorControl, isOrganizationControl } from './author-organization';

/** Convert one fixed author revision to the existing declaration and project readers. */
export async function workingViewFromAuthor(preview: AuthorPackPreview): Promise<PackWorkingCopy> {
  const changes: Record<string, string> = Object.create(null);
  const originals = new Map(preview.baselineFiles?.map(file => [file.path, file]));
  const baseline = await Promise.all(preview.files.map(async file => {
    if (isWorkingMarkdown(file.path)) {
      try { return { path: file.path, content: await readWorkingMarkdown(file.path, file.bytes) }; }
      catch { return { path: file.path, content: '', blob: file.bytes }; }
    }
    if (file.kind !== 'json') return { path: file.path, content: '', blob: file.bytes, kind: file.kind };
    const origin = originals.get(file.path) ?? file;
    try {
      if (file.fileRevision !== origin.fileRevision) {
        const text = await readWorkingUtf8(file.bytes);
        try {
          const original = await readWorkingUtf8(origin.bytes);
          changes[file.path] = text;
          return { path: file.path, content: original };
        } catch { return { path: file.path, content: text }; }
      }
      return { path: file.path, content: await readWorkingUtf8(origin.bytes) };
    } catch { return { path: file.path, content: '', blob: file.bytes }; }
  }));
  const copy: PackWorkingCopy = { recordId: preview.recordId, originalId: preview.source.originalRecordId ?? preview.recordId,
    source: preview.source.kind === 'generated-from-record' ? 'generated' : 'zip',
    baseline, changes, revision: preview.root?.head ?? 0,
    fieldInputs: preview.recovery?.map(input => ({
      path: input.path, table: input.table, id: input.declarationId,
      field: input.fieldPath.slice(1).replace(/~1/g, '/').replace(/~0/g, '~'),
      baseRevision: input.baseRevision, original: input.original, raw: input.rawInput,
    })) };
  const manifest = baseline.find(file => file.path === 'datapack.json');
  if (!manifest) return copy;
  try {
    const identity = !manifest.blob && readWorkingJson(copy, manifest) as { formatVersion?: unknown; modName?: unknown } | null;
    return identity && identity.formatVersion === 2 && typeof identity.modName === 'string'
      ? { ...copy, entityFileMod: identity.modName } : copy;
  } catch { return copy; }
}

const decoder = new TextDecoder();
const encoder = new TextEncoder();
const parsedFiles = new WeakMap<WorkingFile, { text: string; value: unknown }>();

function readWorkingJson(copy: PackWorkingCopy, file: WorkingFile): unknown {
  const text = workingFileText(copy, file);
  const previous = parsedFiles.get(file);
  if (previous?.text === text) return previous.value;
  const value = freezeDocument(JSON.parse(text.replace(/^\uFEFF/, '')));
  parsedFiles.set(file, { text, value });
  return value;
}

export function workingFileText(copy: PackWorkingCopy, file: WorkingFile): string {
  return Object.prototype.hasOwnProperty.call(copy.changes, file.path) ? copy.changes[file.path]
    : typeof file.content === 'string' ? file.content : decoder.decode(file.content);
}

/** This explicit operation owns only the reviewed file, not the whole working revision. */
export function sameWorkingFileInput(before: PackWorkingCopy, latest: PackWorkingCopy, path: string): boolean {
  if (before === latest) return true;
  if (before.recordId !== latest.recordId) return false;
  const prior = before.baseline.find(file => file.path === path);
  const item = latest.baseline.find(file => file.path === path);
  if (!prior || !item) return prior === item;
  const kind = (file: WorkingFile) => file.kind ?? (isWorkingMarkdown(path) ? 'other' : 'json');
  if (kind(prior) !== kind(item)) return false;
  const input = (copy: PackWorkingCopy, file: WorkingFile) =>
    Object.hasOwnProperty.call(copy.changes, path) ? copy.changes[path] : file.blob ?? file.content;
  const a = input(before, prior);
  const b = input(latest, item);
  return a === b || a instanceof Uint8Array && b instanceof Uint8Array
    && a.length === b.length && a.every((byte, index) => byte === b[index]);
}

export function workingJsonRewriteText(copy: PackWorkingCopy, file: WorkingFile): string {
  try {
    if (Object.hasOwnProperty.call(copy.changes, file.path)) return copy.changes[file.path];
    if (file.blob) throw new Error();
    return typeof file.content === 'string' ? file.content
      : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(file.content);
  } catch { throw new Error(`[${file.path}] 无法无损读取原始字节；请从原文修复。`); }
}

export function editableWorkingFile(path: string): boolean {
  return path !== 'datapack.json' && /\.json$/i.test(path);
}

export function isWorkingMarkdown(path: string): boolean {
  return /\.md$/i.test(path);
}

export async function readWorkingUtf8(bytes: Blob): Promise<string> {
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await bytes.arrayBuffer());
}

export async function readWorkingMarkdown(path: string, bytes: Blob): Promise<string> {
  try { return await readWorkingUtf8(bytes); }
  catch { throw new Error(`[${path}] 无法读取有效的 UTF-8 文本。`); }
}

export function workingScope(copy: PackWorkingCopy) {
  const root = copy.baseline.find(file => file.path === 'datapack.json');
  if (!root) return;
  try {
    const manifest = readWorkingJson(copy, root) as PackManifest;
    return manifest?.formatVersion === 2 ? manifest : undefined;
  } catch { return; }
}

// A physical path is not a declaration. Current packs only expose manifest definitions.
export function workingDeclaredFiles(copy: PackWorkingCopy): readonly WorkingFile[] {
  const scope = workingScope(copy);
  if (copy.baseline.some(file=>file.path==='datapack.json') && (!scope || !Array.isArray(scope.definitions))) {
    throw new Error('Cannot identify declarations from the current manifest.');
  }
  const selected = scope && new Set(scope.definitions);
  return copy.baseline.filter(file => editableWorkingFile(file.path) && !isAuthorControl(file.path)
    && (!selected || selected.has(file.path)));
}

export function workingPackSource(copy: PackWorkingCopy, includeMarkdown = true, useDecodedEntries = true): PackSource {
  const files = includeMarkdown ? copy.baseline : copy.baseline.filter(file => !isWorkingMarkdown(file.path) && !isOrganizationControl(file.path));
  const source = new FolderPackSource(files.map(file => ({
    path: file.path,
    read: async () => file.blob ? new Uint8Array(await file.blob.arrayBuffer())
      : Object.prototype.hasOwnProperty.call(copy.changes, file.path) || typeof file.content === 'string'
      ? encoder.encode(workingFileText(copy, file)) : file.content,
    ...(useDecodedEntries && /\.json$/i.test(file.path) && !file.blob && { readJson: () => readWorkingJson(copy, file) }),
  })), true);
  return Object.assign(source, { revision: () => copy.revision });
}

const projectReads = new WeakMap<PackWorkingCopy, Promise<ProjectRead>>();
const completedProjectReads = new WeakMap<PackWorkingCopy, ProjectRead>();
const failedProjectReads = new WeakSet<PackWorkingCopy>();

/** Read the immutable files and declarations belonging to this exact working revision. */
export function readWorkingProject(copy: PackWorkingCopy): Promise<ProjectRead> {
  let result = projectReads.get(copy);
  if (!result) {
    result = readProject(workingPackSource(copy, false), false).then(project => {
      completedProjectReads.set(copy, project);
      return project;
    }, error => {
      failedProjectReads.add(copy);
      throw error;
    });
    projectReads.set(copy, result);
  }
  return result;
}

/** Evict only a failed exact read; consumers of successful or pending reads keep sharing it. */
export function retryWorkingProject(copy: PackWorkingCopy): Promise<ProjectRead> {
  if (failedProjectReads.delete(copy)) projectReads.delete(copy);
  return readWorkingProject(copy);
}

export function cachedWorkingProject(copy: PackWorkingCopy): ProjectRead | undefined {
  return completedProjectReads.get(copy);
}
