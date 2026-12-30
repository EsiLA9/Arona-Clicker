import { workingDefinitionFiles, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import { renderConditionField } from '../components/shared/conditions/dialog';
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
  historicalReference?: (tables: readonly string[], id: string) => string, navigation?: (tables:readonly string[],id:string)=>string): string {
  const e = ctx.escapeHtml;
  const neighbors = areaNeighbors(area.adjacentAreaIds);
  if (!neighbors) return '<p role="status">相邻 Area 原文无法读取，请在文件中修正。</p>';
  if (historicalReference) return `<fieldset data-editor-key="ias-area-topology"><legend>相邻区域</legend>
    ${neighbors.map(id => `<div>${historicalReference(['areas'], id)}</div>`).join('')}</fieldset>`;
  const options = worldAreaChoices(ctx, area.initId).filter(option => option.value !== area.id);
  const allowed = options.filter(option => !option.disabled && !neighbors.includes(option.value));
  return `<fieldset data-editor-key="ias-area-topology"><legend>相邻区域</legend>
    ${neighbors.map(id => `<div data-area-edge-id="${e(id)}" data-editor-key="ias-area-edge:${e(id)}"><span>${navigation ? navigation(['areas'],id) : e(options.find(option => option.value === id)?.label ?? id)}</span>
      <button type="button" class="mini-action" data-area-edge-action="remove">移除出边</button>
      <button type="button" class="mini-action" data-area-edge-action="add-both">补成双向连接</button>
      <button type="button" class="mini-action" data-area-edge-action="remove-both">移除双向连接</button></div>`).join('')}
    <label>新相邻区域<select data-area-edge-target><option value="">请选择</option>${allowed.map(option => `<option value="${e(option.value)}">${e(option.label)} · ${e(option.value)}</option>`).join('')}</select></label>
    <button type="button" class="mini-action" data-area-edge-action="add">添加单向连接</button>
    <button type="button" class="mini-action" data-area-edge-action="add-both">添加双向连接</button>
    <p role="status" data-area-edge-status></p></fieldset>`;
}

export function renderAreaInformation(ctx: UIContext, reveal: unknown, onVisit: unknown, pending: boolean, readOnly=false): string {
  const visit = Array.isArray(onVisit) ? onVisit : ['existence', 'name'];
  return `<fieldset data-editor-key="ias-area-information"><legend>区域信息与访问揭示</legend>
    ${pending ? '<p role="status">揭示规则有待修正的输入。</p>' : ''}
    ${areaRevealTargets.map(([key, label]) => {
      const rule = valueAt(reveal, [key]);
      const mode = valueAt(rule, ['mode']);
      return `<div data-editor-key="ias-area-reveal:${key}" data-area-reveal-key="${key}">
        <label>${label}<select data-area-reveal-mode${readOnly?' disabled':''}>
          <option value="">默认</option><option value="explicit"${mode === 'explicit' ? ' selected' : ''}>明确授予</option>
          <option value="condition"${mode === 'condition' ? ' selected' : ''}>条件</option></select></label>
        ${mode === 'condition' ? renderConditionField(ctx, `areaReveal:${key}`, '揭示条件', valueAt(rule, ['condition']), { purpose:'area.reveal', readOnly }) : ''}
        <label><input type="checkbox" data-area-visit-key="${key}"${visit.includes(key) ? ' checked' : ''}${readOnly?' disabled':''}>访问时揭示${label}</label>
      </div>`;
    }).join('')}
    ${readOnly?'':'<button type="button" class="mini-action" data-area-visit-reset>恢复默认访问揭示</button>'}</fieldset>`;
}

export function validAreaInformation(value: Record<string, unknown>): boolean {
  return Object.entries(value).every(([key, row]) => areaRevealTargets.some(([candidate]) => candidate === key)
    && (valueAt(row, ['mode']) === 'explicit' && valueAt(row, ['condition']) === undefined
      || valueAt(row, ['mode']) === 'condition' && isWorldCondition(valueAt(row, ['condition']))));
}

/** Plan both endpoints against one captured working revision; the UI confirms then commits once. */
export function prepareAreaConnection(opened:{copy:PackWorkingCopy;path:string;pointer:string;value:Record<string,unknown>&{id:string}},
  id:string|undefined,action:string|undefined,hasRuntimePeer:(init:unknown,id:string)=>boolean):
  | {kind:'unchanged'}|{kind:'notice';message:string}|{kind:'edits';origin:string;target:string;both:boolean;add:boolean;edits:WorkingDefinitionChange[]} {
  const add=action==='add'||action==='add-both',both=action==='add-both'||action==='remove-both';
  const origin = opened.value.id;
  if (!id || id === origin) { return {kind:'notice',message:'请选择另一个 Area。'}; }
  const neighbors = areaNeighbors(opened.value.adjacentAreaIds);
  if (!neighbors || !both && add === neighbors.includes(id)) return {kind:'unchanged'};
  const peers = workingDefinitionFiles(opened.copy, ['areas']).flatMap(file => file.rows.filter(row => row.id === id)
    .map(row => ({ row, path: file.path })));
  const peer = peers.length === 1 ? peers[0] : undefined;
  const sameInit = peer ? peer.row.value.initId === opened.value.initId
    : hasRuntimePeer(opened.value.initId,id);
  if ((add || both) && !sameInit) { return {kind:'notice',message:'目标不存在、存在冲突或不属于同一 Init。'}; }
  if (both && (!peer || opened.copy.fieldInputs?.some(input => input.table === 'areas' && input.id === id && input.field === 'adjacentAreaIds'))) {
    return {kind:'notice',message:'另一端在不同包、为只读或有待修正的输入。可以选择单向操作。'};
  }
  const change = (ids: string[], targetId: string) => add
    ? ids.includes(targetId) ? ids : [...ids, targetId] : ids.filter(item => item !== targetId);
  const revised = change(neighbors, id);
  const edits: WorkingDefinitionChange[] = JSON.stringify(revised) !== JSON.stringify(neighbors) ? [{
    kind: 'field', field: 'adjacentAreaIds', table: 'areas', path: opened.path, id: origin, pointer: opened.pointer,
    raw: JSON.stringify(revised),
  }] : [];
  if (both && peer) {
    const reverse = areaNeighbors(peer.row.value.adjacentAreaIds);
    if (!reverse) { return {kind:'notice',message:'另一端的相邻列表无法读取。'}; }
    const next = change(reverse, origin);
    if (JSON.stringify(next) !== JSON.stringify(reverse)) edits.push({
      kind: 'field', field: 'adjacentAreaIds', table: 'areas', path: peer.path, id, pointer: peer.row.pointer,
      raw: JSON.stringify(next),
    });
  }
  if (!edits.length) { return {kind:'notice',message:'双向连接已存在。'}; }
  return {kind:'edits',origin,target:id,both,add,edits};
}
