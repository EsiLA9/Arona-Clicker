import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import { validateEffectList } from '../../data-services/authoring/content-policy-dsl';
import type { UIContext } from '../runtime/context';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { type ValuePath, valueAt } from '../story-editor/structured-value';
import { renderWorkingListButton } from '../workspace/working-list-controls';
import { neoWorldAmountRows } from '../workspace/neo-world-service-rows';
import { neoLine, neoTextControl, neoAction } from '../components/shared/neo-controls';

export type SpotPaymentField = 'purchaseOptions' | 'levelUpgrades';

function array(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }

const members = (path: ValuePath) => path.map((part, index) => typeof part === 'number' ? `[${part}]` : index ? `.${part}` : part).join('');

export function invalidSpotPayment(field: SpotPaymentField, value: unknown, maxLevel?: unknown): string | undefined {
  const condition = (owner: unknown, path: ValuePath) => {
    const value = valueAt(owner, ['condition']);
    if (value === undefined) return;
    const children = valueAt(value, ['conditions']);
    if (!['AND', 'OR'].includes(String(valueAt(value, ['type']))) || !Array.isArray(children)
      || children.length && !isWorldCondition(value)) {
      return `${members(path)}.condition：必须是条件组。`;
    }
  };
  const payment = (options: unknown, path: ValuePath, allowEmpty: boolean): string | undefined => {
    if (!Array.isArray(options) || !allowEmpty && !options.length) return `${members(path)}：至少需要一个支付方案。`;
    const ids = new Set<string>();
    for (const [index, row] of options.entries()) {
      const id = valueAt(row, ['id']);
      const base = [...path, index];
      if (typeof id !== 'string' || !/^[a-z0-9_-]+$/.test(id) || ids.has(id)) return `${members(base)}.id：方案 ID 必须有效且唯一。`;
      ids.add(id);
      const items = valueAt(row, ['costs']);
      if (!Array.isArray(items)) return `${members(base)}.costs：费用必须是数组。`;
      for (const [itemIndex, item] of items.entries()) {
        const type = valueAt(item, ['type']);
        const id = valueAt(item, [type === 'item' ? 'itemId' : 'resourceId']);
        if (type !== 'item' && type !== 'resource' || typeof id !== 'string' || !id) return `${members([...base, 'costs', itemIndex])}：请选择有效资产。`;
        const amount = valueAt(item, ['amount']);
        const op = valueAt(amount, ['type']);
        const constant = valueAt(amount, ['value']);
        if (!['const', 'value', 'add', 'sub', 'mul', 'div', 'min', 'max', 'pow', 'floor', 'ceil', 'round', 'clamp'].includes(String(op))
          || op === 'const' && (typeof constant !== 'number' || !Number.isFinite(constant) || constant < 0)) return `${members([...base, 'costs', itemIndex])}.amount：金额必须为数值表达式。`;
      }
      const issue = condition(row, base);
      if (issue) return issue;
    }
  };
  if (field === 'purchaseOptions') return payment(value, [field], true);
  if (!Array.isArray(value)) return 'levelUpgrades：升级必须是数组。';
  const levels = new Set<number>();
  for (const [index, upgrade] of value.entries()) {
    const path = [field, index];
    const level = valueAt(upgrade, ['level']);
    if (typeof level !== 'number' || !Number.isSafeInteger(level) || level < 1 || levels.has(level)) return `${members(path)}.level：等级必须为唯一的正整数。`;
    if (typeof maxLevel === 'number' && level > maxLevel) return `${members(path)}.level：Lv.${level} 超过等级上限。`;
    levels.add(level);
    const effect = validateEffectList(valueAt(upgrade, ['effects']), `${members(path)}.effects`);
    const issue = payment(valueAt(upgrade, ['paymentOptions']), [...path, 'paymentOptions'], false)
      ?? condition(upgrade, path) ?? (effect && `${effect.path}：${effect.message}`);
    if (issue) return issue;
  }
}

export function renderWorkingSpotPayments(ctx: UIContext, purchaseOptions: unknown, levelUpgrades: unknown, maxLevel: unknown, pending: boolean, readOnly=false, neo=false): string {
  const e = ctx.escapeHtml;
  const attrs = (path: ValuePath) => `data-spot-path="${e(JSON.stringify(path))}"`;
  const actions = (path: ValuePath, index: number, count: number) => readOnly ? '' :
    `<div class="editor-author-actions"><button type="button" class="mini-action" data-spot-command="up" ${attrs(path)}${index ? '' : ' disabled'}>上移</button>
      <button type="button" class="mini-action" data-spot-command="down" ${attrs(path)}${index + 1 < count ? '' : ' disabled'}>下移</button>
      <button type="button" class="mini-action" data-spot-command="remove" ${attrs(path)}>移除</button></div>`;
  const condition = (path: ValuePath, value: unknown) =>
    renderConditionField(ctx, `spotRule:${JSON.stringify([...path, 'condition'])}`, '生效条件', valueAt(value, ['condition']), { purpose:path[0]==='purchaseOptions'?'spot.purchase':'spot.upgrade', optional: true, readOnly });
  const input = (path: ValuePath, text: string, value: unknown, numeric = false) => {
    const inputAttrs = `data-spot-field ${attrs(path)}${numeric ? ' inputmode="numeric"' : ''}${readOnly ? ' disabled' : ''}`;
    const control = neoTextControl(ctx, inputAttrs, String(value ?? ''));
    return neo ? neoLine(ctx, members(path), text, readOnly ? 'locked' : 'edit', control) : `<label>${text}${control}</label>`;
  };
  const group = (title: string, body: string, attributes = '', item = false) => neo
    ? `<${item?'article':'section'} class="${item?'neo-world-payment-option':'neo-document-section'}" ${attributes}><${item?'strong':'h3'}>${e(title)}</${item?'strong':'h3'}><div class="neo-fields">${body}</div></${item?'article':'section'}>`
    : `<fieldset ${attributes}><legend>${e(title)}</legend>${body}</fieldset>`;
  const payments = (path: ValuePath, options: unknown) => {
    const rows = array(options);
    return group('支付方案', rows.map((row, index) => {
        const base = [...path, index];
        const id = valueAt(row, ['id']);
        return group(String(id ?? '待填写方案'), `
          ${input([...base, 'id'], '方案 ID', id)}
          ${input([...base, 'label'], '显示名称', valueAt(row, ['label']))}
          ${condition(base, row)}
          ${neo ? neoWorldAmountRows(ctx,valueAt(row,['costs']),'payment-cost','费用',readOnly?undefined:{
            label:'编辑费用',attrs:'data-working-list="'+e(JSON.stringify([...base,'costs']))+'"'+
              (valueAt(row,['costs'])!==undefined&&!Array.isArray(valueAt(row,['costs']))?' disabled':''),
          }) : renderWorkingListButton(ctx, JSON.stringify([...base, 'costs']), '费用', valueAt(row, ['costs']))}
          ${actions(base, index, rows.length)}`, `data-spot-payment data-editor-key="spot-price:${e(String(id))}:${index}"`, true);
      }).join('') + (readOnly?'':neoAction(ctx,'添加支付方案',`data-spot-command="add-option" ${attrs(path)}`)), `data-editor-key="spot-payment:${e(JSON.stringify(path))}"`);
  };
  const rows = array(levelUpgrades);
  const issue = invalidSpotPayment('purchaseOptions', purchaseOptions ?? []) ?? invalidSpotPayment('levelUpgrades', levelUpgrades ?? [], maxLevel);
  return `<section data-editor-key="spot-payments">
    ${pending || issue ? `<p role="status" data-spot-payment-issue>${e(issue ?? '支付或升级有待修正的原文。')}</p>` : ''}
    ${group('购买费用', payments(['purchaseOptions'], purchaseOptions))}
    ${group('等级升级', rows.map((upgrade, index) => {
        const path = ['levelUpgrades', index];
        const level = valueAt(upgrade, ['level']);
        return group('Lv.'+String(level ?? '待填写'), `
          ${input([...path, 'level'], '等级', level, true)}
          ${condition(path, upgrade)}
          ${payments([...path, 'paymentOptions'], valueAt(upgrade, ['paymentOptions']))}
          ${renderWorkingListButton(ctx, JSON.stringify([...path, 'effects']), '升级效果', valueAt(upgrade, ['effects']), readOnly,neo)}
          ${actions(path, index, rows.length)}`, `data-spot-upgrade data-editor-key="spot-level:${e(String(level))}:${index}"`,true);
      }).join('') + (readOnly?'':neoAction(ctx,'添加升级等级',`data-spot-command="add-upgrade" ${attrs(['levelUpgrades'])}`)))}</section>`;
}
