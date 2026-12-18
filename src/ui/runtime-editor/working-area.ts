import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import { renderWorkingConditionField } from '../story-editor/condition-tree-dialog';
import { isWorkingReferenceNamespace, storyReferenceOptions, type StoryReferenceKind } from '../story-editor/property-options';
import { valueAt } from '../story-editor/structured-value';

export const areaRevealTargets = [['existence', '存在'], ['name', '名称'], ['condition', '条件'], ['utility', '用途']] as const;

export function renderAreaReference(ctx: UIContext, attributes: string, value: unknown, kind: StoryReferenceKind, optional = false): string {
  const e = ctx.escapeHtml;
  const options = storyReferenceOptions(ctx, kind);
  return `<select ${attributes}>${optional || !value ? '<option value="">未设置</option>' : ''}
    ${value && !options.some(option => option.value === value) ? `<option disabled selected>${e(String(value))}（引用不存在）</option>` : ''}
    ${options.map(option => `<option value="${e(option.value)}"${option.disabled ? ' disabled' : ''}${option.value === value ? ' selected' : ''}>${e(option.label)}</option>`).join('')}</select>`;
}

export function worldAreaChoices(ctx: UIContext, initId: unknown) {
  const candidates = new Map<string, { value: string; label: string; disabled?: boolean }>();
  for (const area of ctx.game.registry.areas.values()) if (area.initId === initId && !isWorkingReferenceNamespace(ctx, area.id)) {
    candidates.set(area.id, { value: area.id, label: area.name || area.id });
  }
  for (const item of ctx.authoringProjectIndex?.candidates('areas') ?? []) {
    const { key, record, name } = item.declaration;
    if (!key || valueAt(record.value, ['initId']) !== initId) continue;
    const existing = candidates.get(key);
    candidates.set(key, { value: key, label: name, disabled: Boolean(existing || item.declaration.state === 'duplicate') });
  }
  return [...candidates.values()];
}

export function areaNeighbors(value: unknown): string[] | undefined {
  if (value === undefined) return [];
  return Array.isArray(value) && value.every(item => typeof item === 'string') ? value : undefined;
}

export function renderAreaTopology(ctx: UIContext, area: Record<string, unknown>,
  historicalReference?: (tables: readonly string[], id: string) => string): string {
  const e = ctx.escapeHtml;
  const neighbors = areaNeighbors(area.adjacentAreaIds);
  if (!neighbors) return '<p role="status">相邻 Area 原文无法读取，请在文件中修正。</p>';
  if (historicalReference) return `<fieldset data-editor-key="ias-area-topology"><legend>相邻区域</legend>
    ${neighbors.map(id => `<div>${historicalReference(['areas'], id)}</div>`).join('')}</fieldset>`;
  const options = worldAreaChoices(ctx, area.initId).filter(option => option.value !== area.id);
  const allowed = options.filter(option => !option.disabled && !neighbors.includes(option.value));
  return `<fieldset data-editor-key="ias-area-topology"><legend>相邻区域</legend>
    ${neighbors.map(id => `<div data-area-edge-id="${e(id)}" data-editor-key="ias-area-edge:${e(id)}"><span>${e(options.find(option => option.value === id)?.label ?? id)}</span>
      <button type="button" class="mini-action" data-area-edge-action="remove">移除出边</button>
      <button type="button" class="mini-action" data-area-edge-action="add-both">补成双向连接</button>
      <button type="button" class="mini-action" data-area-edge-action="remove-both">移除双向连接</button></div>`).join('')}
    <label>新相邻区域<select data-area-edge-target><option value="">请选择</option>${allowed.map(option => `<option value="${e(option.value)}">${e(option.label)} · ${e(option.value)}</option>`).join('')}</select></label>
    <button type="button" class="mini-action" data-area-edge-action="add">添加单向连接</button>
    <button type="button" class="mini-action" data-area-edge-action="add-both">添加双向连接</button>
    <p role="status" data-area-edge-status></p></fieldset>`;
}

export function renderAreaInformation(ctx: UIContext, reveal: unknown, onVisit: unknown, pending: boolean): string {
  const visit = Array.isArray(onVisit) ? onVisit : ['existence', 'name'];
  return `<fieldset data-editor-key="ias-area-information"><legend>区域信息与访问揭示</legend>
    ${pending ? '<p role="status">揭示规则有待修正的输入。</p>' : ''}
    ${areaRevealTargets.map(([key, label]) => {
      const rule = valueAt(reveal, [key]);
      const mode = valueAt(rule, ['mode']);
      return `<div data-editor-key="ias-area-reveal:${key}" data-area-reveal-key="${key}">
        <label>${label}<select data-area-reveal-mode>
          <option value="">默认</option><option value="explicit"${mode === 'explicit' ? ' selected' : ''}>明确授予</option>
          <option value="condition"${mode === 'condition' ? ' selected' : ''}>条件</option></select></label>
        ${mode === 'condition' ? renderWorkingConditionField(ctx, `areaReveal:${key}`, '揭示条件', valueAt(rule, ['condition']), {}) : ''}
        <label><input type="checkbox" data-area-visit-key="${key}"${visit.includes(key) ? ' checked' : ''}>访问时揭示${label}</label>
      </div>`;
    }).join('')}
    <button type="button" class="mini-action" data-area-visit-reset>恢复默认访问揭示</button></fieldset>`;
}

export function validAreaInformation(value: Record<string, unknown>): boolean {
  return Object.entries(value).every(([key, row]) => areaRevealTargets.some(([candidate]) => candidate === key)
    && (valueAt(row, ['mode']) === 'explicit' && valueAt(row, ['condition']) === undefined
      || valueAt(row, ['mode']) === 'condition' && isWorldCondition(valueAt(row, ['condition']))));
}
