import type { WorkingFieldInput } from '../../data-services/datapack/working-copy';
import type { UIContext } from '../runtime/context';
import { storyReferenceOptions, type StoryReferenceKind } from './property-options';
import { valueAt } from './structured-value';
import { neoLine } from './neo-fields';
export interface NeoEntryFieldsMode { navi?: import('./neo-navi').FieldRenderer; writable: boolean; reason?: string }

export interface WorkingEntryFields {
  readonly entry?: Record<string, unknown>;
  readonly entryInputs?: readonly WorkingFieldInput[];
}

import { workingEntryInput } from './entry-field-seeds';
export { workingEntryInput } from './entry-field-seeds';

export function renderWorkingEntrySelect(ctx: UIContext, field: string, label: string, value: unknown, disabled: string,
  options: readonly { value: string; label: string; disabled?: boolean }[], ref?: StoryReferenceKind, neo?: NeoEntryFieldsMode): string {
  const e = ctx.escapeHtml;
  if(neo?.navi && ref)return neo.navi(field,label,ref,value,true);
  const current = value === undefined ? '' : String(value);
  // The Story selector contains its own independently labelled search and chooser.
  const tag = field === 'storyId' && ref === 'story' ? 'div' : 'label';
  const control = `<select data-editor-key="work-entry:${field}" data-working-entry-field="${field}"${ref ? ` data-story-reference="${ref}" data-reference-label="${e(label)}"` : ''}${disabled}>
    ${options.some(option => option.value === current) ? '' : `<option value="${e(current)}" selected${current ? ' data-reference-missing' : ''}>${e(current ? `${current}（原值）` : '请选择')}</option>`}
    ${options.map(option => `<option value="${e(option.value)}"${option.value === current ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}
  </select>`;
  return neo ? neoLine(ctx, field, label, neo.writable ? 'edit' : 'locked', control, neo.reason, tag === 'div') : `<${tag} class="editor-author-property">${e(label)}${control}</${tag}>`;
}

export function renderWorkingEntryActivation(ctx: UIContext, row: Record<string, unknown>, pending: readonly WorkingFieldInput[] | undefined, disabled: string, neo?: NeoEntryFieldsMode): string {
  const select = (field: string, label: string, value: unknown, rows: readonly [string, string][]) =>
    renderWorkingEntrySelect(ctx, field, label, value, disabled, rows.map(([value, label]) => ({ value, label })), undefined, neo);
  const reference = (field: string, label: string, value: unknown, kind: StoryReferenceKind) =>
    renderWorkingEntrySelect(ctx, field, label, value, disabled, storyReferenceOptions(ctx, kind), kind, neo);
  const text = (field: string, label: string, value: unknown) => {
    const control = `<input data-editor-key="work-entry:${field}" data-working-entry-field="${field}" inputmode="decimal" value="${ctx.escapeHtml(String(value ?? ''))}"${disabled}>`;
    return neo ? neoLine(ctx, field, label, neo.writable ? 'edit' : 'locked', control, neo.reason) : `<label class="editor-author-property">${ctx.escapeHtml(label)}${control}</label>`;
  };
  const activation = workingEntryInput(row, pending, 'activation');
  const kind = valueAt(activation, ['kind']);
  let fields = select('activation.kind', '激活方式', kind, [['active', '主动接取'], ['random', '随机抽取'], ['affection', '好感／角色阶段']]);
  if (kind === 'active') {
    const fallbackKind = valueAt(activation, ['fallback', 'kind']);
    fields += select('activation.fallback.kind', '地区兜底', fallbackKind ?? '', [['', '不兜底投放'], ['current-area', '当前地区'], ['fixed-area', '指定接取地区']]);
    if (fallbackKind === 'fixed-area') {
      const areaId = valueAt(activation, ['fallback', 'areaId']);
      fields += reference('activation.fallback.areaId', '兜底接取地区', areaId, 'area');
      const spots = storyReferenceOptions(ctx, 'spot').filter(option => ctx.game.registry.spots.get(option.value)?.areaId === areaId);
      fields += neo?.navi ? neo.navi('activation.fallback.spotId','设施（可选）','spot',valueAt(activation,['fallback','spotId']),false,String(areaId??'')) : renderWorkingEntrySelect(ctx, 'activation.fallback.spotId', '设施（可选）', valueAt(activation, ['fallback', 'spotId']), disabled,
        [{value:'',label:'整个区域'}, ...spots], undefined, neo);
    }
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
