import type { UIContext } from '../runtime/context';
import type { StoryEditorState, StoryEditorTarget } from './model';
import { storyRelationsForView, storyRelationTarget, storyRelationKey, sameStoryRelationTarget, relationStory, relationEntry, potentialStoryCalls, type StoryRelations } from './relations-model';
import { buildStoryFlagCatalog, type StoryFlagUse } from './flag-catalog';
import { authorStoryIssue } from './author-story-analysis';

export type NeoLocation = { target: StoryEditorTarget; nodeId?: string; path?: string; optionId?:string } | { entity: {recordId:string;table:string;id:string} };

function navigateAttr(ctx: UIContext, location: NeoLocation) {
  return `data-neo-navigation="${ctx.escapeHtml(JSON.stringify(location))}"`;
}
function nodeAt(relations: StoryRelations, target: StoryEditorTarget, path: string) {
  const index = path.match(/^\$\.nodes\[(\d+)\]/)?.[1];
  return index === undefined ? undefined : relationStory(relations, target)?.nodes[Number(index)]?.id;
}
function locationAt(relations: StoryRelations,target:StoryEditorTarget,path:string,nodeId=nodeAt(relations,target,path)):NeoLocation {
  const match=path.match(/\.interaction\.options\[(\d+)\]/);
  const node=nodeId&&relationStory(relations,target)?.nodes.find(item=>item.id===nodeId);
  const optionId=match&&node&&node.type==='click'&&node.interaction?.kind==='choice'?node.interaction.options[Number(match[1])]?.id:undefined;
  return {target,nodeId,path,optionId};
}function nameOf(relations: StoryRelations, target: StoryEditorTarget): string {
  if (target.kind === 'story') return relationStory(relations, target)?.name || target.id;
  const entry = relationEntry(relations, target);
  const called = relations.calls.find(call => call.path === '$.storyId' && sameStoryRelationTarget(call.from, target));
  return entry?.openingTitle || (called && relationStory(relations, called.to)?.name) || target.id;
}
function available(relations: StoryRelations, target: StoryEditorTarget) {
  return Boolean(target.kind === 'story' ? relationStory(relations, target) : relationEntry(relations, target));
}
const labels = { read: '读取', write: '写入', remove: '移除', return: '回传声明' } as const;

export function renderNeoRelationRow(ctx: UIContext, state: StoryEditorState, target: StoryEditorTarget, detail = '', location?: NeoLocation, relations = storyRelationsForView(ctx,state)) {
  const e = ctx.escapeHtml;
  const ready = available(relations, target);
  const issue = ready ? '' : authorStoryIssue(state.authorRelations?.resolve(target).issue ?? 'missing');
  return `<div class="neo-relation-row"><button class="neo-relation-target" type="button" ${navigateAttr(ctx, location ?? { target })}${ready ? '' : ' disabled'} title="${e(issue || detail || target.id)}">
    <strong>${e(ready ? nameOf(relations, target) : issue)}</strong><small>${e(target.id)}${detail ? ' · ' + e(detail) : ''}</small></button></div>`;
}

/** All locations, including two calls to the same target; each document is traversed only once. */
export function renderNeoRelations(ctx: UIContext, state: StoryEditorState) {
  if (!state.target) return '';
  if(state.historical&&!state.authorRelations)return '<section class="neo-relations"><h3>剧情关系</h3><p class="story-editor-empty">历史来源尚未确认，调用关系未知。</p></section>';
  const e = ctx.escapeHtml, relations = storyRelationsForView(ctx, state), target = storyRelationTarget(state, state.target);
  const same = (ref: StoryEditorTarget) => sameStoryRelationTarget(ref, target);
  const selected = state.inspectorView === 'node' ? state.selectedNodeId : null;
  const direct = selected ? relations.calls.filter(call=>same(call.from)&&nodeAt(relations,call.from,call.path)===selected) : undefined;
  const calls = direct ? [...new Map(direct.flatMap(call=>[call,...potentialStoryCalls(relations,call.to,true)]).map(call=>[JSON.stringify([storyRelationKey(call.from),storyRelationKey(call.to),call.path]),call])).values()] : potentialStoryCalls(relations,target,true);
  const incoming = relations.calls.filter(call => same(call.to));
  const callList = calls.map(call => {
    const nodeId = nodeAt(relations, call.from, call.path), source = locationAt(relations,call.from,call.path,nodeId);
    const direct = same(call.from);
    const detail = (direct ? '直接' : `经 ${nameOf(relations, call.from)}`) + ' · ' + call.label;
    return `<div class="neo-relation-edge" data-editor-key="${e(JSON.stringify([storyRelationKey(call.from), storyRelationKey(call.to), call.path]))}">${renderNeoRelationRow(ctx,state,call.to,detail,undefined,relations)}
      <button type="button" class="mini-action" title="${e(call.path)}" ${navigateAttr(ctx, source)} aria-label="定位调用位置">定位</button></div>`;
  }).join('');
  return `<section class="neo-relations" data-editor-key="neo-relations">
    ${state.historical ? '<p class="editor-author-hint">按各声明当前所选版本分析，不是历史全包快照。</p>' : ''}
    ${state.authorRelations?.issue ? `<p class="editor-author-hint">${e(authorStoryIssue(state.authorRelations.issue))}</p>` : ''}
    <h3>潜在调用集 <small>${calls.length}</small></h3>${callList || '<p class="story-editor-empty">暂无调用关系</p>'}
    <h3>被引用 <small>${incoming.length}</small></h3>${incoming.map(call => renderNeoRelationRow(ctx,state,call.from,call.label,locationAt(relations,call.from,call.path),relations)).join('') || '<p class="story-editor-empty">尚无引用</p>'}
    </section>`;
}

function scopeName(scope: string, relations: StoryRelations) {
  if (scope === 'global') return '全局';
  const child = scope.startsWith('child:'), id = child ? scope.slice(6) : scope;
  const entry = relations.entryRows?.find(([target]) => storyRelationKey(target) === id)?.[0];
  if (entry) return (child ? '独立入口 · ' : '局部 · ') + nameOf(relations,entry);
  for (const ref of relations.calls) for (const target of [ref.from,ref.to]) if (storyRelationKey(target) === id) return '局部 · ' + nameOf(relations,target);
  try { const parsed = JSON.parse(id); if (Array.isArray(parsed)) return '局部 · ' + parsed[2]; } catch { /* runtime Story identity */ }
  return '局部 · ' + id.replace(/^story:|^entry:/,'');
}

/** Same static catalog as condition suggestions and original inspector; selection is view-only. */
export function renderNeoFlagCatalog(ctx: UIContext, state: StoryEditorState, writable = false) {
  if (!state.target) return '';
  if(state.historical&&!state.authorRelations)return '<section class="neo-relations"><h3>Flag 表</h3><p class="story-editor-empty">历史来源尚未确认，Flag 使用情况未知。</p></section>';
  const e = ctx.escapeHtml, relations = storyRelationsForView(ctx,state), target = storyRelationTarget(state,state.target);
  const catalog = buildStoryFlagCatalog(state,relations,target,true,true);
  const selected = state.inspectorView === 'node' ? state.selectedNodeId : null;
  const own = (use: StoryFlagUse) => sameStoryRelationTarget(use.source,target);
  const groups = new Map<string, StoryFlagUse[]>();
  for (const use of catalog.uses) {
    const key = JSON.stringify([use.kind,use.scope,use.name]);
    const group = groups.get(key) ?? [];
    group.push(use); groups.set(key,group);
  }
  const visible = [...groups].filter(([, uses]) => !selected || uses.some(use => own(use) && use.nodeId === selected));
  const flags = visible.sort(([,a],[,b]) => Number(b.some(own))-Number(a.some(own)) || a[0].name.localeCompare(b[0].name)).map(([key,uses])=>{
    const {name,kind,scope} = uses[0], count = (role: StoryFlagUse['usage']) => uses.filter(use=>use.usage===role).length;
    const canRename = writable && target.kind === 'story' && uses.some(use=>own(use));
    return `<details class="neo-flag-row" data-editor-key="${e(key)}"><summary><span><strong>${e(name)}</strong><small>${e(kind === 'global' ? '全局' : scopeName(scope,relations))}${uses.some(use=>use.available) ? '' : ' · 独立作用域'}</small></span><span class="neo-flag-count">读 ${count('read')} · 写 ${count('write')}</span></summary>
      <div class="neo-flag-uses">${uses.map(use=>renderNeoRelationRow(ctx,state,use.source,[labels[use.usage],use.nodeId,use.path.replace(/^\$\.nodes\[\d+\]\.?/,'')].filter(Boolean).join(' · '),locationAt(relations,use.source,use.path,use.nodeId),relations)).join('')}
      ${canRename ? `<button type="button" class="mini-action" data-neo-flag-rename="${e(JSON.stringify({name,kind,scope}))}">本篇改名</button>` : ''}
      </div></details>`;
  }).join('');
  return `<section class="neo-relations neo-flag-table" data-editor-key="neo-flags"><h3>Flag 表 <small>${visible.length}</small></h3>
    ${flags || '<p class="story-editor-empty">暂无相关标记</p>'}
    ${catalog.boundaries.map(boundary=>`<p class="neo-boundary">${e(nameOf(relations,boundary.call.to))} · ${boundary.missing ? '目标未解析' : '独立入口，仅声明的回传可带回局部标记'}${boundary.included === false ? ' · 未纳入' : ''}</p>`).join('')}
    ${catalog.missing.map(ref=>`<p class="editor-author-error">${e(ref.id)} · ${e(authorStoryIssue(state.authorRelations?.resolve(ref).issue ?? 'missing'))}</p>`).join('')}</section>`;
}
