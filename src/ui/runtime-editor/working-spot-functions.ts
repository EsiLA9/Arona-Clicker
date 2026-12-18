import { isClickYieldAmount } from '../../data-services/contracts/click-yield';
import { valueExpressionWithinLimit } from './dsl-editors';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import { isWorkingReferenceNamespace, storyReferenceOptions } from '../story-editor/property-options';
import { renderWorkingConditionField } from '../story-editor/condition-tree-dialog';
import { valueAt } from '../story-editor/structured-value';

const functionKinds = [
  ['flow', '固定产出'], ['clickYield', '点击采集'], ['linearYield', '线性产出'], ['parkInit', '停放世界线'], ['retireInitRun', '彻底重开本轮'],
  ['gacha', '招募'], ['shop', '商店'], ['operationEntry', '行动入口'], ['mapEntry', '玩法地图'], ['variantTrainingEntry', '角色培养'],
] as const;
type FunctionKind = typeof functionKinds[number][0];
type SpotReference = 'resource' | 'shops' | 'operationEvents' | 'gachaPools';

export function spotFunctionKind(value: unknown): value is FunctionKind { return functionKinds.some(([key]) => value === key); }

export function spotReferenceOptions(ctx: UIContext, table: SpotReference) {
  if (table === 'resource') return storyReferenceOptions(ctx, 'resource');
  const options = new Map<string, { value: string; label: string; disabled?: boolean }>();
  for (const row of ctx.game.registry[table].values()) {
    if (isWorkingReferenceNamespace(ctx, row.id)) continue;
    options.set(row.id, { value: row.id, label: ('name' in row && typeof row.name === 'string' && row.name) || row.id });
  }
  for (const row of ctx.authoringProjectIndex?.candidates(table) ?? []) {
    const { key, name, state } = row.declaration;
    if (key) options.set(key, { value: key, label: name, disabled: state === 'duplicate' || options.has(key) });
  }
  return [...options.values()];
}

export function switchedSpotFunction(row: Record<string, unknown>, kind: FunctionKind): Record<string, unknown> {
  const next = { ...row, kind } as Record<string, unknown>;
  for (const key of ['resource', 'amount', 'amountPerLevel', 'startLevel', 'shopId', 'operationEventId', 'mapId', 'mapEntryLabel', 'productionLane']) delete next[key];
  if (kind === 'flow' || kind === 'clickYield') { next.resource = row.resource ?? ''; next.amount = 1; }
  if (kind === 'linearYield') { next.resource = row.resource ?? ''; next.amountPerLevel = 1; }
  if (kind === 'shop') next.shopId = '';
  if (kind === 'operationEntry') next.operationEventId = '';
  return next;
}

const fieldReferences: Readonly<Record<string, SpotReference>> = { resource: 'resource', shopId: 'shops', operationEventId: 'operationEvents' };

export function spotFunctionIssue(ctx: UIContext, value: unknown): string | undefined {
  if (value === undefined) return;
  if (!Array.isArray(value)) return '功能必须是数组。';
  const ids = new Set<string>();
  for (const [index, row] of value.entries()) {
    const prefix = `functionalities[${index}]`;
    const id = valueAt(row, ['id']), kind = valueAt(row, ['kind']);
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) return `${prefix}.id：功能 ID 必须有效且唯一。`;
    ids.add(id);
    if (!spotFunctionKind(kind)) return `${prefix}.kind：功能类型无效。`;
    const required = kind === 'flow' || kind === 'linearYield' || kind === 'clickYield' ? 'resource'
      : kind === 'shop' ? 'shopId' : kind === 'operationEntry' ? 'operationEventId' : undefined;
    if (required && !spotReferenceOptions(ctx, fieldReferences[required]).some(option => option.value === valueAt(row, [required]) && !option.disabled)) {
      return `${prefix}.${required}：请选择可用引用。`;
    }
    const numeric = (key: string, integer = false) => {
      const number = valueAt(row, [key]);
      return typeof number === 'number' && Number.isFinite(number) && number >= 0 && (!integer || Number.isInteger(number));
    };
    const amount = valueAt(row, ['amount']);
    if (kind === 'clickYield' && !isClickYieldAmount(amount)) return `${prefix}.amount：请输入有上限的正数。`;
    if (kind === 'flow' && !numeric('amount') && (typeof amount !== 'object' || !valueExpressionWithinLimit(amount))) return `${prefix}.amount：请输入有效数量或表达式。`;
    if (kind === 'linearYield' && !numeric('amountPerLevel')) return `${prefix}.amountPerLevel：请输入非负数字。`;
    if (kind === 'linearYield' && valueAt(row, ['startLevel']) !== undefined && !numeric('startLevel', true)) return `${prefix}.startLevel：请输入非负整数。`;
    const condition = valueAt(row, ['condition']);
    if (condition !== undefined && !isWorldCondition(condition)) {
      const conditions = valueAt(condition, ['conditions']);
      if (!Array.isArray(conditions) || conditions.length || !['AND', 'OR'].includes(String(valueAt(condition, ['type'])))) return `${prefix}.condition：条件有待修正。`;
    }
  }
}

export function renderWorkingSpotFunctions(ctx: UIContext, functions: unknown, pools: unknown, pending: boolean,
  historicalReference?: (tables: readonly string[], id: string) => string): string {
  const e = ctx.escapeHtml;
  const rows = Array.isArray(functions) ? functions : [];
  const poolIds = Array.isArray(pools) ? pools : [];
  const poolChoices = historicalReference ? [] : spotReferenceOptions(ctx, 'gachaPools');
  const issue = historicalReference ? undefined : spotFunctionIssue(ctx, functions);
  const options = (values: readonly { value: string; label: string; disabled?: boolean }[], current: unknown) =>
    `<option value="">请选择</option>
      ${current && !values.some(item => item.value === current) ? `<option value="${e(String(current))}" selected disabled>${e(String(current))}（引用不存在）</option>` : ''}
      ${values.map(item => `<option value="${e(item.value)}"${item.value === current ? ' selected' : ''}${item.disabled ? ' disabled' : ''}>${e(item.label)}</option>`).join('')}`;
  const input = (label: string, key: string, value: unknown, number = false) => `<label>${label}<input data-spot-function-field="${key}"
    value="${e(typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''))}"${historicalReference ? ' readonly' : ''}${number ? ' inputmode="decimal"' : ''}></label>`;
  const reference = (label: string, key: string, row: unknown) => {
    const value = valueAt(row, [key]);
    if (!historicalReference) return `<label>${label}<select data-spot-function-field="${key}">${options(spotReferenceOptions(ctx, fieldReferences[key]), value)}</select></label>`;
    const table = fieldReferences[key] === 'resource' ? 'resourceDefinitions' : fieldReferences[key];
    return `<div>${label} ${typeof value === 'string' && value ? historicalReference([table], value) : ''}</div>`;
  };
  const order = (scope: 'function' | 'pool', index: number, size: number) => historicalReference ? '' : `<div class="editor-author-actions">
      <button type="button" class="mini-action" data-spot-${scope}-command="up"${index ? '' : ' disabled'}>上移</button>
      <button type="button" class="mini-action" data-spot-${scope}-command="down"${index + 1 < size ? '' : ' disabled'}>下移</button>
      <button type="button" class="mini-action" data-spot-${scope}-command="remove">移除</button></div>`;
  return `<section data-editor-key="spot-functions">
    ${pending || issue ? `<p role="status" data-spot-function-issue>${e(issue ?? '功能有待修正的原文。')}</p>` : ''}
    <fieldset><legend>设施功能</legend>
      ${rows.map((row, index) => {
        const id = valueAt(row, ['id']), kind = valueAt(row, ['kind']);
        return `<fieldset data-spot-function-row="${index}" data-editor-key="spot-function:${e(String(id))}:${index}"><legend>${e(String(id ?? '新功能'))}</legend>
          <label>类型<select data-spot-function-field="kind"${historicalReference ? ' disabled' : ''}>${options(functionKinds.filter(([value]) => !['mapEntry', 'variantTrainingEntry'].includes(value) || value === kind).map(([value, label]) => ({ value, label })), kind)}</select></label>
          <label>持有要求<select data-spot-function-field="requiresOwned"${historicalReference ? ' disabled' : ''}><option value="">默认</option>
            <option value="true"${valueAt(row, ['requiresOwned']) === true ? ' selected' : ''}>需要持有</option>
            <option value="false"${valueAt(row, ['requiresOwned']) === false ? ' selected' : ''}>无需持有</option></select></label>
          ${kind === 'flow' || kind === 'linearYield' || kind === 'clickYield' ? reference('产出资源', 'resource', row) : ''}
          ${kind === 'flow' ? input('产出量或表达式 JSON', 'amount', valueAt(row, ['amount']), true) : ''}
          ${kind === 'clickYield' ? input('每次采集量', 'amount', valueAt(row, ['amount']), true) : ''}
          ${kind === 'linearYield' ? input('每级产出', 'amountPerLevel', valueAt(row, ['amountPerLevel']), true)
            + input('起算等级', 'startLevel', valueAt(row, ['startLevel']), true) : ''}
          ${kind === 'shop' ? reference('商店', 'shopId', row) : ''}
          ${kind === 'operationEntry' ? reference('行动事件', 'operationEventId', row) : ''}
          ${kind === 'mapEntry' ? historicalReference
            ? `<div>玩法地图：${historicalReference(['maps'], String(valueAt(row, ['mapId']) ?? ''))}</div>`
            : `<p>玩法地图：${e(String(valueAt(row, ['mapId']) ?? ''))}。可在 JSON 文件中编辑。</p>` : ''}
          ${renderWorkingConditionField(ctx, `spotFunction:${index}`, '功能条件', valueAt(row, ['condition']), { optional: true, readOnly: Boolean(historicalReference) })}
          ${order('function', index, rows.length)}</fieldset>`;
      }).join('')}
      ${historicalReference ? '' : '<button type="button" class="mini-action" data-spot-function-command="add">添加功能</button>'}
    </fieldset>
    <fieldset><legend>关联卡池</legend>
      ${poolIds.map((id, index) => `<div data-spot-pool-index="${index}" data-spot-pool-id="${e(String(id))}">${historicalReference ? historicalReference(['gachaPools'], String(id)) : e(poolChoices.find(item => item.value === id)?.label ?? `${id}（引用不存在）`)}${order('pool', index, poolIds.length)}</div>`).join('')}
      ${historicalReference ? '' : `<label>添加卡池<select data-spot-pool-add>${options(poolChoices.filter(item => !poolIds.includes(item.value)), undefined)}</select></label>`}
    </fieldset></section>`;
}
