import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import { storyReferenceOptions } from '../story-editor/property-options';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { valueAt } from '../story-editor/structured-value';

export const worldRevealTargets = [
  ['existence', '存在'], ['name', '名称'], ['condition', '条件'], ['utility', '用途'], ['unlock', '解锁'],
] as const;

export function initStartStoryOptions(ctx: UIContext) {
  const stories = storyReferenceOptions(ctx, 'story').map(option => ({ ...option, label: `Story · ${option.label}` }));
  const entries = storyReferenceOptions(ctx, 'activeEntry').map(option => ({ ...option, label: `主动入口 · ${option.label}` }));
  return [...new Map([...stories, ...entries].map(option => [option.value, option])).values()];
}

export function renderInitStartStory(ctx: UIContext, fieldAttributes: string, value: unknown): string {
  const e = ctx.escapeHtml;
  const current = String(value ?? '');
  const options = initStartStoryOptions(ctx);
  return `<select ${fieldAttributes}><option value="">未设置</option>
    ${current && !options.some(option => option.value === current) ? `<option disabled selected value="${e(current)}">${e(current)}（引用不存在）</option>` : ''}
    ${options.map(option => `<option value="${e(option.value)}"${option.disabled ? ' disabled' : ''}${option.value === current ? ' selected' : ''}>${e(option.label)}</option>`).join('')}</select>`;
}

export function renderWorkingRevealList(ctx: UIContext, value: unknown, pending: boolean, purpose: 'world.reveal' | 'spot.reveal' = 'world.reveal', readOnly=false): string {
  const e = ctx.escapeHtml;
  const rows = Array.isArray(value) ? value : [];
  return `<fieldset data-editor-key="ias-reveals"><legend>揭示规则</legend>
    ${pending ? '<p role="status">揭示规则有待修正的输入。</p>' : ''}
    ${value !== undefined && !Array.isArray(value) ? '<p role="status">揭示列表原文无法读取，请核对工作文件。</p>' : ''}
    ${rows.map((row, index) => {
      const target = valueAt(row, ['reveal']);
      const path = `revealTriggers:${index}`;
      return `<fieldset data-world-reveal-row="${index}" data-editor-key="ias-reveal:${index}"><legend>规则 ${index + 1}</legend>
        <label>揭示内容<select data-world-reveal-target${readOnly?' disabled':''}>
          ${!worldRevealTargets.some(([key]) => key === target) ? `<option selected>${e(String(target ?? '请选择'))}</option>` : ''}
          ${worldRevealTargets.map(([key, label]) => `<option value="${key}"${key === target ? ' selected' : ''}>${label}</option>`).join('')}
        </select></label>
        ${renderConditionField(ctx, path, '揭示条件', valueAt(row, ['condition']), { purpose, optional: true, readOnly })}
        ${readOnly?'':`<div><button type="button" class="mini-action" data-world-reveal-action="up"${index ? '' : ' disabled'}>上移</button>
        <button type="button" class="mini-action" data-world-reveal-action="down"${index + 1 < rows.length ? '' : ' disabled'}>下移</button>
        <button type="button" class="mini-action" data-world-reveal-action="remove">删除规则</button></div>`}
      </fieldset>`;
    }).join('')}
    ${readOnly?'':'<button type="button" class="mini-action" data-world-reveal-action="add">添加揭示规则</button>'}
  </fieldset>`;
}

export function validWorkingReveals(rows: readonly unknown[]): boolean {
  return rows.every(row => worldRevealTargets.some(([target]) => valueAt(row, ['reveal']) === target)
    && (valueAt(row, ['condition']) === undefined || isWorldCondition(valueAt(row, ['condition']))
      || Array.isArray(valueAt(row, ['condition', 'conditions'])) && (valueAt(row, ['condition', 'conditions']) as unknown[]).length === 0
      && ['AND', 'OR'].includes(String(valueAt(row, ['condition', 'type'])))));
}
