import {migrateMapNodeArt} from '../contracts/map-node-art-migration';
import { checkCurrentManifest } from '../authoring/schema/read';
import { pointerToken, usesManifestOrder } from './declarations';
import { declaredDocumentFacts } from './declared-document';
import { isListField, isSingletonField, mergeFragments, type DatapackFragment } from './fragment-parser';
import { parsePackManifest, type PackManifest } from './manifest';
import type { DefinitionRecord, ProjectDiagnostic, ProjectRead, SourceFile, SourcePoint } from './project-contract';
import { SourceError, isPackImagePath, normalizeProjectPath, type SourceSnapshot } from './source-snapshot';

const root = 'datapack.json';
const compare = (a = '', b = '') => a < b ? -1 : a > b ? 1 : 0;
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const message = (e: unknown) => e instanceof Error ? e.message : String(e);

/** Only fixed candidate inputs may transform a decoded declaration file, before local facts. */
export type DeclaredProjectOverlay = ReadonlyMap<string, (raw: Record<string, unknown>) => Record<string, unknown>>;

let request = 0;

/** Resolve places for an overlay, without treating any draft declaration as validated content. */
export async function readDeclaredLocations(snapshot: SourceSnapshot): Promise<ProjectRead> {
  const manifest = snapshot.entries.find(entry => entry.path === root);
  if (!manifest) throw new SourceError('manifest', root, '缺少根目录 datapack.json。');
  return readDeclaredProject(snapshot, await manifest.decode(), false, undefined, undefined, true);
}

export async function readDeclaredProject(snapshot: SourceSnapshot, rawManifest: unknown, bytes: boolean | 'images', advance?: () => void, overlay?: DeclaredProjectOverlay, locationsOnly = false): Promise<ProjectRead> {
  const project = 'declared-' + ++request;
  const definitions: DefinitionRecord[] = [];
  const files: SourceFile[] = [];
  const diagnostics: ProjectDiagnostic[] = [];
  const result = { project, packageRef: project, definitions, files, diagnostics };
  function report(at: SourcePoint, code: string, message: string, stage: ProjectDiagnostic['stage'] = 'collect',
    related: SourcePoint[] = [], params: Record<string, string> = {}) {
    diagnostics.push({ ...at, packageRef: project, revision: snapshot.revision, code, message, stage,
      severity: 'error', blocks: 'package', related, params });
  }
  let manifest: PackManifest;
  try { manifest = parsePackManifest(rawManifest); }
  catch (error) {
    report({ path: root }, 'manifest.invalid', message(error), 'decode');
    return { ...result, counts: snapshot.counts, status: 'incomplete' };
  }
  for (const issue of checkCurrentManifest(rawManifest)) {
    report({ path:root,documentPointer:issue.pointer },issue.code,issue.message,'decode');
  }
  if (diagnostics.length) return { ...result, counts:snapshot.counts, status:'incomplete' };
  const entries = new Map(snapshot.entries.map(entry => [entry.path, entry]));
  const selected = new Set<string>();
  const groups = new Map<string, DefinitionRecord[]>();
  let partial = false;
  for (const [i, path] of (manifest.definitions ?? []).entries()) {
    const at = { path: root, documentPointer: '/definitions/' + i };
    const entry = entries.get(path);
    if (!entry || entry.role !== 'definition' || normalizeProjectPath(path) !== path || selected.has(path)) {
      report(at, 'scope.invalid', '声明文件不存在、重复或路径无效：' + path, 'collect', [], { path });
      partial = true;
    } else selected.add(path);
  }

  function collect(path: string, raw: Record<string, unknown>) {
    const facts = declaredDocumentFacts(raw, locationsOnly);
    partial ||= facts.partial;
    for (const { name: table, rows: localRows } of facts.tables) {
      const rows = groups.get(table) ?? [];
      groups.set(table, rows);
      for (const { pointer: documentPointer, key, value } of localRows) {
        rows.push({ source: { packageRef: project, path, documentPointer },
          occurrenceId: JSON.stringify([path, documentPointer]), table, key, value, ordinal: rows.length });
      }
    }
    for (const { pointer, code, message, stage, field } of facts.diagnostics) {
      report({ path, documentPointer: pointer }, code, message, stage, [], field === undefined ? {} : { field });
    }
  }

  const ordered = [...entries.values()].sort((a, b) => compare(a.path, b.path));
  await Promise.all(ordered.map(async entry => {
    const { path } = entry;
    const role = selected.has(path) ? 'definition' : entry.role === 'manifest' || entry.role === 'asset' ? entry.role : 'other';
    const file: SourceFile = { path, role, writable: false };
    files.push(file);
    if (role === 'other' && bytes !== true) return;
    try {
      if (bytes === true) file.bytes = await entry.read();
      else if (bytes === 'images' && isPackImagePath(path)) { await entry.read(); advance?.(); }
      if (role !== 'definition') return;
      const raw = await entry.decode();
      if (!object(raw)) throw new Error('声明文件必须是对象。');
      file.raw = raw;
      advance?.();
    } catch (error) {
      if (bytes === 'images' && error instanceof Error && 'code' in error && error.code === 'changed') throw error;
      file.bytes ??= await entry.read().catch(() => undefined);
      partial = true;
      report({ path }, 'document.invalid', message(error), 'decode');
    }
  }));
  try { await snapshot.verify(); }
  catch (error) {
    if (bytes === 'images') throw error;
    report({ path: '.' }, 'source.changed', message(error), 'decode');
    return { ...result, counts: snapshot.counts, files: [], status: 'incomplete' };
  }
  const pending = new Map(overlay);
  for (const file of files) if (file.raw) {
    const transform = pending.get(file.path);
    if (transform) {
      pending.delete(file.path);
      try { file.raw = transform(file.raw); }
      catch (error) { report({ path: file.path }, 'selection.changed', message(error)); continue; }
    }
    collect(file.path, file.raw);
  }
  for (const path of pending.keys()) {
    report({ path }, 'selection.missing', '选定声明的当前文件已缺失或无法解析。');
  }

  if (locationsOnly) {
    for (const rows of groups.values()) definitions.push(...rows);
    return { ...result, counts: snapshot.counts, manifest, status: 'incomplete' };
  }

  const fragment: DatapackFragment = { lists: {}, singletons: {} };
  const order = manifest.order ?? {};
  for (const table of new Set([...groups.keys(), ...Object.keys(order)].sort())) {
    const rows = groups.get(table) ?? [];
    const first = new Map<string, SourcePoint>();
    for (const { key, source } of rows) {
      if (key === undefined) continue;
      const other = first.get(key);
      if (other) report(source, 'key.duplicate', table + ' 重复声明：' + key, 'collect', [other], { key });
      else first.set(key, source);
    }
    const pointer = '/order/' + pointerToken(table);
    const ranks = new Map<string, number>();
    if (usesManifestOrder(table)) {
      for (const [i, key] of (order[table] ?? []).entries()) {
        const at = { path: root, documentPointer: pointer + '/' + i };
        if (ranks.has(key)) report(at, 'order.duplicate', '顺序键重复：' + key);
        else if (!partial && !first.has(key)) report(at, 'order.unknown', '顺序键没有对应声明：' + key);
        ranks.set(key, i);
      }
      for (const [key, source] of first) {
        if (!ranks.has(key)) report({ path: root, documentPointer: pointer }, 'order.missing',
          '顺序缺少声明：' + key, 'collect', [source], { key });
      }
    } else if (Object.prototype.hasOwnProperty.call(order, table)) {
      report({ path: root, documentPointer: pointer }, 'order.unsupported', '此表不接受显式顺序：' + table);
    }
    const rank = (row: DefinitionRecord) => ranks.get(row.key ?? '') ?? Infinity;
    rows.sort((a, b) => rank(a) - rank(b) || compare(a.key, b.key));
    rows.forEach((row, ordinal) => { row.ordinal = ordinal; definitions.push(row); });
    if (isListField(table)) fragment.lists[table] = rows.map(row => table==='areaMaps'?migrateMapNodeArt(row.value):row.value);
    else if (isSingletonField(table) && rows.length) Object.assign(fragment.singletons, { [table]: rows[0].value });
    else if (table === 'extras') fragment.extras = Object.fromEntries(rows.map(row => [row.key, row.value])) as DatapackFragment['extras'];
  }
  if (diagnostics.length) {
    diagnostics.sort((a, b) => compare(a.path, b.path) || compare(a.documentPointer, b.documentPointer)
      || compare(a.code, b.code) || compare(a.params?.key, b.params?.key));
    return { ...result, counts: snapshot.counts, manifest, status: 'incomplete' };
  }
  const { name, version, modName } = manifest;
  const datapack = { ...mergeFragments([structuredClone(fragment)]), name, version, modName };
  return { ...result, counts: snapshot.counts, manifest, status: 'complete', datapack };
}
