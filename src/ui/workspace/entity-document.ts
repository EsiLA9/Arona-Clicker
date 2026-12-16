import { declarationAddress } from '../../data-services/authoring/definition-catalog';
import { writeResourceDisplay } from '../../data-services/datapack/resource-display-working';
import type { PackCatalogReadModel, PackCatalogRecord } from '../../arona-clicker/contracts/runtime/runtime';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import { matchesWorkingFile, type PackWorkingCopies } from '../../data-services/datapack/working-copy';
import type { ItemDef } from '../../data-services/contracts/item';
import { changeWorkingDefinitions, workingDefinitionFiles, type WorkingDefinition } from '../../data-services/datapack/working-definitions';
import type { UIController } from '../controller/controller';
import type { BrowseInstanceSeed } from './browse-instance-manager';
import type { WorkbenchToolState } from './editor-browse-instances';

export const documentFields: Partial<Record<DatapackListField, string>> = {
  dropTables: 'entries guaranteed maxRolls condition',
  shops: 'name sections entries condition theme',
  gachaPools: 'name currency costPerPull rates members featured pity dupRewards',
  passivePools: 'name children tags owner cooldownFrames condition',
  areaMaps: 'name nodes edges collection openCondition',
  maps: 'name startNodeId nodes edges encounters entryInfo',
  characters: 'name displayName school rarity description',
  characterVariants: 'name proto isDefault curve progression colorGroupId',
  charaProfiles: 'activeName activeAvatar names avatars',
  cultivateCurves: 'maxLevel expTable starMax starCost levelBonusPerLevel',
  gears: 'name slot tiers description',
  favoriteItems: 'name owner stages description',
  uniqueWeapons: 'name owner stars description',
  traits: 'name description effects learnCondition',
  enhancements: 'name price autoApply effects affectorPackIds',
  triggerDefs: 'on condition effects once',
  affectorPacks: 'entries capabilities',
  funcletDefs: 'description params calc',
  milestones: 'condition',
  milestoneListeners: 'milestoneId areaId then',
  achievements: 'title clue rewardDescription listenerId',
  operationEvents: 'title initId resumeVersion initialLocationId locationIds tracks objectives cardPoolIds',
  operationLocations: 'stage enabledActionIds scenes routeEdges',
  operationActions: 'title allowedParticipantKinds requiredCapabilityIds effects target',
  studentOperationProfiles: 'characterId candidateActionIds actionPriorityIds strategyProfileId',
  operationStrategyProfiles: 'biases',
  operationCardPools: 'entries selector',
  pics: 'label src',
  resourceDisplays: 'label order detailLabel showWhen',
  tags: 'name parent description',
  colorGroups: 'name compositionType slots theme unlock',
  colorEquipments: 'name colorGroupId category whileEquipped unlock theme',
  themeDesigns: 'name entityKey theme unlock',
  items: 'name description type rarity maxStack useEffects',
};

export interface EntityRow {
  record: string;
  source: string;
  table: DatapackListField;
  key: string;
  label: string;
  path?: string;
  revision?: number;
  value: Record<string, unknown>;
}
// The runtime replaces RunningPackSource objects when the mounted package set changes.
// Keep one read snapshot per live source; mutable draft rows are always created separately.
const sourceRecords = new WeakMap<object, PackCatalogRecord>();

export function entityRows(ctrl: UIController, tables: DatapackListField[]) {
  const query = ctrl.host.packs;
  const index = ctrl.authoringProjectIndex();
  const rows: EntityRow[] = [];
  for (const pack of query.getRunningPackSources?.() ?? []) {
    const record = pack.packRecordId;
    let info = sourceRecords.get(pack);
    if (!info) {
      info = query.getPackRecord?.(record) ?? undefined;
      if (info) sourceRecords.set(pack, info);
    }
    const source = pack.name + ' · ' + pack.version + ' · ' + record;
    if (info?.editingMode === 'editing') {
      for (const { declaration: d, revision } of index?.declarationsForRecord(record) ?? []) {
        const table = d.record.table as DatapackListField;
        if (!tables.includes(table) || !d.key) continue;
        rows.push({record, revision, source, table, key: d.key, label: d.name || d.key, path: d.record.source.path,
          value: d.record.value as Record<string, unknown>});
      }
    } else if (info) for (const table of tables) {
      const values = info.datapack[table];
      if (!Array.isArray(values)) continue;
      for (const item of values) {
        const value = item as unknown as Record<string, unknown>;
        const key = String(value.id ?? value.resourceId);
        rows.push({record, source, table, key, value, label: String(value.displayName ?? value.name ?? value.title ?? value.label ?? key)});
      }
    }
  }
  return rows;
}

export function documentSeed(row: EntityRow): BrowseInstanceSeed<WorkbenchToolState> {
  const reuseKey = declarationAddress(row.record, row.table, row.key);
  return { providerKey: 'entity-document', kind: 'tool', reuseKey, resourceKey: reuseKey,
    state: {tool: {row, inputs: new Map(), message: ''} satisfies EntityDraft},
    presentation: { title: row.label, status: row.source } };
}

export interface EntityDraft {
  row: EntityRow;
  inputs: Map<string, string>;
  message: string;
  selected?: string;
}

export const itemTypes = ['consumable', 'material', 'key'] satisfies ItemDef['type'][];
export const itemRarities = ['common', 'rare', 'epic', 'legendary'] satisfies ItemDef['rarity'][];

export function saveEntity(copies: Pick<PackWorkingCopies, 'get' | 'writeFrom' | 'write'>, draft: EntityDraft) {
  const {row} = draft;
  const {record, table, path, key} = row;
  const copy = copies.get(record);
  if (!copy || !path) throw new Error('来源不可写。');
  if (row.revision === undefined || !matchesWorkingFile(copy, path, row.revision)) {
    throw new Error('来源文件已修改，请重新打开核对。原输入仍保留。');
  }
  if (table === 'resourceDisplays') {
    const value = {...row.value};
    for (const [field,text] of draft.inputs) {
      if (field === 'id' || field === 'resourceId') throw new Error('资源键不能更改。');
      value[field] = field === 'order' ? JSON.parse(text) : text;
      if (field === 'order' && !Number.isFinite(value[field])) throw new Error('排序须为数字。');
    }
    const next = writeResourceDisplay(copies,copy,value,{path,value:row.value});
    row.revision = next.revision;
    row.value = value;
    draft.inputs.clear();
    return next;
  }
  const matches = workingDefinitionFiles(copy, [table]).flatMap(file =>
    file.rows.filter(r => r.id === key).map(r => ({path: file.path, r})));
  const match = matches[0];
  if (matches.length !== 1 || match.path !== path || JSON.stringify(match.r.value) !== JSON.stringify(row.value)
    || copy.fieldInputs?.some(input => input.path === path && input.table === table && input.id === key)) {
    throw new Error('目标缺失、重复或已修改，请核对工作文件。原输入仍保留。');
  }
  const value = {...match.r.value} as WorkingDefinition;
  for (const [field, text] of draft.inputs) {
    if (field === 'id' || field === 'resourceId' || !Object.prototype.hasOwnProperty.call(value, field)) throw new Error('不可编辑该字段。');
    const old = value[field];
    try {
      const next = typeof old === 'string' ? text : JSON.parse(text);
      if (typeof old !== typeof next || Array.isArray(old) !== Array.isArray(next) || next === null && old !== null
        || typeof next === 'number' && !Number.isFinite(next)) throw new Error();
      value[field] = next;
    } catch { throw new Error(field + ' 的格式不正确，请修正后保存。'); }
  }
  if (table === 'items') {
    if (draft.inputs.has('type') && !itemTypes.some(type => type === value.type)) {
      throw new Error('物品类型应为 consumable、material 或 key。');
    }
    if (draft.inputs.has('rarity') && !itemRarities.some(rarity => rarity === value.rarity)) {
      throw new Error('物品稀有度应为 common、rare、epic 或 legendary。');
    }
    if (draft.inputs.has('maxStack') && (!Number.isSafeInteger(value.maxStack) || Number(value.maxStack) < 1)) {
      throw new Error('物品最大堆叠应为正整数。');
    }
  }
  if (table === 'operationEvents' && (!Array.isArray(value.locationIds) || !value.locationIds.includes(value.initialLocationId))) {
    throw new Error('首地点必须属于当前事件的地点列表。');
  }
  if (table === 'funcletDefs' && Array.isArray(value.params)
    && new Set(value.params.map(p => p?.name)).size !== value.params.length) throw new Error('函数参数重名。');
  if (table === 'cultivateCurves' && (!Number.isSafeInteger(value.maxLevel) || Number(value.maxLevel) < 1)) {
    throw new Error('等级上限应为正整数。');
  }
  if (table === 'charaProfiles') for (const [field, list] of [['activeAvatar','avatars'],['activeName','names']]) {
    const options = value[list];
    if (value[field] !== undefined && (!Array.isArray(options) || !options.some(x => x?.id === value[field]))) {
      throw new Error(field+' 在当前档案中不存在。');
    }
  }
  if (table === 'maps' || table === 'areaMaps') validateEdges(value);
  const next = changeWorkingDefinitions(copies, record, copy.revision,
    [{kind:'replace', table, path, id:key, pointer:match.r.pointer, value}]);
  row.revision = next.revision;
  row.value = value;
  draft.inputs.clear();
  return next;
}

export function validateEdges(value: Record<string, unknown>) {
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) throw new Error('请提供节点和边。');
  const ids = new Set(value.nodes.map(node => node?.id));
  if (ids.size !== value.nodes.length || ids.has(undefined)) throw new Error('节点 ID 缺失或重复。');
  if (value.startNodeId !== undefined && !ids.has(value.startNodeId)) throw new Error('起点不存在。');
  value.edges.forEach((edge,i) => {
    if (!ids.has(edge?.fromNodeId) || !ids.has(edge?.toNodeId)) throw new Error('第 '+(i+1)+' 条边的端点不存在。');
  });
}
