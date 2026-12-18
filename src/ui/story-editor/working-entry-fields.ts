import type { WorkingFieldInput } from '../../data-services/datapack/working-copy';
import type { UIContext } from '../runtime/context';
import { storyReferenceOptions, type StoryReferenceKind } from './property-options';
import { valueAt } from './structured-value';

export interface WorkingEntryFields {
  readonly entry?: Record<string, unknown>;
  readonly entryInputs?: readonly WorkingFieldInput[];
}

export function workingEntryInput(entry: Record<string, unknown>, pending: readonly WorkingFieldInput[] | undefined, field: string): unknown {
  const raw = pending?.find(input => input.field === field)?.raw;
  if (raw !== undefined) {
    try { return JSON.parse(raw); } catch { return raw; }
  }
  return entry[field];
}

export function renderWorkingEntrySelect(ctx: UIContext, field: string, label: string, value: unknown, disabled: string,
  options: readonly { value: string; label: string; disabled?: boolean }[], ref?: StoryReferenceKind): string {
  const e = ctx.escapeHtml;
  const current = value === undefined ? '' : String(value);
  // The Story reference row contains two independent buttons; a label would activate one from the other.
  const tag = field === 'storyId' && ref === 'story' ? 'div' : 'label';
  return `<${tag} class="editor-author-property">${e(label)}<select data-editor-key="work-entry:${field}" data-working-entry-field="${field}"${ref ? ` data-story-reference="${ref}" data-reference-label="${e(label)}"` : ''}${disabled}>
    ${options.some(option => option.value === current) ? '' : `<option value="${e(current)}" selected${current ? ' data-reference-missing' : ''}>${e(current ? `${current}（原值）` : '请选择')}</option>`}
    ${options.map(option => `<option value="${e(option.value)}"${option.value === current ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}
  </select></${tag}>`;
}

export function renderWorkingEntryActivation(ctx: UIContext, row: Record<string, unknown>, pending: readonly WorkingFieldInput[] | undefined, disabled: string): string {
  const select = (field: string, label: string, value: unknown, rows: readonly [string, string][]) =>
    renderWorkingEntrySelect(ctx, field, label, value, disabled, rows.map(([value, label]) => ({ value, label })));
  const reference = (field: string, label: string, value: unknown, kind: StoryReferenceKind) =>
    renderWorkingEntrySelect(ctx, field, label, value, disabled, storyReferenceOptions(ctx, kind), kind);
  const text = (field: string, label: string, value: unknown) =>
    `<label class="editor-author-property">${ctx.escapeHtml(label)}<input data-editor-key="work-entry:${field}" data-working-entry-field="${field}" inputmode="decimal" value="${ctx.escapeHtml(String(value ?? ''))}"${disabled}></label>`;
  const activation = workingEntryInput(row, pending, 'activation');
  const kind = valueAt(activation, ['kind']);
  let fields = select('activation.kind', '激活方式', kind, [['active', '主动接取'], ['random', '随机抽取'], ['affection', '好感／角色阶段']]);
  if (kind === 'active') {
    const fallbackKind = valueAt(activation, ['fallback', 'kind']);
    fields += select('activation.fallback.kind', '地区兜底', fallbackKind ?? '', [['', '不兜底投放'], ['current-area', '当前地区'], ['fixed-area', '指定接取地区']]);
    if (fallbackKind === 'fixed-area') fields += reference('activation.fallback.areaId', '兜底接取地区', valueAt(activation, ['fallback', 'areaId']), 'area');
  }
  if (kind === 'random') {
    fields += text('activation.weight', '基础权重', valueAt(activation, ['weight']));
    fields += select('activation.repeatable', '正式重复触发', valueAt(activation, ['repeatable']), [['false', '单次触发'], ['true', '可重复触发']]);
  }
  if (kind === 'affection') {
    const when = valueAt(activation, ['when', 'kind']);
    fields += reference('owner', '归属角色', row.owner, 'variant');
    fields += select('activation.when.kind', '角色阶段条件', when, [['level', '好感等级'], ['after-story', '前置剧情']]);
    fields += when === 'after-story' ? reference('activation.when.storyId', '前置剧情', valueAt(activation, ['when', 'storyId']), 'story')
      : text('activation.when.level', '好感等级', valueAt(activation, ['when', 'level']));
  }
  if (kind === 'affection' || kind === 'random') fields += text('activation.cooldownFrames', '冷却帧数', valueAt(activation, ['cooldownFrames']));
  return fields + (pending?.some(input => input.field === 'activation') ? '<p class="editor-author-error" role="status">激活原文已保存，请补齐或修正字段。</p>' : '');
}

export function renderWorkingEntryAvailability(ctx: UIContext, row: Record<string, unknown>, disabled: string): string {
  const chosen = Array.isArray(row.availableInits) ? row.availableInits : [];
  const options = storyReferenceOptions(ctx, 'init');
  const missing = chosen.filter(id => !options.some(option => option.value === id))
    .filter((id): id is string => typeof id === 'string').map(value => ({ value, label: `${value}（引用不存在）`, disabled: false }));
  const e = ctx.escapeHtml;
  return `<fieldset><legend>适用世界线</legend><small class="editor-author-hint">全部取消时适用于各世界线。</small>
    ${[...options, ...missing].map(option => `<label class="editor-author-property" data-editor-key="entry-init:${e(option.value)}">
      <input type="checkbox" data-working-entry-field="availableInits" value="${e(option.value)}"${chosen.includes(option.value) ? ' checked' : ''}${option.disabled && !chosen.includes(option.value) ? ' disabled' : disabled}>
      ${e(option.label)}</label>`).join('')}</fieldset>`;
}
