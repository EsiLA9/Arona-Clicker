import { AuthorJsonRewriteError, parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import { validateEffectList, validateResourceAmountList } from '../../data-services/authoring/content-policy-dsl';
import type { EffectOp } from '../../engine/types/expression';
import type { ModalManager } from '../interaction/modal';
import type { UIContext } from '../runtime/context';
import { EFFECT_OP_LABELS, valueExpressionWithinLimit } from '../runtime-editor/dsl-editors';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { storyReferenceOptions, type StoryReferenceKind } from '../story-editor/property-options';

type ListKind = 'effect' | 'resource-amount' | 'payment-cost';
type Row = { fields: Record<string, unknown>; rawValue?: string };
type WorkingListOptions = {
  kind: ListKind;
  label: string;
  path: string;
  original: unknown;
  commit: (value: unknown[], unresolved: boolean) => string | undefined;
  onClose?: () => void;
  allowIncomplete?: boolean;
};

const effectReferences: Partial<Record<EffectOp, StoryReferenceKind>> = {
  setResource: 'resource', addResource: 'resource', setSpotLevel: 'spot', addSpotLevel: 'spot', setManager: 'spot',
  setSpotMaxLevel: 'spot', removeSpotMaxLevel: 'spot', addEnhancement: 'enhancement', addItem: 'item', unlockInit: 'init',
  grantCharacter: 'variant', addAffectionExp: 'variant', travelToArea: 'area', triggerStory: 'entry',
};

const effectReference = (op: unknown) => typeof op === 'string' && Object.prototype.hasOwnProperty.call(effectReferences, op) ? effectReferences[op as EffectOp] : undefined;

const numericEffectOps = new Set(['setResource', 'addResource', 'setSpotLevel', 'addSpotLevel', 'setSpotMaxLevel', 'addItem', 'addAffectionExp', 'addExtra']);

const effectOptions = [...EFFECT_OP_LABELS,
  { value: 'setEntityPresentation', label: '切换实体表现' },
  { value: 'clearEntityPresentation', label: '清理实体表现' },
];

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decimal(text: string): number | string {
  const value = Number(text);
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text.trim()) && Number.isFinite(value) ? value : text;
}

export function renderWorkingListButton(ctx: UIContext, field: string, label: string, value: unknown, disabled = false): string {
  const e = ctx.escapeHtml;
  return `<button type="button" class="mini-action" data-working-list="${e(field)}"${disabled || value !== undefined && !Array.isArray(value) ? ' disabled' : ''}>${e(label)} · ${Array.isArray(value) ? value.length + ' 项' : value === undefined ? '未设置' : '需修正原文'}</button>`;
}

export function openWorkingListDialog(modal: ModalManager, ctx: UIContext, trigger: HTMLElement, options: WorkingListOptions): HTMLElement {
  const effect = options.kind === 'effect';
  const spot = options.kind === 'payment-cost';
  const valueField = effect ? 'value' : 'amount';
  const raw = Array.isArray(options.original) ? options.original : [];
  const rows: (Row | null)[] = raw.map(item => object(item) ? { fields: { ...item } } : null);
  const e = ctx.escapeHtml;
  const choicesByKind = new Map<StoryReferenceKind, ReturnType<typeof storyReferenceOptions>>();
  const getOptions = (kind: StoryReferenceKind) => {
    const options = choicesByKind.get(kind) ?? storyReferenceOptions(ctx, kind);
    choicesByKind.set(kind, options);
    return options;
  };
  const resources = new Set(getOptions('resource').filter(option => !option.disabled).map(option => option.value));
  const items = new Set(getOptions('item').filter(option => !option.disabled).map(option => option.value));
  const choice = (field: string, label: string, value: unknown, items: readonly { value: string; label: string; disabled?: boolean }[]) => {
    const current = typeof value === 'string' ? value : '';
    return `<label class="story-editor-property">${e(label)}<select data-working-list-field="${field}">
      <option value=""${field === 'op' || field === 'type' ? ' disabled' : ''}>请选择</option>${current && !items.some(item => item.value === current) ? `<option value="${e(current)}" selected>${e(current)}（原值）</option>` : ''}
      ${items.map(item => `<option value="${e(item.value)}"${current === item.value ? ' selected' : ''}${item.disabled ? ' disabled' : ''}>${e(item.label)}</option>`).join('')}</select></label>`;
  };
  const text = (field: string, label: string, value: unknown) =>
    `<label class="story-editor-property">${e(label)}<input data-working-list-field="${field}" value="${e(String(value ?? ''))}"></label>`;
  const reference = (field: string, label: string, value: unknown, kind: StoryReferenceKind) => choice(field, label, value, getOptions(kind));
  const renderFields = (row: Row) => {
    const { fields } = row;
    const value = fields[valueField];
    const rawValue = row.rawValue ?? (typeof value === 'string' && (!effect || numericEffectOps.has(String(fields.op))) ? value : JSON.stringify(value ?? 0));
    if (!effect) {
      const item = spot && fields.type === 'item';
      return (spot ? choice('type', '资产类型', fields.type, [{ value: 'resource', label: '资源' }, { value: 'item', label: '物品' }]) : '')
        + reference(item ? 'itemId' : 'resourceId', item ? '物品' : '资源', item ? fields.itemId : fields.resourceId, item ? 'item' : 'resource')
        + text(valueField, spot ? '金额或数值表达式 JSON' : '金额', rawValue);
    }
    const ref = effectReference(fields.op);
    return choice('op', '效果操作', fields.op, effectOptions)
      + (ref ? reference('target', '目标', fields.target, ref) : text('target', '目标', fields.target))
      + text('value', '效果值（JSON）', rawValue)
      + (fields.op === 'triggerStory' ? reference('owner', '接收角色', fields.owner, 'variant') : '')
      + (fields.op === 'travelToArea' ? choice('notice', '展示移动通知', fields.notice === undefined ? '' : String(fields.notice),
        [{ value: 'true', label: '展示' }, { value: 'false', label: '隐藏' }]) : '');
  };
  const renderRows = () => rows.map((row, index) => `<fieldset data-working-list-row="${index}"><legend>第 ${index + 1} 项</legend>
    ${row ? renderFields(row) : '<p class="story-editor-error">条目必须是对象。</p>'}
    <div class="story-editor-actions"><button type="button" class="mini-action" data-working-list-action="up"${index === 0 ? ' disabled' : ''}>上移</button>
    <button type="button" class="mini-action" data-working-list-action="down"${index === rows.length - 1 ? ' disabled' : ''}>下移</button>
    <button type="button" class="mini-action mini-action--danger" data-working-list-action="remove">移除</button></div></fieldset>`).join('');
  const compile = (incomplete: boolean) => {
    const value = rows.map((row, index) => {
      const path = `${options.path}[${index}]`;
      if (!row) throw new Error(`${path}：条目必须是对象。`);
      const fields = { ...row.fields };
      if (effect) {
        if (row.rawValue !== undefined) {
          try { fields.value = parseAuthorJsonForRewrite(row.rawValue, path + '.value'); }
          catch (error) {
            if (!incomplete && error instanceof AuthorJsonRewriteError && error.code !== 'syntax') throw error;
            if (!incomplete) throw new Error(`${path}.value：请输入有效的 JSON。`);
            fields.value = row.rawValue;
          }
        }
        const kind = effectReference(fields.op);
        const op = String(fields.op);
        if (!incomplete && kind && !getOptions(kind).some(option => option.value === fields.target && !option.disabled)) {
          throw new Error(`${path}.target：请选择可用的引用。`);
        }
        if (!incomplete && numericEffectOps.has(op) && (row.rawValue !== undefined || options.allowIncomplete) && typeof fields.value !== 'number'
          && !valueExpressionWithinLimit(fields.value)) throw new Error(`${path}.value：必须是有限数值或数值表达式。`);
        if (typeof fields.value === 'number' && !Number.isFinite(fields.value)) {
          if (!incomplete) throw new Error(`${path}.value：数值必须有限。`);
          fields.value = row.rawValue;
        }
      } else {
        if (row.rawValue !== undefined) {
          const amount = decimal(row.rawValue);
          if (!spot) fields.amount = amount;
          else if (typeof amount === 'number' && amount >= 0) fields.amount = { type: 'const', value: amount };
          else try { fields.amount = parseAuthorJsonForRewrite(row.rawValue, path + '.amount'); }
          catch (error) {
            if (!incomplete && error instanceof AuthorJsonRewriteError && error.code !== 'syntax') throw error;
            if (!incomplete) throw new Error(`${path}.amount：请输入非负金额或数值表达式 JSON。`);
            fields.amount = row.rawValue;
          }
        }
        if (spot && !incomplete) {
          if (fields.type !== 'resource' && fields.type !== 'item') throw new Error(`${path}.type：请选择资产类型。`);
          const key = fields.type === 'item' ? 'itemId' : 'resourceId';
          const candidates = fields.type === 'item' ? items : resources;
          if (typeof fields[key] !== 'string' || !candidates.has(fields[key])) throw new Error(`${path}.${key}：请选择可用的引用。`);
          if ((row.rawValue !== undefined || typeof fields.amount === 'string') && (!valueExpressionWithinLimit(fields.amount)
            || fields.amount.type === 'const' && fields.amount.value < 0)) {
            throw new Error(`${path}.amount：数值表达式无效，常量金额必须非负。`);
          }
        }
      }
      return fields;
    });
    const problem = effect ? validateEffectList(value, options.path)
      : spot ? undefined : validateResourceAmountList(value, options.path, { resourceIds: resources });
    if (effect && problem && !incomplete) throw new Error(`${problem.path}：${problem.message}`);
    return { value, unresolved: incomplete || Boolean(problem) };
  };
  const panel = openStoryEditorDialog(modal, {
    title: options.label,
    body: `<div class="story-editor-dialog__fields" data-working-list-rows>${renderRows()}</div>
      <button type="button" class="mini-action" data-working-list-action="add">添加</button>
      <p data-working-list-error class="story-editor-error" role="alert" hidden></p>`,
    footer: '<button type="button" class="modal-close">取消</button>'
      + (options.allowIncomplete ? '<button type="button" class="mini-action" data-modal-action="retain-working-list" hidden>保存待修正原文</button>' : '')
      + '<button type="button" class="primary-button" data-modal-action="commit-working-list">保存</button>',
    onClose: options.onClose,
    onAction: action => {
      if (action !== 'commit-working-list' && action !== 'retain-working-list') return;
      try {
        const { value, unresolved } = compile(action === 'retain-working-list');
        const error = options.commit(value, unresolved);
        if (error) throw new Error(error);
        modal.close();
      } catch (error) {
        const message = panel.querySelector<HTMLElement>('[data-working-list-error]')!;
        message.textContent = error instanceof Error ? error.message : String(error);
        message.hidden = false;
        const retain = panel.querySelector<HTMLButtonElement>('[data-modal-action="retain-working-list"]');
        if (retain) retain.hidden = false;
      }
    },
  }, trigger);
  const refresh = () => { panel.querySelector('[data-working-list-rows]')!.innerHTML = renderRows(); };
  panel.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-working-list-action]') : null;
    if (!button || button.disabled) return;
    const index = Number(button.closest<HTMLElement>('[data-working-list-row]')?.dataset.workingListRow);
    const action = button.dataset.workingListAction;
    if (action === 'add') rows.push({ fields: effect ? { op: 'addResource', target: '', value: 0 }
      : spot ? { type: 'resource', resourceId: '', amount: { type: 'const', value: 0 } } : { resourceId: '', amount: 0 } });
    else if (action === 'remove') rows.splice(index, 1);
    else {
      const next = index + (action === 'up' ? -1 : 1);
      [rows[index], rows[next]] = [rows[next], rows[index]];
    }
    refresh();
  });
  const update = (event: Event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
    const row = rows[Number(input.closest<HTMLElement>('[data-working-list-row]')?.dataset.workingListRow)];
    const field = input.dataset.workingListField;
    if (!row || !field) return;
    if (field === valueField) { row.rawValue = input.value; return; }
    if (input instanceof HTMLSelectElement && event.type !== 'change') return;
    const previous = row.fields[field];
    if (field === 'op' && input.value && input.value !== previous) {
      const reference = effectReference(input.value);
      const target = reference && effectReference(previous) === reference ? row.fields.target : '';
      const keepValue = numericEffectOps.has(String(previous)) && numericEffectOps.has(input.value);
      row.fields = { op: input.value, target, value: keepValue ? row.fields.value : 0 };
      if (!keepValue) row.rawValue = undefined;
      refresh();
    } else if (field === 'type' && input.value && input.value !== previous) {
      row.fields = { type: input.value, amount: row.fields.amount };
      refresh();
    } else if (field === 'owner' || field === 'notice') {
      if (!input.value) delete row.fields[field];
      else row.fields[field] = field === 'notice' ? input.value === 'true' : input.value;
    } else if (field !== 'op' && field !== 'type') row.fields[field] = input.value;
  };
  panel.addEventListener('input', update);
  panel.addEventListener('change', update);
  return panel;
}
