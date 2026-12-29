import type { UIContext } from '../runtime/context';
import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { workingDefinitionFiles,workingEntityFiles } from '../../data-services/datapack/working-definitions';
import { freezeDocument } from '../../data-services/datapack/source-snapshot';
import { valueAt,type ValuePath } from '../story-editor/structured-value';
import { AuthorViewSave,type AuthorViewSaveState } from '../workspace/author-view-save';
import { type openWorkingListDialog } from '../workspace/working-list-controls';
import type { WorldBrowseInstance as WorldBrowserSession } from "./world-browser-provider";
export const worldTables = { init: 'inits', area: 'areas', spot: 'spots' } as const;
export const worldDefaults = {
  inits: { field: 'defaultAreas', table: 'areas', parent: 'initId', label: '默认区域' },
  areas: { field: 'defaultSpots', table: 'spots', parent: 'areaId', label: '默认设施' },
} as const;

const fieldReads=new WeakMap<PackWorkingCopy,Map<string,ReturnType<typeof readWorldFields>>>();
const childReads=new WeakMap<PackWorkingCopy,Map<'areas'|'spots',readonly {id:string;value:Record<string,unknown>}[]>>();
function readClassicChildren(copy:PackWorkingCopy,table:'areas'|'spots') {
  let byTable=childReads.get(copy);
  if(Object.isFrozen(copy)&&byTable?.has(table))return byTable.get(table)!;
  let rows:readonly {id:string;value:Record<string,unknown>}[];
  try{rows=workingDefinitionFiles(copy,[table]).flatMap(file=>file.rows.map(row=>({id:row.id,value:row.value})));}
  catch{return []; /* The selected declaration remains readable; no invented children. */}
  if(Object.isFrozen(copy)){
    freezeDocument(rows);
    if(!byTable)childReads.set(copy,byTable=new Map());
    byTable.set(table,rows);
  }
  return rows;
}
function readWorldFields(copy:PackWorkingCopy,target:NonNullable<WorldBrowserSession['state']['provider']['target']>) {
  try {
    const table = worldTables[target.kind];
    const defaults = table === 'spots' ? undefined : worldDefaults[table];
    const files = workingEntityFiles(copy, [table], target.id);
    const matches = files.flatMap(file => file.rows.filter(row => row.table === table && row.id === target.id)
      .map(row => ({ path: file.path, value: row.value, pointer: row.pointer })));
    if (matches.length !== 1) return undefined;
    const { path, value, pointer } = matches[0];
    const hasPending = (field: string) => copy.fieldInputs?.find(input => input.path === path && input.table === table
      && input.id === value.id && input.field === field);
    // Only cache data decoded from this exact immutable author revision. Never cache the file/parser's mutable global result.
    if(Object.isFrozen(copy))freezeDocument(value);
    const fields={copy,table,path,value,pointer,defaults,get children(){return defaults?readClassicChildren(copy,defaults.table):[];},hasPending};
    return Object.isFrozen(copy)?Object.freeze(fields):fields;
  } catch { /* Invalid file text can be corrected in the file editor. */ }
  return undefined;
}
export function worldWorkingFields(session:WorldBrowserSession,copies?:Pick<RuntimeWorkingCopyPort,'get'>){
  const {target,packRecordId,recovery}=session.state.provider;
  const copy=packRecordId?copies?.get(packRecordId):undefined;
  if(!target||recovery||!copy)return undefined;
  if(!Object.isFrozen(copy))return readWorldFields(copy,target);
  let cache=fieldReads.get(copy);
  if(!cache)fieldReads.set(copy,cache=new Map());
  const key=JSON.stringify([target.kind,target.id]);
  if(!cache.has(key))cache.set(key,readWorldFields(copy,target));
  return cache.get(key);
}

/** A condition's suggestions come from the current author source, not the
 * player's temporary flags or the world the player happens to be visiting. */
export function worldConditionContext(ctx:UIContext,working:{table:string;value:Record<string,unknown>;copy?:PackWorkingCopy}){
  const owner=working.copy?.recordId;
  const index=ctx.authoringProjectIndex;
  let initId:unknown=working.table==='inits'?working.value.id:working.value.initId;
  if(working.table==='spots'&&typeof working.value.areaId==='string'){
    const areaId=working.value.areaId;
    const resolution=owner?index?.resolveReference(owner,['areas'],areaId):undefined;
    if(resolution?.kind==='unique')initId=valueAt(resolution.row.declaration.record.value,['initId']);
    else if(!index?.candidates('areas',areaId).length&&!index?.coverage.projects.some(project=>project.modName===areaId.split(':')[0]))
      initId=ctx.game.registry.areas.get(areaId)?.initId;
  }
  const flags=new Set<string>();
  const scan=(value:unknown)=>{
    if(!value||typeof value!=='object')return;
    if(Array.isArray(value)){for(const item of value)scan(item);return;}
    const item=value as Record<string,unknown>;
    const name=item.target==='flag'?item.key:item.op==='setFlag'||item.op==='removeFlag'?item.flagId??item.target:undefined;
    if(typeof name==='string'&&name)flags.add(name);
    for(const child of Object.values(item))scan(child);
  };
  if(owner)for(const row of index?.declarationsForRecord(owner)??[])scan(row.declaration.record.value);
  scan(working.value);
  return {availableInits:typeof initId==='string'&&initId?[initId]:[],globalFlags:[...flags].sort((a,b)=>a.localeCompare(b))};
}

export const acceptedWorldViewEdits = new WeakMap<WorldBrowserSession['state'], PackWorkingCopy>();
export type WorldFields = Pick<NonNullable<ReturnType<typeof worldWorkingFields>>, 'table' | 'path' | 'value' | 'hasPending' | 'defaults'> & {
  copy?: PackWorkingCopy;
  children: readonly { id: string; value: Record<string, unknown> }[];
};
export function worldWorkingLists(working: WorldFields) {
  const lists: Array<{ path: ValuePath; kind: Parameters<typeof openWorkingListDialog>[3]['kind']; label: string; value: unknown; pending?: boolean }> = [];
  if (working.table === 'inits') {
    const pending = working.hasPending('purchaseCost');
    let value: unknown = working.value.purchaseCost;
    if (pending) try { value = JSON.parse(pending.raw); } catch { value = pending.raw; }
    lists.push({ path: ['purchaseCost'], kind: 'resource-amount', label: '解锁费用', value, pending: Boolean(pending) });
  }
  if (working.table !== 'spots') return lists;
  const fields = { purchaseOptions: worldFieldValue(working, 'purchaseOptions'), levelUpgrades: worldFieldValue(working, 'levelUpgrades') };
  const payments = (path: ValuePath, label: string) => {
    const options = valueAt(fields, path);
    if (!Array.isArray(options)) return;
    options.forEach((option, index) => {
      const id = valueAt(option, ['id']);
      if (typeof id !== 'string') return;
      lists.push({ path: [...path, index, 'costs'], kind: 'payment-cost', label: `${label} · ${id}`, value: valueAt(option, ['costs']) });
    });
  };
  payments(['purchaseOptions'], '购买费用');
  if (Array.isArray(fields.levelUpgrades)) fields.levelUpgrades.forEach((upgrade, index) => {
    const level = valueAt(upgrade, ['level']);
    const path = ['levelUpgrades', index];
    lists.push({ path: [...path, 'effects'], kind: 'effect', label: `Lv.${level} 升级效果`, value: valueAt(upgrade, ['effects']) });
    payments([...path, 'paymentOptions'], `Lv.${level} 升级费用`);
  });
  return lists;
}

export function worldFieldValue(working: WorldFields, field: string): unknown {
  const pending = working.hasPending(field);
  if (!pending) return working.value[field];
  try { return JSON.parse(pending.raw); } catch { return pending.raw; }
}

export function worldDefaultIds(working: WorldFields): string[] | undefined {
  if (!working.defaults || working.hasPending(working.defaults.field)) return undefined;
  const ids = working.value[working.defaults.field];
  return Array.isArray(ids) && ids.every(id => typeof id === 'string') ? ids : undefined;
}

export function worldTagInputs(working: WorldFields): string[] | undefined {
  const pending = working.hasPending('tags');
  if (pending) {
    try {
      const raw: unknown = JSON.parse(pending.raw);
      return Array.isArray(raw) && raw.every(item => typeof item === 'string') ? raw : undefined;
    } catch { return undefined; }
  }
  const tags = working.value.tags;
  if (tags === undefined) return [];
  return Array.isArray(tags) && tags.every(path => Array.isArray(path) && path.every(item => typeof item === 'string'))
    ? tags.map(path => path.join('/')) : undefined;
}

export const mountedWorldSaves = new WeakMap<WorldBrowserSession['state'], AuthorViewSave>();
export function worldSaveButtonLabel(state: AuthorViewSaveState): string {
  return state.kind === 'checking' ? '核查保存结果' : state.kind === 'failed' ? '重试保存工作文件' : '保存工作文件';
}
