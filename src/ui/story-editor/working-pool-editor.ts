import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { workingDefinitionFiles } from '../../data-services/datapack/working-definitions';
import type { PackWorkingCopies } from '../../data-services/datapack/working-copy';
import type { ModalManager } from '../interaction/modal';
import type { UIContext } from '../runtime/context';
import { openEditorDialog } from '../components/shared/editor-dialog';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { isWorkingReferenceNamespace, storyReferenceOptions } from './property-options';
import { readStructuredInput, valueAt } from './structured-value';

export interface WorkingPoolAddress {
  recordId: string;
  path: string;
  id: string;
}

export interface WorkingPoolView extends WorkingPoolAddress {
  name: string;
  linked: boolean;
  pending: boolean;
  hasCondition: boolean;
  condition?: unknown;
  editable: boolean;
}

export interface PoolMemberChoice {
  value: string;
  label: string;
  disabled?: boolean;
}

export function workingPoolKey(pool: WorkingPoolAddress): string {
  return JSON.stringify([pool.recordId, pool.path, pool.id]);
}

export function locateWorkingPool(copies: Pick<PackWorkingCopies, 'get'>, address: WorkingPoolAddress) {
  const copy = copies.get(address.recordId);
  if (!copy) return;
  try {
    const matches = workingDefinitionFiles(copy, ['passivePools']).flatMap(file => file.rows.filter(row => row.id === address.id)
      .map(row => ({ row, path: file.path })));
    if (matches.length !== 1 || matches[0].path !== address.path) return;
    const { row, path } = matches[0];
    const inputs = copy.fieldInputs?.filter(input => input.table === 'passivePools' && input.id === address.id && input.path === path) ?? [];
    const fields = { ...row.value };
    for (const input of inputs) {
      try { fields[input.field] = JSON.parse(input.raw); } catch { fields[input.field] = input.raw; }
    }
    return { copy, row, path, inputs, fields };
  } catch { return undefined; }
}

/** A pool child reference belongs to the pool's own author source. A bare
 * matching Entry ID is not evidence that another imported version links here. */
export function poolTargetsEntry(index:AuthoringProjectIndex|undefined,poolRecordId:string,entry:{recordId:string;id:string;path:string}):boolean {
  const target=index?.resolveReference(poolRecordId,['passiveStories'],entry.id);
  return target?.kind==='unique'&&target.row.recordId===entry.recordId&&target.row.declaration.record.source.path===entry.path;
}

export function workingPoolLinks(index: AuthoringProjectIndex | undefined, copies: Pick<PackWorkingCopies, 'get'>, entry:{recordId:string;id:string;path:string},
  poolKeys: string[], storageBlocked: boolean): WorkingPoolView[] {
  if (!index) return [];
  const pools = index.candidates('passivePools');
  const visible = pools.flatMap(item => {
    const { key: id, record } = item.declaration;
    if (!id || !poolTargetsEntry(index,item.recordId,entry)) return [];
    const address = { recordId: item.recordId, path: record.source.path, id };
    const key = workingPoolKey(address);
    const declaredChildren = valueAt(record.value, ['children']);
    if (!poolKeys.includes(key) && (!Array.isArray(declaredChildren) || !declaredChildren.some(child => valueAt(child, ['id']) === entry.id))) return [];
    const working = locateWorkingPool(copies, address);
    if (!working) return [];
    const children = working.fields.children;
    const linked = Array.isArray(children) && children.some(child => valueAt(child, ['id']) === entry.id);
    if (!linked && !poolKeys.includes(key)) return [];
    if (linked && !poolKeys.includes(key)) poolKeys.push(key);
    return [{ ...address, name: typeof working.fields.name === 'string' && working.fields.name || id, linked,
      pending: Boolean(working.inputs.length), hasCondition: working.fields.condition !== undefined, condition: working.fields.condition, editable: !storageBlocked }];
  });
  return visible;
}

export function workingPoolOptions(ctx: UIContext, recordId: string) {
  const index = ctx.authoringProjectIndex;
  const groups = new Map<string, Array<{ recordId?: string; label: string; pool?: readonly unknown[] }>>();
  const add = (id: string, row: NonNullable<ReturnType<typeof groups.get>>[number]) => groups.set(id, [...(groups.get(id) ?? []), row]);
  for (const entry of ctx.game.registry.passiveStories.values()) {
    if (entry.activation.kind === 'random' && !isWorkingReferenceNamespace(ctx, entry.id)) add(entry.id, { label: entry.openingTitle || entry.id });
  }
  for (const pool of ctx.game.registry.passivePools.values()) if (!isWorkingReferenceNamespace(ctx, pool.id)) add(pool.id, { label: pool.name || pool.id, pool: pool.children });
  for (const table of ['passiveStories', 'passivePools']) for (const row of index?.candidates(table) ?? []) {
    const { key, name, record } = row.declaration;
    if (!key) continue;
    const children = valueAt(record.value, ['children']);
    if (table === 'passiveStories' && valueAt(record.value, ['activation', 'kind']) !== 'random') continue;
    add(key, { recordId: row.recordId, label: `${name} · ${row.label} · ${record.source.path}`,
      ...(table === 'passivePools' && Array.isArray(children) ? { pool: children } : {}) });
  }
  const choices: PoolMemberChoice[] = [];
  const pools = new Map<string, readonly unknown[]>();
  for (const [value, rows] of groups) {
    const resolved=index?.resolveReference(recordId,['passiveStories','passivePools'],value);
    // With an author index available, do not offer an unrelated imported
    // version merely because it is the only global candidate for an ID.
    const candidates=resolved?.kind==='unique'?rows.filter(row=>row.recordId===resolved.row.recordId)
      : resolved?.kind==='ambiguous'?rows: index?rows.filter(row=>row.recordId===undefined):rows;
    if(!candidates.length)continue;
    const first = candidates[0];
    const disabled=candidates.length!==1||resolved?.kind==='ambiguous';
    if (first.pool && !disabled) pools.set(value, first.pool);
    choices.push({ value, label: first.label, disabled });
  }
  return { choices, pools };
}

export function renderWorkingPoolLinks(ctx: UIContext, pools: readonly WorkingPoolView[]): string {
  const e = ctx.escapeHtml;
  return pools.map(pool => {
    const key = e(workingPoolKey(pool));
    return `<details class="story-editor-entry-pool" data-editor-key="pool:${key}" data-working-pool="${key}">
      <summary>${e(pool.name)}${pool.linked ? '' : ' · 本次已解除关联'}</summary>
      <p class="editor-author-hint">${e(pool.recordId)} · ${e(pool.path)} · ${e(pool.id)}</p>
      ${pool.pending ? '<p class="editor-author-error" role="status">池有待修正的输入。</p>' : ''}
      <div class="editor-author-actions"><button type="button" class="mini-action" data-working-pool-action="editor"${pool.editable ? '' : ' disabled'}>编辑抽取池</button>
      </div>${renderConditionField(ctx,'condition','抽取池条件',pool.condition,{purpose:'entry.pool',optional:true,readOnly:!pool.editable,editAttribute:'data-working-pool-action',clearAttribute:'data-working-pool-clear',clearAttrs:{'data-working-pool-action':'clear-condition'}})}
    </details>`;
  }).join('');
}

export function poolCycle(poolId: string, children: readonly unknown[], pools: ReadonlyMap<string, readonly unknown[]>): boolean {
  const active = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): boolean => {
    if (active.has(id)) return true;
    if (visited.has(id)) return false;
    const rows = id === poolId ? children : pools.get(id);
    if (!rows) return false;
    active.add(id);
    const cycle = rows.some(child => typeof valueAt(child, ['id']) === 'string' && visit(String(valueAt(child, ['id']))));
    active.delete(id);
    visited.add(id);
    return cycle;
  };
  return visit(poolId);
}

interface PoolDialogOptions {
  label: string;
  value: Record<string, unknown>;
  choices: readonly PoolMemberChoice[];
  validate: (children: readonly unknown[]) => string | undefined;
  commit: (next: Record<string, unknown>, preserveRaw: boolean) => string | undefined;
  onClose?: () => void;
}

export function openWorkingPoolDialog(modal: ModalManager, ctx: UIContext, trigger: HTMLElement, options: PoolDialogOptions): HTMLElement {
  const e = ctx.escapeHtml;
  const value = structuredClone(options.value);
  const rows: unknown[] = Array.isArray(value.children) ? value.children : [];
  const owners = storyReferenceOptions(ctx, 'variant');
  const choice = (name: string, current: unknown, choices: readonly PoolMemberChoice[], placeholder: string) => {
    const found = choices.some(choice => choice.value === current);
    return `<select data-pool-field="${name}"><option value="">${placeholder}</option>
      ${!found && current ? `<option value="${e(String(current))}" selected>${e(String(current))}（原值）</option>` : ''}
      ${choices.map(choice => `<option value="${e(choice.value)}"${choice.value === current ? ' selected' : ''}${choice.disabled ? ' disabled' : ''}>${e(choice.label)}</option>`).join('')}</select>`;
  };
  const input = (field: string, label: string, value: unknown, numeric = false) =>
    `<label class="editor-author-property">${label}<input data-pool-field="${field}" value="${e(String(value ?? ''))}"${numeric ? ' inputmode="decimal"' : ''}></label>`;
  const renderRows = () => rows.map((row, index) => `<fieldset data-pool-child="${index}"><legend>成员 ${index + 1}</legend>
    <label class="editor-author-property">目标${choice('id', valueAt(row, ['id']), options.choices, '选择随机 Entry 或子池')}</label>
    ${input('weight', '权重', valueAt(row, ['weight']), true)}
    ${input('cooldownFrames', '冷却帧数', valueAt(row, ['cooldownFrames']), true)}
    <div class="editor-author-actions"><button type="button" class="mini-action" data-pool-edit="up"${index ? '' : ' disabled'}>上移</button>
    <button type="button" class="mini-action" data-pool-edit="down"${index < rows.length - 1 ? '' : ' disabled'}>下移</button>
    <button type="button" class="mini-action mini-action--danger" data-pool-edit="remove">移除</button></div>
    </fieldset>`).join('');
  const compile = (retain: boolean) => {
    const choices = new Set(options.choices.filter(choice => !choice.disabled).map(choice => choice.value));
    const memberIds = new Set<string>();
    const number = (record: Record<string, unknown>, key: string, path: string) => {
      const original = record[key];
      if (original === undefined || original === '') { delete record[key]; return; }
      const parsed = readStructuredInput('number', String(original));
      if (parsed.ok && typeof parsed.value === 'number' && parsed.value >= 0) record[key] = parsed.value;
      else if (!retain) throw new Error(`${path}：必须是非负有限数字。`);
    };
    const children = rows.map((row, index) => {
      const path = `children[${index}]`;
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`${path}：必须是对象。`);
      const member = { ...row } as Record<string, unknown>;
      const id = member.id;
      if (!retain && (typeof id !== 'string' || !choices.has(id) || memberIds.has(id))) {
        throw new Error(`${path}.id：成员必须有效且唯一。`);
      }
      if (typeof id === 'string') memberIds.add(id);
      for (const key of ['weight', 'cooldownFrames']) number(member, key, `${path}.${key}`);
      return member;
    });
    const issue = options.validate(children);
    if (issue && !retain) throw new Error(issue);
    const next = { ...value, children } as Record<string, unknown>;
    for (const key of ['name', 'owner', 'tags']) if (next[key] === '') delete next[key];
    if (typeof next.tags === 'string') {
      try {
        const tags = JSON.parse(next.tags);
        if (!Array.isArray(tags) || !tags.every(tag => Array.isArray(tag) && tag.length && tag.every(part => typeof part === 'string' && part))) throw new Error();
        next.tags = tags;
      } catch { if (!retain) throw new Error('tags：请输入有效的标签路径数组。'); }
    }
    if (!retain && next.owner !== undefined && !owners.some(owner => owner.value === next.owner && !owner.disabled)) throw new Error('owner：请选择可用的角色。');
    number(next, 'cooldownFrames', 'cooldownFrames');
    return next;
  };
  const panel = openEditorDialog(modal, {
    title: options.label,
    body: `${input('name', '名称', value.name)}
      <label class="editor-author-property">归属角色${choice('owner', value.owner, owners, '默认归属')}</label>
      ${input('cooldownFrames', '抽取池冷却帧数', value.cooldownFrames, true)}
      ${input('tags', '标签 JSON', typeof value.tags === 'string' ? value.tags : value.tags === undefined ? '' : JSON.stringify(value.tags))}
      <div data-pool-members>${renderRows()}</div><button type="button" class="mini-action" data-pool-edit="add">添加成员</button>
      <p class="editor-author-error" role="alert" data-pool-error hidden></p>`,
    footer: '<button type="button" class="modal-close">取消</button><button type="button" class="mini-action" data-modal-action="retain-working-pool" hidden>保存待修正原文</button>'
      + '<button type="button" class="primary-button" data-modal-action="commit-working-pool">保存</button>',
    onClose: options.onClose,
    onAction: action => {
      if (action !== 'commit-working-pool' && action !== 'retain-working-pool') return;
      try {
        const retain = action === 'retain-working-pool';
        const error = options.commit(compile(retain), retain);
        if (error) throw new Error(error);
        modal.close();
      } catch (error) {
        const message = panel.querySelector<HTMLElement>('[data-pool-error]')!;
        message.textContent = error instanceof Error ? error.message : String(error);
        message.hidden = false;
        panel.querySelector<HTMLButtonElement>('[data-modal-action="retain-working-pool"]')!.hidden = false;
      }
    },
  }, trigger);
  panel.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-pool-edit]') : null;
    if (!button || button.disabled) return;
    const index = Number(button.closest<HTMLElement>('[data-pool-child]')?.dataset.poolChild);
    if (button.dataset.poolEdit === 'add') rows.push({ id: '' });
    else if (button.dataset.poolEdit === 'remove') rows.splice(index, 1);
    else {
      const next = index + (button.dataset.poolEdit === 'up' ? -1 : 1);
      [rows[index], rows[next]] = [rows[next], rows[index]];
    }
    panel.querySelector('[data-pool-members]')!.innerHTML = renderRows();
  });
  const update = (event: Event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement) || !field.dataset.poolField) return;
    if (field instanceof HTMLSelectElement && (event.type !== 'change' || field.selectedOptions[0]?.disabled)) return;
    const index = field.closest<HTMLElement>('[data-pool-child]')?.dataset.poolChild;
    if (index === undefined) value[field.dataset.poolField] = field.value;
    else {
      const selected = rows[Number(index)];
      if (selected && typeof selected === 'object') Object.assign(selected, { [field.dataset.poolField]: field.value });
      else rows[Number(index)] = { [field.dataset.poolField]: field.value };
    }
  };
  panel.addEventListener('input', update);
  panel.addEventListener('change', update);
  return panel;
}

import type { WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { WorkingFieldInput } from '../../data-services/datapack/working-copy';

/** Compute all changed pool fields from one captured editor result, including retained inputs. */
export function planWorkingPoolFields(address:WorkingPoolAddress,pointer:string|undefined,openedFields:Record<string,unknown>,pending:readonly WorkingFieldInput[],next:Record<string,unknown>,editChildren:boolean,retain=false):WorkingDefinitionChange[] {
  const {path,id}=address;
      const fields = editChildren ? ['children', 'name', 'owner', 'tags', 'cooldownFrames'] : ['condition'];
      const edits = fields.filter(field => JSON.stringify(next[field]) !== JSON.stringify(openedFields[field])
        || pending.some(input => input.field === field)).map((field): WorkingDefinitionChange => ({
          kind: 'field', field, table: 'passivePools', path, id, pointer: pointer,
          raw: JSON.stringify(next[field] ?? null), unset: next[field] === undefined, unresolved: retain,
        }));
  return edits;
}
