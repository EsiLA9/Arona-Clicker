import { renderWorkingListButton } from '../workspace/working-list-controls';
import type { UIContext } from '../runtime/context';
import { entryConditionField } from './condition-fields';
import { renderStructuredValue, valueAt, type ValuePath } from './structured-value';
import { storyReferenceOptions, type StoryReferenceKind } from './property-options';

export const entryOutcomeFields = [
  'completionStrategy', 'completionReward', 'conditionalRewards', 'block', 'interruptible', 'leaveArea', 'blocksInteraction',
  'travelToStartContext', 'revealTriggers', 'branchGuards', 'reactions', 'followUps',
] as const;

export type EntryOutcomeField = typeof entryOutcomeFields[number];

export function isEntryOutcomeField(path: ValuePath): path is readonly [EntryOutcomeField, ...(string | number)[]] {
  return entryOutcomeFields.includes(path[0] as EntryOutcomeField);
}

export function entryOutcomeRow(field: EntryOutcomeField): Record<string, unknown> {
  const condition = { type: 'AND', conditions: [] };
  switch (field) {
    case 'conditionalRewards': return { condition, effects: [] };
    case 'revealTriggers': return { reveal: 'name' };
    case 'branchGuards': return { storyId: '', prerequisites: [], denialMessage: '' };
    case 'reactions': return { id: `reaction_${crypto.randomUUID().replace(/-/g, '')}`, on: { kind: 'area', areaId: '' }, effects: [], once: true };
    case 'followUps': return { id: `followup_${crypto.randomUUID().replace(/-/g, '')}`,
      waitFor: { kind: 'next-enter-area', areaId: '' }, outcome: { kind: 'start-story-entry', storyEntryId: '' } };
    default: return {};
  }
}

const references: Record<string, StoryReferenceKind> = { areaId: 'area', storyId: 'story', storyEntryId: 'entry' };

export function entryOutcomeReferenceIssue(field: EntryOutcomeField, value: unknown,
  missing: (kind: StoryReferenceKind, value: unknown) => boolean): string | undefined {
  if (!Array.isArray(value)) return;
  const check = (path: ValuePath, kind: StoryReferenceKind, row: unknown, index: number) => missing(kind, valueAt(row, path))
    ? `${field}[${index}].${path.join('.')}：请选择可用引用。` : undefined;
  for (const [index, row] of value.entries()) {
    if (field === 'followUps') {
      const issue = check(['waitFor', 'areaId'], 'area', row, index) ?? check(['outcome', 'storyEntryId'], 'entry', row, index);
      if (issue) return issue;
    } else if (field === 'branchGuards') {
      const issue = check(['storyId'], 'story', row, index);
      if (issue) return issue;
      const prerequisites = valueAt(row, ['prerequisites']);
      if (Array.isArray(prerequisites)) {
        const broken = prerequisites.findIndex(item => missing('story', valueAt(item, ['storyId'])));
        if (broken >= 0) return `${field}[${index}].prerequisites[${broken}].storyId：请选择可用引用。`;
      }
    } else if (field === 'reactions' && valueAt(row, ['on', 'kind']) === 'area') {
      const issue = check(['on', 'areaId'], 'area', row, index);
      if (issue) return issue;
    }
  }
}

export function renderEntryOutcomeValue(ctx: UIContext, path: ValuePath, value: unknown, label: string, disabled: boolean): string {
  const e = ctx.escapeHtml;
  const renderField = (path: ValuePath, current: unknown): string | undefined => {
    const field = entryConditionField(path);
    const lock = disabled ? ' disabled' : '';
    const ePath = e(JSON.stringify(path));
    const last = path.at(-1);
    if (field) return `<div class="story-editor-trigger-condition" data-editor-key="entry-outcome-condition:${ePath}">
      <span>${field.label}</span><div><button type="button" class="mini-action" data-working-entry-condition="${ePath}"${lock}>${current === undefined ? '添加条件' : '编辑条件'}</button>
      ${field.optional && current !== undefined ? `<button type="button" class="mini-action" data-value-action="remove" data-value-scope="$working-entry" data-value-path="${ePath}"${lock}>清除条件</button>` : ''}</div></div>`;
    if (last === 'effects') return renderWorkingListButton(ctx, `entry:${JSON.stringify(path)}`, '编辑效果', current, disabled);
    if (last === 'talkletIndex') return `<label class="editor-author-property">Talklet 序号<input data-editor-key="entry-outcome:${ePath}" inputmode="decimal"
      data-value-input="number" data-value-scope="$working-entry" data-value-path="${ePath}" value="${e(String(current ?? ''))}"${lock}></label>`;
    if (last === 'kind' && path[0] === 'followUps') return `<code>${e(String(current ?? ''))}</code>`;
    const kind = typeof last === 'string' && Object.prototype.hasOwnProperty.call(references, last) ? references[last] : undefined;
    const options = kind ? storyReferenceOptions(ctx, kind)
      : last === 'reveal' ? [['existence', '存在'], ['name', '名称'], ['condition', '条件'], ['utility', '用途'], ['unlock', '解锁']]
        .map(([value, label]) => ({ value, label, disabled: false })) : undefined;
    if (!options) return;
    const raw = typeof current === 'string' ? current : '';
    return `<label class="editor-author-property">${last === 'reveal' ? '揭示内容' : last === 'areaId' ? '区域' : last === 'storyId' ? 'Story' : 'Entry'}
      <select data-editor-key="entry-outcome:${ePath}" data-value-input="string" data-value-scope="$working-entry" data-value-path="${ePath}"${kind ? ` data-story-reference="${kind}"` : ''}${lock}>
        <option value=""${raw ? '' : ' selected'}>请选择</option>
        ${raw && !options.some(option => option.value === raw) ? `<option value="${e(raw)}" selected data-reference-missing>${e(raw)}（引用不存在）</option>` : ''}
        ${options.map(option => `<option value="${e(option.value)}"${option.value === raw ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}
      </select></label>`;
  };
  return renderStructuredValue(ctx, '$working-entry', path, value, label, {}, disabled, 0, undefined, undefined, renderField);
}
