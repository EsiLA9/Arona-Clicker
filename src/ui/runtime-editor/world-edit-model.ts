import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { workingDefinitionFiles,workingEntityFiles } from '../../data-services/datapack/working-definitions';
import { valueAt,type ValuePath } from '../story-editor/structured-value';
import { AuthorViewSave,type AuthorViewSaveState } from '../workspace/author-view-save';
import { type openWorkingListDialog } from '../workspace/working-list-controls';
import type { WorldBrowseInstance as WorldBrowserSession } from "./world-browser-provider";
export const worldTables = { init: 'inits', area: 'areas', spot: 'spots' } as const;
export const worldDefaults = {
  inits: { field: 'defaultAreas', table: 'areas', parent: 'initId', label: '默认区域' },
  areas: { field: 'defaultSpots', table: 'spots', parent: 'areaId', label: '默认设施' },
} as const;

export function worldWorkingFields(session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort) {
  const { target, packRecordId, recovery } = session.state.provider;
  const copy = packRecordId ? copies?.get(packRecordId) : undefined;
  if (!target || recovery || !copy) return undefined;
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
    const children = defaults ? workingDefinitionFiles(copy, [defaults.table]).flatMap(file => file.rows) : [];
    return { copy, table, path, value, pointer, defaults, children, hasPending };
  } catch { /* Invalid file text can be corrected in the file editor. */ }
  return undefined;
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
