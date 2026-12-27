import { matchesDefinitionTable } from '../../data-services/authoring/definition-catalog';
import { collectDefinitionReferences } from '../../data-services/registry/runtime-content-reference-rules';
import type { ReferenceEntry } from '../../data-services/registry/runtime-content-reference-types';
import { readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { projectEntityKey } from '../../data-services/datapack/project-source';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { WorkingDefinitionChange,WorkingDefinition } from '../../data-services/datapack/working-definitions';
import type { WorkingFieldInput } from '../../data-services/datapack/working-copy';
import { defaultEntryActivation,type EntryActivation } from './entry-activation';
import { valueAt,setValueAt } from './structured-value';
import { validateStoryEntryActivation } from '../../data-services/validation/story-entry';
import { ENTRY_FIELD_SEEDS,workingEntryInput,isEntryOutcomeField } from './entry-field-seeds';
import type { StoryReferenceKind } from './property-options';


type EntryTable = 'activeStories' | 'passiveStories';

export async function workingEntryReferenceBlockers(copies: ReadonlyMap<string, PackWorkingCopy>, fallback: readonly Datapack[],
  id: string, table: EntryTable, change?: { table: EntryTable; activation: string }): Promise<string[]> {
  const projects = await Promise.all([...copies.values()].map(readWorkingProject));
  const unreadable = projects.flatMap(project => project.files.filter(file => file.role === 'definition' && !file.raw));
  if (unreadable.length) throw new Error(`无法核对引用，请先修正工作文件：${unreadable.map(file => file.path).join('、')}`);
  const modNames = new Set(projects.map(project => project.manifest?.modName));
  const entries: (ReferenceEntry & { source: string })[] = [];
  for (const project of projects) for (const record of project.definitions) {
    const fullId = projectEntityKey(record.value) ?? null;
    entries.push({ ref: { definitionKind: record.table, fullId }, value: record.value, source: record.source.path });
  }
  for (const pack of fallback) {
    if (modNames.has(pack.modName ?? 'base')) continue;
    for (const [definitionKind, values] of Object.entries(pack)) if (Array.isArray(values)) {
      for (const value of values) {
        const fullId = projectEntityKey(value) ?? null;
        entries.push({ ref: { definitionKind, fullId }, value, source: pack.modName ?? 'base' });
      }
    }
  }
  const blockers: string[] = [];
  for (const entry of entries) {
    for (const ref of collectDefinitionReferences(entry.ref, entry.value, entries)) {
      if (ref.value !== id || !ref.targetKinds?.some(kind => matchesDefinitionTable(kind, table))) continue;
      if (change && ref.targetKinds.some(kind => matchesDefinitionTable(kind, change.table))
        && (entry.ref.definitionKind !== 'passivePools' || change.activation === 'random')) continue;
      blockers.push(`${entry.source} · ${entry.ref.fullId ?? entry.ref.definitionKind} · ${ref.path}（${ref.relation}）`);
    }
  }
  return [...new Set(blockers)];
}



export type WorkingEntryFieldPlan = {kind:'activation';activation:EntryActivation}
  | {kind:'outcome';field:string;value:unknown} | {kind:'linked-story';storyId:string}
  | {kind:'edits';edits:WorkingDefinitionChange[]};
interface WorkingEntryPlanFacts {
  path:string;
  row:{table:WorkingDefinitionChange['table'];id:string;pointer?:string;value:WorkingDefinition};
  pending?:readonly WorkingFieldInput[];
  hasPending(field:string):boolean|undefined;
  currentAreaId():string|null|undefined;
  known(ref:StoryReferenceKind,value:unknown):boolean;
  spotInArea?(spotId:string,areaId:unknown):boolean;
}

/** Plan one authored field event against its exact declaration snapshot without touching DOM or files. */
export function planWorkingEntryField(working:WorkingEntryPlanFacts,input:{field:string;value:string;checked?:boolean}):WorkingEntryFieldPlan|undefined {
    const {field,value,checked}=input;
    const { row } = working;
    const current = row.value;
    const address = { kind: 'field' as const, path: working.path, table: row.table, id: row.id, pointer: row.pointer };
    const edits: WorkingDefinitionChange[] = [];
    const put = (key: string, value: unknown, unresolved = false) => edits.push({
      ...address, field: key, raw: JSON.stringify(value ?? null), unset: value === undefined, unresolved,
    });
    if (field === 'activation.kind') {
      if (value === 'active' || value === 'random' || value === 'affection') {
        return {kind:'activation',activation:defaultEntryActivation(value)};
      }
      return;
    }
    if (field.startsWith('activation.') || field === 'owner') {
        let activation = structuredClone(workingEntryInput(current, working.pending, 'activation'));
        if (!activation || typeof activation !== 'object' || Array.isArray(activation)) return;
        const kind = valueAt(activation, ['kind']);
        const known = working.known;
        if (field === 'activation.fallback.kind' && kind === 'active') {
          const areaId = working.currentAreaId();
          activation = value === 'fixed-area' ? { kind, fallback: { kind: 'fixed-area', areaId: known('area', areaId) ? areaId : '' } }
            : value === 'current-area' ? { kind, fallback: { kind: 'current-area' } } : { kind };
        } else if (field === 'activation.when.kind' && kind === 'affection') {
          setValueAt(activation, ['when'], value === 'after-story' ? { kind: 'after-story', storyId: current.storyId } : { kind: 'level', level: 1 });
        } else if (field === 'owner' && kind === 'affection') {
          if (!known('variant', value)) throw new Error('请选择有效的归属角色。');
          put('owner', value);
        } else {
          if (field === 'activation.fallback.areaId' && !known('area', value)) throw new Error('请选择有效的兜底接取地区。');
          if (field === 'activation.fallback.spotId' && value && (!known('spot',value) || !working.spotInArea?.(value,valueAt(activation,['fallback','areaId'])))) throw new Error('请选择属于该接取地区的设施。');
          if (field === 'activation.fallback.areaId' && valueAt(activation,['fallback','areaId']) !== value) setValueAt(activation,['fallback','spotId'],undefined,true);
          if (field === 'activation.when.storyId' && !known('story', value)) throw new Error('请选择有效的前置剧情。');
          const path = field.split('.').slice(1);
          const key = path.at(-1);
          const raw = value.trim();
          const numeric = key === 'level' || key === 'weight' || key === 'cooldownFrames';
          const number = raw && Number.isFinite(Number(raw)) && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw) ? Number(raw) : value;
          const remove = (key === 'cooldownFrames' || key === 'spotId') && !raw;
          const nextValue = numeric ? number : key === 'repeatable' ? value === 'true' : value;
          if (!setValueAt(activation, path, nextValue, remove)) return;
        }
        const candidate = { ...current, activation, ...(field === 'owner' ? { owner: value } : {}) };
        let unresolved = false;
        try { validateStoryEntryActivation(candidate, row.table === 'activeStories' ? 'active' : 'passive'); }
        catch { unresolved = true; }
        put('activation', activation, unresolved);
      } else if (field === 'completionStrategy') {
        if (value !== 'simple' && value !== 'conditional') return;
        return {kind:'outcome',field,value};
      } else if (field === 'outcome-seed') {
        const key = value;
        if (!ENTRY_FIELD_SEEDS[key] || !isEntryOutcomeField([key]) || current[key] !== undefined || working.hasPending(key)) return;
        return {kind:'outcome',field:key,value:structuredClone(ENTRY_FIELD_SEEDS[key].value)};
      } else if (field === 'travelToStartContext') {
        if (['', 'true', 'false'].includes(value)) return {kind:'outcome',field,value:value === '' ? undefined : value === 'true'};
        return;
      } else if (field === 'replayable') {
        if (!['', 'false', 'true'].includes(value)) return;
        put(field, value === '' ? undefined : value === 'true');
      } else if (field === 'storyId') {
        return {kind:'linked-story',storyId:value};
      } else if (field === 'availableInits' && checked===undefined) {
        const ids: unknown = JSON.parse(value);
        const previous = Array.isArray(current.availableInits) ? current.availableInits : [];
        if (!Array.isArray(ids) || new Set(ids).size !== ids.length ||
          !ids.every(id=>typeof id==='string' && (previous.includes(id)||working.known('init',id)))) return;
        put(field, ids);
      } else if (field === 'availableInits' && checked!==undefined) {
        const previous = Array.isArray(current.availableInits) ? current.availableInits : [];
        if (checked && !working.known('init',value)) throw new Error('请选择有效的世界线。');
        put(field, checked ? [...new Set([...previous, value])] : previous.filter(id => id !== value));
      } else if (field === 'tags' || field === 'extra') {
        const text = value.trim();
        let unresolved = false;
        if (text) try {
          const parsed = JSON.parse(text);
          unresolved = field === 'tags' ? !Array.isArray(parsed) || !parsed.every(tag => Array.isArray(tag)
            && tag.length && tag.every(segment => typeof segment === 'string' && segment.length))
            : !parsed || parsed.t !== 'dict' || typeof parsed.v !== 'object' || parsed.v === null || Array.isArray(parsed.v) || 'storyCatalog' in parsed.v;
        } catch { unresolved = true; }
        edits.push({ ...address, field, raw: value, unset: !text, unresolved });
      } else return;
    return edits.length?{kind:'edits',edits}:undefined;

}
