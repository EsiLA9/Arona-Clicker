import { authoredThemeFields } from '../registry/theme-references';
import { createAuthoringProjectIndex } from '../authoring/authoring-project-index';
import { ordinaryClickButtonTextIssues, projectStoryDefinition } from '../authoring/story-definition-projection';
import type { Datapack } from '../contracts/datapack';
import { isZipPicSrc, parsePicId, zipPathOf, isPicRef, safePictureUrl, isDirectUrl } from '../contracts/pic';
import { Registry } from '../registry/registry';
import { deriveAnonymousId, stableSerialize } from '../../engine/core/anonymous-id';
import { declarationKey } from './declarations';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS } from './fragment-parser';
import type { StoredPack } from './pack-record';
import { formatProjectDiagnostic, type DefinitionRecord, type ProjectRead } from './project-contract';
import { projectRecord } from './project-value';

import type { ContentInput } from './content-input';
export type { ContentInput } from './content-input';

type Purpose = 'inspect' | 'check' | 'prepare' | 'release';

import { compiledProject } from './compiled-project';
export { compiledProject } from './compiled-project';

export function validateStoryValue(value: unknown, label: string, refs?: Parameters<typeof projectStoryDefinition>[1]) {
  const story = projectRecord(value);
  if (!story || !Array.isArray(story.nodes)) return;
  const click = ordinaryClickButtonTextIssues(value)[0];
  if (click) throw new Error(`${label} · ${story.id} · ${click.nodeId} · interaction.text：按钮文案必须为非空文字。`);
  const result = projectStoryDefinition(value, refs);
  if (result.ok) return;
  const issue = result.issues[0];
  const index = Number(issue.path.match(/^nodes\[(\d+)\]/)?.[1]);
  const nodeId = projectRecord(story.nodes[index])?.id;
  const pointer = issue.path.replace(/^\$\.?/, '').replace(/\[(\d+)\]/g, '.$1').split('.')
    .map(part => '/' + part.replace(/~/g,'~0').replace(/\//g,'~1')).join('');
  throw new Error(`${label}${label.includes('#') ? pointer : ''} · ${story.id} · ${nodeId ?? issue.path} · ${issue.path}：${issue.message}`);
}

export const CONTENT_RULE_VERSION = 'ac-effective-1';

const preparedContentBrand: unique symbol = Symbol('prepared content');
export interface PreparedContent {
  readonly [preparedContentBrand]: true;
  readonly ruleVersion: string;
  readonly packOrder: readonly string[];
}

export type StorySourceTable = 'activeStories' | 'passiveStories' | 'stories';
export type BoundDeclarationTable = StorySourceTable | 'characters' | 'characterVariants' | 'npcs';

type AffectorRow = NonNullable<Datapack['affectorPacks']>[number];
type TriggerRow = NonNullable<Datapack['triggerDefs']>[number];
type PreparedImage = {
  bind: (registry: Registry) => void;
  affectors: readonly AffectorRow[];
  triggers: readonly TriggerRow[];
  facts: () => Record<string, unknown>;
  mergedDefinition: (table: string, key: string) => unknown;
  definitionOrigins: ReadonlyMap<string, string>;
};

const images = new WeakMap<PreparedContent, PreparedImage>();

/** Only a successful strict build receives a token that an instance can consume. */
function sealPrepared(registry: Registry, datapacks: readonly Datapack[], order: readonly string[],
  origins: readonly string[]): PreparedContent {
  const definitionOrigins = new Map<string, string>();
  for (const [index, datapack] of datapacks.entries()) {
    for (const table of ['stories', 'activeStories', 'passiveStories', 'characters', 'characterVariants', 'npcs'] as const) {
      for (const value of datapack[table] ?? []) definitionOrigins.set(JSON.stringify([table, value.id]), origins[index]!);
    }
  }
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
    mergedDefinition: installation.mergedDefinition,
    definitionOrigins,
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

/** Logical winner identity follows the same keyed merge order as the installed declaration tables. */
export function preparedDefinitionOrigin(content: PreparedContent, table: BoundDeclarationTable, id: string): string | undefined {
  return images.get(content)?.definitionOrigins.get(JSON.stringify([table, id]));
}

/** No mutable Registry escapes from this read. Used to attest the installed material, not recompile it. */
export function preparedFacts(content: PreparedContent, format: 'current' | 'before-theme-sources' = 'current'): unknown {
  const image = images.get(content);
  if (!image) throw new Error('未收到可校验的严格构建结果。');
  const registry = image.facts();
  // 3324d5e4 added this derived lookup to Registry without changing the content rules.
  // Only the detached pre-index digest projection omits it. Installed data stays intact.
  if (format === 'before-theme-sources') delete registry._themeDeclarationSources;
  return { registry, affectors: structuredClone(image.affectors), triggers: structuredClone(image.triggers) };
}

/** Compiler-owned merged value, never recomputed by ContentQuery. */
export function preparedMergedDefinition(content: PreparedContent, table: string, key: string): unknown {
  return images.get(content)?.mergedDefinition(table, key);
}

/** Direct compiled fixtures/tools still use the same validator and materialization, without a package directory. */
export function prepareCompiledDatapacks(datapacks: readonly Datapack[]): PreparedContent {
  return sealPrepared(validateDatapacks(datapacks), datapacks, datapacks.map(pack => pack.modName ?? 'base'),
    datapacks.map((pack, index) => JSON.stringify(['standalone', pack.modName ?? 'base', pack.version, index])));
}

export function validateDatapacks(datapacks: readonly Datapack[], projects?: readonly ProjectRead[], ids?: readonly string[]) {
  const registry = new Registry();
  const speakers = {
    characterVariants: new Map(datapacks.flatMap(pack => (pack.characterVariants ?? []).map(v => [v.id, v] as const))),
    npcs: new Map(datapacks.flatMap(pack => (pack.npcs ?? []).map(v => [v.id, v] as const))),
    pics: new Map(datapacks.flatMap(pack => (pack.pics ?? []).map(v => [v.id, v] as const))),
  };
  const worldLocations = {
    initIds: new Set(datapacks.flatMap(pack => pack.inits.map(row => row.id))),
    spotIds: new Set(datapacks.flatMap(pack => pack.spots.map(row => row.id))),
    areaIds: new Set(datapacks.flatMap(pack => pack.areas.map(row => row.id))),
  };
  const checkPic=(id:string,field:string,value:string|undefined,strict:boolean)=>{
    if(value===undefined)return;
    if(isPicRef(value)){if(speakers.pics.has(value))return;}
    else if(!strict&&isDirectUrl(value)&&safePictureUrl(value))return;
    throw new Error(id+'/'+field+': invalid or missing Pic: '+value);
  };
  for (const [i, datapack] of datapacks.entries()) {
    for(const row of datapack.areas)checkPic(row.id,'coverPicId',row.coverPicId,true);
    for(const rows of [datapack.spots,datapack.enhancements,datapack.gears,datapack.items])
      for(const row of rows??[])checkPic(row.id,'iconPicId',row.iconPicId,true);
    for(const row of datapack.items??[])if(row.icon&&isPicRef(row.icon))checkPic(row.id,'icon',row.icon,true);
    for(const row of datapack.characterVariants??[])if(row.avatar)checkPic(row.id,'avatar',row.avatar,false);
    for(const row of datapack.charaProfiles??[])for(const avatar of row.avatars??[])checkPic(row.id,'avatar',avatar.pic,true);
    const project = projects?.[i];
    const locations = new Map(project?.definitions.filter(row => row.table === 'stories').map(row => [row.ordinal, row.source]));
    for (const [ordinal, story] of datapack.stories.entries()) {
      const source = locations.get(ordinal);
      const label = source ? '工作文件 ' + (ids?.[i] ?? project!.packageRef) + ' · ' + source.path + '#' + source.documentPointer : datapack.modName ?? 'base';
      validateStoryValue(story, label, speakers);
    }
    for (const [ordinal, npc] of (datapack.npcs ?? []).entries()) {
      if (typeof npc.avatar !== 'string' || !parsePicId(npc.avatar) || speakers.pics.has(npc.avatar)) continue;
      const source = project?.definitions.find(row => row.table === 'npcs' && row.ordinal === ordinal)?.source;
      throw new Error(`${source ? source.path + '#' + source.documentPointer : npc.id}/avatar：图片引用不存在：${npc.avatar}`);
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

/**
 * The report may use richer source positions than the compiled pack, but it must not
 * observe different rows or order. A generated editor version is metadata only.
 */
function inputDrift(record: StoredPack, project: ProjectRead): string | undefined {
  if (project.status !== 'complete' || !project.manifest) return undefined; // Existing link diagnostics describe incomplete projects.
  const mismatched = (left: unknown, right: unknown) => left !== right && stableSerialize(left) !== stableSerialize(right);
  if (project.manifest.modName !== record.manifest.modName || project.manifest.formatVersion !== record.manifest.formatVersion
    || mismatched(project.manifest.dependencies, record.manifest.dependencies)
    || record.datapack.modName !== project.datapack.modName) return '清单身份或依赖不对应当前作者材料。';
  const rowsByTable = new Map<string, DefinitionRecord[]>();
  for (const row of project.definitions) {
    if (!rowsByTable.has(row.table)) rowsByTable.set(row.table, []);
    rowsByTable.get(row.table)!.push(row);
  }
  for (const table of DATAPACK_LIST_FIELDS) {
    const rows = rowsByTable.get(table) ?? [];
    const values = record.datapack[table] ?? [];
    if (rows.length !== values.length) return table + ' 的声明数量与实际装载行不符。';
    for (const [ordinal, row] of rows.entries()) {
      const installed = values[ordinal];
      if (row.ordinal !== ordinal || row.key !== declarationKey(table, installed) || mismatched(row.value, installed)) {
        return `${row.source.path}#${row.source.documentPointer} 的声明与实际装载行不符：${table}[${ordinal}]`;
      }
    }
    rowsByTable.delete(table);
  }
  for (const table of DATAPACK_SINGLETON_FIELDS) {
    const rows = rowsByTable.get(table) ?? [];
    const value = record.datapack[table];
    if (rows.length !== (value === undefined ? 0 : 1) || rows[0] && mismatched(rows[0].value, value)) {
      return table + ' 的合并输入与作者声明不符。';
    }
    rowsByTable.delete(table);
  }
  const rows = rowsByTable.get('extras') ?? [];
  const extras = record.datapack.extras ?? {};
  if (rows.length !== Object.keys(extras).length || rows.some(row => row.key === undefined
    || !Object.prototype.hasOwnProperty.call(extras, row.key) || mismatched(row.value, extras[row.key]))) {
    return 'extras 的合并输入与作者声明不符。';
  }
  rowsByTable.delete('extras');
  const unexpected = rowsByTable.keys().next().value;
  if (unexpected !== undefined) return '声明表没有对应编译材料：' + unexpected;
  return undefined;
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
    if (project && purpose !== 'inspect') {
      const drift = inputDrift(record, project);
      if (drift) problems.push(label + ' · ' + drift);
    }
  }
  for (const row of index?.link?.effective ?? []) {
    if (row.record.table !== 'pics') continue;
    const pic = projectRecord(row.record.value);
    if (typeof pic?.src !== 'string' || typeof pic.id !== 'string') continue;
    if(!isZipPicSrc(pic.src)&&safePictureUrl(pic.src))continue;
    const owner = index!.address(row)!;
    const mod = parsePicId(pic.id)?.mod ?? index!.coverage.projects.find(p => p.packageRef === row.packageRef)?.modName;
    const path = isZipPicSrc(pic.src)?zipPathOf(pic.src):pic.src;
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
  for (const {record} of inputs) {
    for (const {fields,label} of authoredThemeFields(record.datapack)) {
      if (fields?.themeId && index?.resolveReference(record.id,['themes'],fields.themeId).kind !== 'unique') {
        problems.push(record.id+' · '+label+': theme dependency unavailable: '+fields.themeId);
      }
    }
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
      const content = sealPrepared(registry, ordered.map(record => record.datapack), ordered.map(record => record.id),
        ordered.map(record => JSON.stringify(['adopted', record.packRecordId ?? record.id, record.authorRecordEpoch ?? null])));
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
