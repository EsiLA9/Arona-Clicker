import { createAuthoringProjectIndex } from '../authoring/authoring-project-index';
import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../authoring/story-definition-projection';
import type { Datapack } from '../contracts/datapack';
import { isZipPicSrc, parsePicId, zipPathOf } from '../contracts/pic';
import { Registry } from '../registry/registry';
import { deriveAnonymousId } from '../../engine/core/anonymous-id';
import { declarationKey, pointerToken } from './declarations';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS } from './fragment-parser';
import type { StoredPack } from './pack-manager';
import type { AuthorFile } from './pack-file-storage';
import { formatProjectDiagnostic, projectRecord, type DefinitionRecord, type ProjectRead } from './project-source';

export interface ContentInput {
  record: StoredPack;
  project?: ProjectRead;
  revision?: number;
  files?: readonly AuthorFile[];
}

type Purpose = 'inspect' | 'check' | 'prepare' | 'release';

/** A compiled bundle already owns values, not source documents. Do not invent physical paths. */
export function compiledProject(record: StoredPack): ProjectRead {
  const { id, datapack, manifest } = record;
  const packageRef = 'compiled:' + id;
  const definitions: DefinitionRecord[] = [];
  function add(table: string, value: unknown, ordinal: number, pointer: string, key = declarationKey(table, value)) {
    definitions.push({ table, value, ordinal, key, occurrenceId: pointer,
      source: { packageRef, path: '<' + id + '>', documentPointer: pointer } });
  }
  for (const table of DATAPACK_LIST_FIELDS) {
    datapack[table]?.forEach((row, i) => add(table, row, i, '/' + table + '/' + i));
  }
  for (const table of DATAPACK_SINGLETON_FIELDS) {
    if (datapack[table] !== undefined) add(table, datapack[table], 0, '/' + table);
  }
  Object.entries(datapack.extras ?? {}).forEach(([key, value], i) => add('extras', value, i, '/extras/' + pointerToken(key), key));
  return { project: packageRef, packageRef, definitions, manifest, datapack, status: 'complete', files: [], diagnostics: [] };
}

export function validateStoryValue(value: unknown, label: string) {
  const story = projectRecord(value);
  if (!story || !Array.isArray(story.nodes)) return;
  const click = ordinaryClickButtonTextIssues(value)[0];
  if (click) throw new Error(`${label} · ${story.id} · ${click.nodeId} · interaction.text：按钮文案必须为非空文字。`);
  const result = projectStoryDefinition(value);
  if (result.ok) return;
  const issue = result.issues[0];
  const index = Number(issue.path.match(/^nodes\[(\d+)\]/)?.[1]);
  const nodeId = projectRecord(story.nodes[index])?.id;
  throw new Error(`${label} · ${story.id} · ${nodeId ?? issue.path} · ${issue.path}：${issue.message}`);
}

export const CONTENT_RULE_VERSION = 'ac-effective-1';

const preparedContentBrand: unique symbol = Symbol('prepared content');
export interface PreparedContent {
  readonly [preparedContentBrand]: true;
  readonly ruleVersion: string;
  readonly packOrder: readonly string[];
}

type AffectorRow = NonNullable<Datapack['affectorPacks']>[number];
type TriggerRow = NonNullable<Datapack['triggerDefs']>[number];
type PreparedImage = {
  bind: (registry: Registry) => void;
  affectors: readonly AffectorRow[];
  triggers: readonly TriggerRow[];
  facts: () => unknown;
};

const images = new WeakMap<PreparedContent, PreparedImage>();

/** Only a successful strict build receives a token that an instance can consume. */
function sealPrepared(registry: Registry, datapacks: readonly Datapack[], order: readonly string[]): PreparedContent {
  const affectors = new Map<string, AffectorRow>();
  const triggers = new Map<string, TriggerRow>();
  for (const pack of datapacks) {
    for (const row of pack.affectorPacks ?? []) affectors.set(row.id, row);
    for (const row of pack.triggerDefs ?? []) {
      const id = row.id?.trim() ? row.id : deriveAnonymousId('anon:trigger:global', row);
      // Replacements move to the most recent registration slot, unlike ordinary keyed tables.
      triggers.delete(id);
      triggers.set(id, { ...row, id });
    }
  }
  const content: PreparedContent = Object.freeze({
    [preparedContentBrand]: true as const,
    ruleVersion: CONTENT_RULE_VERSION,
    packOrder: Object.freeze([...order]),
  });
  const installation = registry.captureInstallation();
  images.set(content, {
    bind: installation.bind,
    affectors: structuredClone([...affectors.values()]),
    triggers: structuredClone([...triggers.values()]),
    facts: installation.facts,
  });
  return content;
}

/** The target registry is empty/unpublished, or belongs to an explicitly initialized standalone tool. */
export function bindPreparedContent(content: PreparedContent, registry: Registry) {
  const image = images.get(content);
  if (!image) throw new Error('未收到可安装的严格构建结果。');
  image.bind(registry);
  return { affectors: structuredClone([...image.affectors]), triggers: structuredClone([...image.triggers]) };
}

/** No mutable Registry escapes from this read. Used to attest the installed material, not recompile it. */
export function preparedFacts(content: PreparedContent): unknown {
  const image = images.get(content);
  if (!image) throw new Error('未收到可校验的严格构建结果。');
  return { registry: image.facts(), affectors: structuredClone(image.affectors), triggers: structuredClone(image.triggers) };
}

/** Direct compiled fixtures/tools still use the same validator and materialization, without a package directory. */
export function prepareCompiledDatapacks(datapacks: readonly Datapack[]): PreparedContent {
  return sealPrepared(validateDatapacks(datapacks), datapacks, datapacks.map(pack => pack.modName ?? 'base'));
}

export function validateDatapacks(datapacks: readonly Datapack[], projects?: readonly ProjectRead[], ids?: readonly string[]) {
  const registry = new Registry();
  const worldLocations = {
    initIds: new Set(datapacks.flatMap(pack => pack.inits.map(row => row.id))),
    areaIds: new Set(datapacks.flatMap(pack => pack.areas.map(row => row.id))),
  };
  for (const [i, datapack] of datapacks.entries()) {
    const project = projects?.[i];
    const locations = new Map(project?.definitions.filter(row => row.table === 'stories').map(row => [row.ordinal, row.source]));
    for (const [ordinal, story] of datapack.stories.entries()) {
      const source = locations.get(ordinal);
      const label = source ? '工作文件 ' + (ids?.[i] ?? project!.packageRef) + ' · ' + source.path + '#' + source.documentPointer : datapack.modName ?? 'base';
      validateStoryValue(story, label);
    }
    registry.load(datapack, worldLocations);
  }
  registry.validateWorldBindings();
  registry.validateCharacterRefs();
  registry.validateAreaMapRefs();
  registry.validateShopRefs();
  registry.validateTagRefs();
  return registry;
}

/** Inputs are already pinned by their owners. No live game, workspace or storage writes. */
export function buildContent(inputs: readonly ContentInput[], purpose: Purpose, targetId?: string) {
  const sources = inputs.map(({ record, project, revision }) => ({
    recordId: record.id, revision: revision ?? 0, project: project ?? compiledProject(record),
    label: record.manifest.modName + '@' + record.manifest.version + (revision === undefined ? '' : ' r' + revision),
  }));
  const index = createAuthoringProjectIndex(sources, 'link');
  const problems: string[] = [];
  const counts = { packages: inputs.length, declarations: index?.catalog.declarations.length ?? 0,
    links: index ? 1 : 0, candidates: 0, writes: 0 };
  const reads = sources.map(({ recordId, project }) => ({ recordId, source: project.counts }));
  const report = { sources, counts, reads, index, problems };
  const blocked = () => ({ kind: 'blocked' as const, report });
  const byMod = new Map(inputs.map(input => [input.record.manifest.modName, input.record]));
  const filesByMod = new Map(inputs.map(({ record }) => [record.manifest.modName, new Set(record.images.map(image => image.path))]));
  const missing = index?.referenceDiagnostics().filter(({ reference: ref }) =>
    ref.confidence === 'declared' && ref.scope !== 'candidate' && ref.targetKinds?.length
    && (ref.status === 'missing' || ref.status === 'ambiguous')) ?? [];
  for (const [i, { record, project }] of inputs.entries()) {
    const { label } = sources[i];
    const { icon, modName } = record.manifest;
    if (icon && !filesByMod.get(modName)?.has(icon)) problems.push(label + ' · datapack.json#/icon 引用的图片未进入发行投影：' + icon);
    for (const issue of project?.diagnostics ?? []) problems.push(label + ' · ' + formatProjectDiagnostic(issue));
  }
  for (const row of index?.link?.effective ?? []) {
    if (row.record.table !== 'pics') continue;
    const pic = projectRecord(row.record.value);
    if (typeof pic?.src !== 'string' || !isZipPicSrc(pic.src) || typeof pic.id !== 'string') continue;
    const owner = index!.address(row)!;
    const mod = parsePicId(pic.id)?.mod ?? index!.coverage.projects.find(p => p.packageRef === row.packageRef)?.modName;
    const path = zipPathOf(pic.src);
    if (!mod || !filesByMod.get(mod)?.has(path)) {
      const at = row.record.source;
      problems.unshift(`${owner.label} · ${at.path}#${at.documentPointer}/src 引用的图片未进入发行投影：${path}`);
    }
  }
  for (const issue of index?.link?.problems ?? []) problems.push(issue.message);
  for (const { label, reference: ref } of missing) {
    const at = ref.source.source;
    const reason = ref.status === 'ambiguous' ? '存在歧义' : '缺少发行声明';
    problems.push(`${label} · ${at.path}#${at.documentPointer ?? ''} 的${ref.relation}${reason} ${ref.value}`);
  }
  if (purpose === 'inspect') return { kind: 'inspected' as const, report };
  if (problems.length) return blocked();
  const order = index?.coverage.projects.map(project => project.modName!) ?? [];
  const ordered = order.map(name => byMod.get(name)!);
  const projects = new Map(sources.map(source => [source.recordId, source.project]));
  try {
    counts.candidates++;
    const registry = validateDatapacks(ordered.map(record => record.datapack), ordered.map(record => projects.get(record.id)!), ordered.map(record => record.id));
    if (purpose === 'prepare') {
      const content = sealPrepared(registry, ordered.map(record => record.datapack), ordered.map(record => record.id));
      return { kind: 'prepared' as const, report, content, ordered };
    }
    if (purpose === 'release') {
      const files = inputs.find(input => input.record.id === targetId)?.files;
      if (!files?.length) throw new Error('缺少发行目标文件。');
      return { kind: 'released' as const, report, files };
    }
    return { kind: 'inspected' as const, report };
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
    return blocked();
  }
}
