import { neoLine, neoValue } from './neo-fields';
import { previewCommand } from './document-actions';
import type { UIContext } from '../runtime/context';
import { editorLayout } from '../workspace/editor-workspace';
import { currentStoryFlagCatalog } from './flag-catalog-view';
import { storyFlagNames } from './flag-catalog';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import { currentAuthoringDraft, storyEntries, storyPreviewEntries, type StoryDraft, type StoryEditorState } from './model';
import { valueAt, renderStructuredValue } from './structured-value';
import { structuredKey } from './authoring-model';
import { storyEntryType, type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { parseCharacterStoryDirectoryId } from '../../data-services/contracts/story-directory';
import { storyCatalogLabel } from './catalog-dialog';
import { isTrueConditionRoot } from './condition-tree-model';
import { entryConditionField } from './condition-fields';
import { renderWorkingConditionField } from './condition-tree-dialog';
import { renderWorkingListButton } from '../workspace/working-list-controls';
import { renderWorkingPoolLinks, type WorkingPoolView } from './working-pool-editor';
import { entryOutcomeFields, entryOutcomeReferenceIssue, isEntryOutcomeField, renderEntryOutcomeValue } from './working-entry-outcomes';
import { renderWorkingEntryActivation, renderWorkingEntryAvailability, renderWorkingEntrySelect, workingEntryInput, type WorkingEntryFields, type NeoEntryFieldsMode } from './working-entry-fields';
import { storyReferenceOptions } from './property-options';
import { renderStoryEditorTarget } from './target-view';
import { renderStoryIdentityInline } from '../components/story/story-identity';
import { storyEditingMods } from './identity';
import type { Condition, ConditionGroup } from '../../engine/types/expression';

export function renderPublicDescriptionField(ctx: UIContext, draft: StoryDraft, scope: '$document' | '$authoring',
  path: (string | number)[], description: string | undefined, locked: string, hint: string): string {
  const e = ctx.escapeHtml;
  const key = structuredKey(draft, scope, path);
  return `<label class="editor-author-property">公开简介<textarea data-editor-key="value:${e(key)}" data-value-scope="${scope}"
    data-value-path="${e(JSON.stringify(path))}" data-public-description${locked}>${e(draft.structuredInputs?.[key]?.text ?? description ?? '')}</textarea>
    <small class="editor-author-hint">${e(hint)}</small></label>`;
}

import { ENTRY_FIELD_SEEDS } from './entry-field-seeds';
export { ENTRY_FIELD_SEEDS } from './entry-field-seeds';

function entryDirectorySummary(ctx: UIContext, row: StoryEntryDef, packId?: string): string {
  const registry = ctx.game.registry;
  const pack = packId ? (ctx.game as Partial<PackCatalogReadModel>).getPackRecord?.(packId) : undefined;
  const names = row.directoryPlacements?.map(placement => {
    const init = registry.inits.get(placement.initId)?.name ?? placement.initId;
    if (placement.hierarchyString !== undefined) return `${init} · ${placement.hierarchyString}`;
    const id = placement.directoryId ?? '';
    const title = pack?.datapack.storyDirectories?.find(folder => folder.id === id)?.title
      ?? registry.storyDirectories.get(id)?.definition.title;
    const automatic = !title && parseCharacterStoryDirectoryId(id);
    const character = automatic ? registry.characters.get(automatic.characterId)?.displayName : undefined;
    return `${init} · ${title ?? character ?? id}`;
  });
  return names?.length ? names.join(' / ') : row.catalog ? storyCatalogLabel(row.catalog) : '使用自动归档';
}

function renderEntryConfiguration(ctx: UIContext, state: StoryEditorState, draft: StoryDraft | undefined, table: string, index: number, row: StoryEntryDef,
  working?: WorkingEntryFields, fileDisabled = '', neo?: NeoEntryFieldsMode): string {
  const e=ctx.escapeHtml, locked=(state.storageBlocked || Boolean(state.readOnlyReason))?' disabled':'', base=[table,index], activation=row.activation;
  const pathAttrs=(path: (string|number)[])=>`data-value-scope="$authoring" data-value-path="${e(JSON.stringify([...base,...path]))}"`;
  const select=(part:string,label:string,value:string,options:[string,string][])=>`<label class="editor-author-property">${label}<select data-entry-activation-part="${part}" data-entry-table="${table}" data-entry-index="${index}"${locked}>${options.map(([id,title])=>`<option value="${id}"${value===id?' selected':''}>${title}</option>`).join('')}</select></label>`;
  let content=select('kind','激活方式',activation.kind,[['active','主动接取'],['random','随机抽取'],['affection','好感／角色阶段']]);
  if(!working?.entry && draft && activation.kind==='active'){
    content+=select('fallback','地区兜底',activation.fallback?.kind ?? 'none',[['none','不兜底投放'],['current-area','首个符合资格的当前地区'],['fixed-area','指定接取地区']]);
    if(activation.fallback?.kind==='fixed-area') {
      const path = ['activation', 'fallback', 'areaId'];
      const key = structuredKey(draft, '$authoring', [...base, ...path]);
      const input = draft.structuredInputs?.[key];
      content += `<label class="editor-author-property">兜底接取地区<input data-editor-key="value:${e(key)}" data-value-input="string" ${pathAttrs(path)} value="${e(input?.text ?? activation.fallback.areaId)}" data-story-reference="area"${locked}>${input?.error ? `<span class="editor-author-error">${e(input.error)}</span>` : ''}</label>`;
    }
  }
  return `<section class="story-editor-entry-section" data-editor-key="entry-activation:${e(row.id)}">
    <h3>${neo ? '接取方式' : '接取与目录'}</h3>
    <div class="story-editor-entry-grid${neo ? ' neo-fields' : ''}">${working?.entry ? renderWorkingEntryActivation(ctx, working.entry, working.entryInputs, fileDisabled, neo) : content}</div>
    <section class="story-editor-trigger-condition" data-editor-key="entry-catalog">
      <div><h4>故事目录位置</h4><p>${e(entryDirectorySummary(ctx, row, draft?.targetPackId))}</p></div>
      <div class="editor-author-actions story-editor-actions--tools"><button type="button" class="mini-action" data-editor-directory="entry">${state.readOnlyReason ? '查看目录' : '选择目录'}</button>${neo ? '' : `<button type="button" class="mini-action" data-authoring-catalog="${table}" data-authoring-index="${index}"${locked}>旧编排</button>`}</div>
    </section>
  </section>`;
}
function authoringValueRenderer(ctx: UIContext, state: StoryEditorState, draft: StoryDraft) {
  const flags = currentStoryFlagCatalog(ctx,state);
  const globalFlags = storyFlagNames(flags,'global').map(name=>({value:name,label:name}));
  const localFlags = [...new Set(flags.uses.filter(use=>use.kind==='local').map(use=>use.name))].map(name=>({value:name,label:name}));
  const entryRefs = [...storyEntries(state,ctx.game.registry.storyEntries).values()].filter(x=>typeof x.id==='string'&&Boolean(x.id)).map(x=>({value:x.id,label:String(x.openingTitle ?? x.id)}));
  const storyRefs = storyReferenceOptions(ctx, 'story', state);
  return (scope: string, path: readonly (string | number)[], content: unknown, label: string) => renderStructuredValue(ctx,scope,path,content,label,draft.structuredInputs,(state.storageBlocked || Boolean(state.readOnlyReason)),0,(s,p)=>structuredKey(draft,s,p),{entryId:entryRefs,storyEntryId:entryRefs,storyId:storyRefs,flagId:globalFlags,$globalFlags:globalFlags,$localFlags:localFlags},
    scope === '$authoring' && (path[0] === 'activeStories' || path[0] === 'passiveStories')
      ? (fieldPath, value) => renderEntryConditionField(ctx, state, draft, fieldPath, value) : undefined);
}

function renderEntryConditionField(ctx: UIContext, state: StoryEditorState, draft: StoryDraft, path: readonly (string | number)[], value: unknown): string | undefined {
  const field = entryConditionField(path.slice(2));
  if (!field) return;
  const e = ctx.escapeHtml;
  const locked = (state.storageBlocked || Boolean(state.readOnlyReason)) ? ' disabled' : '';
  const group = value as Partial<ConditionGroup> | undefined;
  const leaf = value as Partial<Condition> | undefined;
  const summary = isTrueConditionRoot(value) ? '恒为 True'
    : value === undefined ? field.absent ?? '待配置'
    : Array.isArray(group?.conditions) && group.type === 'AND' ? `全部满足 · ${group.conditions.length} 项`
    : Array.isArray(group?.conditions) && group.type === 'OR'
      ? group.conditions.length ? `任一满足 · ${group.conditions.length} 个分支` : '空 OR · 恒不成立'
      : typeof leaf?.target === 'string' ? '单条条件' : '待配置';
  const attrs = `data-value-scope="$authoring" data-value-path="${e(JSON.stringify(path))}"`;
  return `<section class="story-editor-trigger-condition" data-editor-key="entry-condition:${e(structuredKey(draft, '$authoring', path))}">
    <div><h3>${e(field.label)}</h3><p>${e(summary)}</p></div>
    <div class="editor-author-actions story-editor-actions--tools">
      <button type="button" class="mini-action" data-entry-condition="${e(String(path[2]))}" ${attrs}${locked}>${value === undefined ? '配置条件' : '编辑条件'}</button>
      ${field.optional && value !== undefined ? `<button type="button" class="mini-action" data-value-action="remove" ${attrs}${locked}>移除条件</button>` : ''}
    </div>
  </section>`;
}
export function renderStoryEntryFields(ctx: UIContext, state: StoryEditorState,
  working?: WorkingEntryFields & { readonly openingTitle?: string; readonly publicDescription?: string; readonly located: boolean;
    readonly triggerCondition?: unknown; readonly triggerConditionLocked?: boolean; readonly pools?: readonly WorkingPoolView[] }, neo?: NeoEntryFieldsMode): string {
  const draft = currentAuthoringDraft(state);
  const target = state.target;
  const fileEntry = working?.entry;
  if (target?.kind !== 'entry' || !fileEntry && !draft?.authoring) return '<p class="story-editor-empty">找不到该 Entry 的作者内容。</p>';
  const id = target.id;
  const active = fileEntry ? (fileEntry.activation as { kind?:unknown } | undefined)?.kind === 'active'
    : draft?.authoring?.activeStories.some(entry => entry.id === id);
  const table = target.table ?? (active ? 'activeStories' : 'passiveStories');
  const index = draft?.authoring?.[table].findIndex(entry => entry.id === id) ?? -1;
  const row = fileEntry ? fileEntry as unknown as StoryEntryDef : draft?.authoring?.[table][index];
  if (!row) return '<p class="story-editor-empty">找不到该 Entry 的作者内容。</p>';
  if (!row.activation || !['active','random','affection'].includes(row.activation.kind)) return '<p class="editor-author-error">激活配置不完整，请检查作者文件中的 activation 字段。</p>';
  const locked = (state.storageBlocked || Boolean(state.readOnlyReason) || neo && !neo.writable) ? ' disabled' : '';
  if(state.entryPoolContext?.entryId!==id) state.entryPoolContext={entryId:id,poolKeys:[]};
  if (!fileEntry && draft?.authoring) draft.authoring.passivePools.forEach((pool,poolIndex)=>{
    const key=structuredKey(draft,'$authoring',['passivePools',poolIndex]);
    if(pool.children.some(child=>child.id===id)&&!state.entryPoolContext!.poolKeys.includes(key))state.entryPoolContext!.poolKeys.push(key);
  });
  const poolTokens=new Set(state.entryPoolContext.poolKeys);
  const base=[table,index], e=ctx.escapeHtml;
  const keyFor = (path: readonly (string | number)[]) => draft ? structuredKey(draft, '$authoring', path) : JSON.stringify([id,...path]);
  const value = draft ? authoringValueRenderer(ctx,state,draft)
    : (scope:string,path:readonly (string|number)[], content:unknown,label:string) =>
      renderStructuredValue(ctx,scope,path,content,label,undefined,true,0,(_scope,path) => keyFor(path));
  const fileDisabled = state.storageBlocked || !working?.located || neo && !neo.writable ? ' disabled' : '';
  const fieldLine = (key: string, label: string, control: string) => neo
    ? neoLine(ctx, key, label, neo.writable ? 'edit' : 'locked', control, neo.reason)
    : `<label class="editor-author-property">${e(label)}${control}</label>`;
  const fileText = (field: 'tags' | 'extra', label: string) => fileEntry ? fieldLine(field, label,
    `<textarea data-editor-key="work-entry:${field}" data-working-entry-field="${field}"${neo && !neo.writable ? ' readonly' : fileDisabled}>${e(working?.entryInputs?.find(input => input.field === field)?.raw
      ?? (fileEntry[field] === undefined ? '' : JSON.stringify(workingEntryInput(fileEntry, working?.entryInputs, field), null, 2)))}</textarea>`) : '';
  const rowValues=row as unknown as Record<string,unknown>;
  const fieldValue = (field: string) => fileEntry ? workingEntryInput(fileEntry, working?.entryInputs, field) : rowValues[field];
  const editorPath = (path: (string | number)[], content: unknown, label: string) => fileEntry && isEntryOutcomeField(path)
    ? renderEntryOutcomeValue(ctx, path, valueAt({ [path[0]]: fieldValue(path[0]) }, path), label, Boolean(fileDisabled), Boolean(neo))
    : value('$authoring', [...base, ...path], content, label);
  const editor = (key: string, label: string) => editorPath([key], rowValues[key], label);
  const outcomeErrors = fileEntry ? entryOutcomeFields.map(field => {
    const pending = working?.entryInputs?.some(input => input.field === field);
    const issue = entryOutcomeReferenceIssue(field, fieldValue(field),
      (kind, value) => !storyReferenceOptions(ctx, kind).some(option => option.value === value && !option.disabled));
    return !issue && !pending ? '' : `<p class="editor-author-error" role="status" data-entry-outcome-input="${field}">${e(issue ?? `${field}：待修正原文已保留。`)}</p>`;
  }).join('') : '';
  const ownerPath=[...base,'owner'], ownerKey=keyFor(ownerPath), ownerInput=draft?.structuredInputs?.[ownerKey];
  const ownerField=`<label class="editor-author-property">归属角色<input data-editor-key="value:${e(ownerKey)}" data-value-input="string" data-value-scope="$authoring" data-value-path="${e(JSON.stringify(ownerPath))}" data-story-reference="variant" data-reference-label="归属角色" value="${e(ownerInput?.text??String(row.owner??''))}"${locked}>${ownerInput?.error?`<span class="editor-author-error">${e(ownerInput.error)}</span>`:''}</label>`;
  const rewardStrategy = fieldValue('completionStrategy') === 'conditional' ? 'conditional' : 'simple';
  const strategyKey=keyFor([...base,'completionStrategy']);
  const strategyControl = fileEntry ? renderWorkingEntrySelect(ctx, 'completionStrategy', '完成策略', rewardStrategy, fileDisabled,
    [{ value: 'simple', label: '简单' }, { value: 'conditional', label: '条件' }], undefined, neo) : `<label class="editor-author-property">完成策略<select data-editor-key="value:${e(strategyKey)}" data-value-input="string" data-value-scope="$authoring" data-value-path="${e(JSON.stringify([...base,'completionStrategy']))}"${locked}><option value="simple"${rewardStrategy==='simple'?' selected':''}>简单</option><option value="conditional"${rewardStrategy==='conditional'?' selected':''}>条件</option></select></label>`;
  const storyOptions = storyReferenceOptions(ctx, 'story', state);
  const openingTitle = working ? working.openingTitle : row.openingTitle;
  const linkedStory = typeof fileEntry?.storyId === 'string' ? fileEntry.storyId : row.storyId;
  const effectiveStory = state.authorRelations?.resolve({ kind: 'story', id: linkedStory }).definition;
  const effectiveTitle = openingTitle || (state.authorRelations
    ? effectiveStory && 'name' in effectiveStory ? effectiveStory.name : linkedStory
    : storyOptions.find(option => option.value === linkedStory)?.label) || linkedStory;
  const workingAttribute = (field: 'openingTitle' | 'publicDescription') =>
    ` data-story-working-field="${field}"${working?.located && !state.storageBlocked && (!neo || neo.writable) ? '' : ' readonly'}`;
  const resetTitle = working ? working.located && openingTitle !== undefined && (!neo || neo.writable)
    ? `<button type="button" class="mini-action" data-story-working-entry-default${fileDisabled}>恢复默认标题</button>` : ''
    : row.openingTitle === undefined ? '' : `<button type="button" class="mini-action" data-value-action="remove" data-value-scope="$authoring" data-value-path="${e(JSON.stringify([...base, 'openingTitle']))}"${locked}>恢复默认标题</button>`;
  const binding = (field: string) => `data-editor-key="value:${e(keyFor([...base, field]))}" data-value-scope="$authoring" data-value-path="${e(JSON.stringify([...base, field]))}"`;
  const textField = (field: 'id' | 'storyId' | 'openingTitle', label: string) => {
    const key = keyFor([...base, field]);
    const input = draft?.structuredInputs?.[key];
    const fields = field === 'storyId' ? ' data-story-reference="story" list="story-editor-entry-linked-stories"' : '';
    return `<label class="editor-author-property">${label}<input ${binding(field)} data-value-input="string"${fields} value="${e(input?.text ?? row[field] ?? '')}"${locked}>${input?.error ? `<span class="editor-author-error">${e(input.error)}</span>` : ''}</label>`;
  };
  const authorFields = (['tags', 'extra'] as const).filter(key => !(key in row));
  const tags = fileEntry?.tags ?? [];
  const tagField = neo?.navi && !working?.entryInputs?.some(input=>input.field==='tags') &&
    Array.isArray(tags) && tags.every(path=>Array.isArray(path)&&path.length&&path.every(s=>typeof s==='string'&&s&&!s.includes('/')))
    ? neo.navi('tags','标签','tag',tags) : '';
  const basic = `
    <section class="story-editor-entry-section">
      <h3>入口身份</h3>
      <div class="story-editor-entry-grid story-editor-entry-identity${neo ? ' neo-fields' : ''}">${fileEntry
        ? `${neo ? neoValue(ctx, 'entryId', '入口 ID', typeof fileEntry.id === 'string' ? fileEntry.id : id, neo.writable ? 'edit' : 'locked', neo.writable ? '<button type="button" class="mini-action" data-working-entry-action="rename">更改 ID</button>' : '', neo.reason) : `<div class="story-editor-entry-id" data-editor-key="entry-id"><span>入口 ID</span><code>${e(typeof fileEntry.id === 'string' ? fileEntry.id : id)}</code><button type="button" class="mini-action" data-working-entry-action="rename"${fileDisabled}>更改 ID</button></div>`}
            <div class="linked-story-property">
              ${renderWorkingEntrySelect(ctx, 'storyId', '关联剧情', fileEntry.storyId, fileDisabled, storyOptions, 'story', neo)}
              ${neo?.navi?'':'<div class="linked-story-attachment" data-linked-story-attachment data-editor-key="linked-story-attachment"></div>'}
            </div>`
        : textField('id', '入口 ID') + textField('storyId', '关联剧情')}</div>
      <datalist id="story-editor-entry-linked-stories">${storyOptions.map(option => `<option value="${e(option.value)}" label="${e(option.label)}"></option>`).join('')}</datalist>
    </section>
    ${renderEntryConfiguration(ctx, state, draft, table, index, row, working, fileDisabled, neo)}
    ${neo && working ? `<section class="story-editor-entry-section"><h3>触发条件</h3>${renderWorkingConditionField(ctx, 'triggerCondition', '触发条件', working.triggerCondition, {readOnly: !neo.writable,pending:working.triggerConditionLocked})}</section>` : ''}
    <section class="story-editor-entry-section">
      <h3>展示与重读</h3>
      <div class="editor-author-actions story-editor-actions--tools story-editor-entry-title${neo ? ' neo-fields' : ''}">
        ${working ? fieldLine('openingTitle', '开幕标题', `<input data-editor-key="working-entry-title" value="${e(openingTitle ?? '')}"${workingAttribute('openingTitle')}>`)
          : textField('openingTitle', '开幕标题')}
        ${resetTitle}
      </div>
      <p class="editor-author-hint">当前显示标题：${e(effectiveTitle)}</p>
      ${working ? fieldLine('publicDescription', '公开简介', `<textarea data-editor-key="working-entry-description"${workingAttribute('publicDescription')}>${e(working.publicDescription ?? '')}</textarea>`)
        : draft ? renderPublicDescriptionField(ctx, draft, '$authoring', [...base, 'publicDescription'], row.publicDescription, locked,
          '入口可见且名称已揭示后展示。留空时可使用同 Mod 正文的公开简介。') : ''}
      ${fileEntry ? renderWorkingEntrySelect(ctx, 'replayable', '剧情重读', fileEntry.replayable, fileDisabled,
        [{ value: '', label: '按已读记录开放（默认）' }, { value: 'true', label: '允许重读' }, { value: 'false', label: '不开放重读' }], undefined, neo)
        : `<label class="editor-author-property">剧情重读
        <select ${binding('replayable')} data-value-input="boolean" data-entry-replay-policy${locked}>
          <option value=""${row.replayable === undefined ? ' selected' : ''}>按已读记录开放（默认）</option>
          <option value="true"${row.replayable === true ? ' selected' : ''}>允许重读</option>
          <option value="false"${row.replayable === false ? ' selected' : ''}>不开放重读</option>
        </select>
      </label>`}
      ${neo && fileEntry ? renderWorkingEntrySelect(ctx, 'travelToStartContext', '前往起始场景', fileEntry.travelToStartContext, fileDisabled, [{value:'',label:'沿用默认'}, {value:'true',label:'前往'}, {value:'false',label:'留在原处'}], undefined, neo) : ''}
    </section>
    <details class="story-editor-entry-section story-editor-advanced" data-editor-key="entry-author-fields">
      <summary>${tagField?'扩展数据':'标签与扩展数据'}</summary>
      ${fileEntry ? (tagField?'':fileText('tags', '标签 JSON')) + fileText('extra', '扩展数据 JSON') : `
      ${'tags' in row ? editor('tags', '标签') : ''}
      ${'extra' in row ? editor('extra', '扩展数据') : ''}
      ${authorFields.length ? `<label class="editor-author-property">添加字段<select data-authoring-field="${table}" data-authoring-index="${index}"${locked}><option value="">选择字段…</option>${authorFields.map(name => `<option value="${name}">${e(ENTRY_FIELD_SEEDS[name].label)}</option>`).join('')}</select></label>` : ''}`}
    </details>
    <div class="story-editor-entry-section editor-author-actions story-editor-actions--tools">
      <button type="button" class="mini-action mini-action--danger"${fileEntry ? ` data-working-entry-action="delete"${fileDisabled}`
        : ` data-value-action="remove" data-value-scope="$authoring" data-value-path="${e(JSON.stringify(base))}"${locked}`}>删除入口</button>
    </div>`;
  const rewardEffects = (type: 'first' | 'repeat', label: string) =>
    `<section class="story-editor-reward-simple" data-editor-key="reward:${type}"><h4>${label}</h4>${editorPath(['completionReward', type], row.completionReward?.[type], '效果列表')}</section>`;
  const rewardValue = fieldValue('conditionalRewards');
  const conditionalRewards = Array.isArray(rewardValue) ? rewardValue : [];
  const conditionalRows=conditionalRewards.map((outcome,outcomeIndex)=>{
    const path=['conditionalRewards',outcomeIndex] as (string|number)[];
    const stable=keyFor([...base,...path]);
    const attrs = fileEntry ? `data-value-scope="$working-entry" data-value-path="${e(JSON.stringify(path))}"`
      : `data-value-scope="$authoring" data-value-path="${e(JSON.stringify([...base, ...path]))}"`;
    const rewardLock = fileEntry ? fileDisabled : locked;
    return `<article class="story-editor-reward-row" data-editor-key="reward-outcome:${e(stable)}">
      <header class="story-editor-list-heading"><strong>条件奖励 ${outcomeIndex + 1}</strong>
        <div class="editor-author-actions story-editor-actions--tools">
          <button type="button" class="mini-action" data-value-action="up" ${attrs}${outcomeIndex === 0 || rewardLock ? ' disabled' : ''}>上移</button>
          <button type="button" class="mini-action" data-value-action="down" ${attrs}${outcomeIndex === conditionalRewards.length - 1 || rewardLock ? ' disabled' : ''}>下移</button>
          <button type="button" class="mini-action mini-action--danger" data-value-action="remove" ${attrs}${rewardLock}>删除</button>
        </div>
      </header>
      <div class="story-editor-entry-grid">
        ${editorPath([...path, 'condition'], outcome?.condition, '条件组')}
        ${editorPath([...path, 'effects'], outcome?.effects, '命中后发放的效果')}
      </div>
    </article>`;
  }).join('');
  const rewards = `
    <section class="story-editor-entry-section">
      <h3>完结奖励</h3>
      ${strategyControl}${outcomeErrors}
      <p class="editor-author-hint">首次与重复奖励始终提供。条件模式下，每条命中的规则都会发放效果。</p>
      ${working ? `<div class="story-editor-entry-grid">${(['first', 'repeat'] as const).map(type =>
        renderWorkingListButton(ctx, `completionReward.${type}`, type === 'first' ? '首次奖励' : '重复奖励', valueAt(fieldValue('completionReward'), [type]),
          Boolean(fileDisabled) || fieldValue('completionReward') !== undefined
          && (fieldValue('completionReward') === null || typeof fieldValue('completionReward') !== 'object' || Array.isArray(fieldValue('completionReward'))), Boolean(neo))).join('')}</div>`
        : row.completionReward ? `<div class="story-editor-entry-grid">${rewardEffects('first', '首次奖励')}${rewardEffects('repeat', '重复奖励')}</div>`
        : `<div class="editor-author-actions story-editor-actions--tools"><button type="button" class="mini-action" data-authoring-init-rewards${locked}>配置首次与重复奖励</button></div>`}
    </section>
    ${rewardStrategy === 'simple' ? '' : `<section class="story-editor-entry-section" aria-label="条件奖励表">
      <header class="story-editor-list-heading">
        <h3>条件奖励</h3>
        <div class="editor-author-actions story-editor-actions--tools"><button type="button" class="mini-action"${fileEntry ? ' data-value-action="add" data-value-scope="$working-entry" data-value-path="[&quot;conditionalRewards&quot;]"' + fileDisabled : ' data-authoring-add-condition-reward' + locked}>添加条件奖励</button></div>
      </header>
      ${conditionalRows || '<p class="editor-author-hint">尚无条件奖励规则。</p>'}
    </section>`}`;
  const detailKeys=['availableInits','triggerCondition','owner','interruptible','leaveArea','blocksInteraction','block','travelToStartContext','revealTriggers','branchGuards','reactions','followUps','kizuna'];
  const activationDetail=row.activation.kind==='random'?value('$authoring',[...base,'activation','weight'],row.activation.weight,'基础权重')+value('$authoring',[...base,'activation','repeatable'],row.activation.repeatable,'正式重复触发')+value('$authoring',[...base,'activation','cooldownFrames'],row.activation.cooldownFrames??0,'Entry 冷却帧数'):
    row.activation.kind==='affection'?value('$authoring',[...base,'activation','when'],row.activation.when,'好感等级或前置 Story')+value('$authoring',[...base,'activation','cooldownFrames'],row.activation.cooldownFrames??0,'Entry 冷却帧数'):'';
  const activationKind = valueAt(fileEntry, ['activation', 'kind']) ?? row.activation.kind;
  const applicableDetail=detailKeys.filter(key=>key!=='owner'&&(!neo||!['availableInits','travelToStartContext','reactions','followUps'].includes(key))&&(activationKind!=='active'||!['interruptible','leaveArea','blocksInteraction','block'].includes(key)));
  const addableDetail=applicableDetail.filter(key=>key!=='triggerCondition' && fieldValue(key) === undefined
    && (!fileEntry || isEntryOutcomeField([key])));
  const gateFields = applicableDetail.map(key => key === 'availableInits' && fileEntry ? renderWorkingEntryAvailability(ctx, fileEntry, fileDisabled)
    : key === 'triggerCondition' && working ? renderWorkingConditionField(ctx, key, '触发条件', working.triggerCondition,
      { readOnly: state.storageBlocked || !working.located || Boolean(neo && !neo.writable), pending: working.triggerConditionLocked })
    : key === 'triggerCondition' || fieldValue(key) !== undefined
    ? editor(key, ENTRY_FIELD_SEEDS[key]?.label ?? key) : '').join('');
  const pools = fileEntry ? renderWorkingPoolLinks(ctx, working?.pools ?? []) : (draft?.authoring?.passivePools ?? []).map((pool, poolIndex) => {
    const path = ['passivePools', poolIndex];
    const key = keyFor(path);
    const linked = pool.children.some(child => child.id === id);
    if (!linked && !poolTokens.has(key)) return '';
    return `<details class="story-editor-entry-pool" data-editor-key="entry-pool:${e(key)}">
      <summary>${e(pool.name ?? pool.id)}${linked ? '' : ' · 本次编辑，已解除关联'}</summary>
      ${value('$authoring', path, pool, pool.id)}
    </details>`;
  }).join('');
  const poolSection = `<section class="story-editor-entry-section"><header class="story-editor-list-heading"><h3>所在抽取池</h3>
    <div class="editor-author-actions story-editor-actions--tools"><button type="button" class="mini-action"${fileEntry ? ' data-working-pool-action="create"' : ' data-authoring-add="passivePools"'}${(fileEntry ? Boolean(fileDisabled) : Boolean(locked)) || activationKind !== 'random' ? ' disabled' : ''}>新增关联抽取池</button></div></header>
    ${pools || `<p class="editor-author-hint">${activationKind === 'random' ? '尚未关联抽取池。' : '随机抽取入口可加入抽取池。'}</p>`}</section>`;
  const outcomeGroup = (field: 'reactions' | 'followUps') => `<section class="story-editor-entry-section"><h3>${ENTRY_FIELD_SEEDS[field].label}</h3>${fieldValue(field) === undefined && fileEntry
    ? `<select data-working-entry-field="outcome-seed" aria-label="${ENTRY_FIELD_SEEDS[field].label}"${fileDisabled}><option value="">未配置</option><option value="${field}">添加${ENTRY_FIELD_SEEDS[field].label}</option></select>` : editor(field, ENTRY_FIELD_SEEDS[field].label)}</section>`;
  const organize = `<section class="story-editor-entry-section"><h3>故事归属</h3><p>${e(entryDirectorySummary(ctx,row,draft?.targetPackId))}</p><div class="editor-author-actions"><button type="button" class="mini-action" data-editor-directory="entry">${neo?.writable ? '选择目录' : '查看目录'}</button>${neo?.writable && draft?.authoring ? `<button type="button" class="mini-action" data-authoring-catalog="${table}" data-authoring-index="${index}">目录编排</button>` : ''}</div></section>
    ${fileEntry ? `<section class="story-editor-entry-section"><h3>适用范围</h3>${neo?.navi?`<div class="neo-fields">${neo.navi('availableInits','适用 Init','init',fileEntry.availableInits??[])}${tagField}</div>`:renderWorkingEntryAvailability(ctx,fileEntry,fileDisabled)}</section>` : ''}
    ${poolSection}`;
  const detail = `
    <section class="story-editor-entry-section">
      <h3>触发与限制</h3>${outcomeErrors}
      ${fileEntry ? '' : activationDetail}
      ${!fileEntry && (row.activation.kind === 'affection' || 'owner' in row) ? ownerField : ''}
      ${gateFields}
      <label class="editor-author-property">添加详细门控字段<select${fileEntry ? ' data-working-entry-field="outcome-seed"' + fileDisabled
        : ` data-authoring-field="${table}" data-authoring-index="${index}"${locked}`}><option value="">选择字段…</option>${addableDetail.map(key=>`<option value="${key}">${e(ENTRY_FIELD_SEEDS[key]?.label??key)}</option>`).join('')}${!fileEntry && row.activation.kind!=='affection'&&!( 'owner' in row)?'<option value="owner">归属角色</option>':''}</select></label>
    </section>
    ${neo ? '' : poolSection}`;
  const tab = !neo && state.entryEditorTab === 'organize' ? 'basic' : state.entryEditorTab ?? 'basic';
  const page = tab === 'rewards' ? rewards + (neo ? outcomeGroup('reactions') + outcomeGroup('followUps') : '') : tab === 'gates' ? detail : tab === 'organize' ? organize : basic + (neo && activationKind === 'random' ? poolSection : '');
  return `<div data-editor-key="entry-authoring:${e(fileEntry ? id : draft?.draftId ?? id)}"${fileEntry ? ` data-working-entry-id="${e(id)}"` : ''}><section class="story-editor-entry-page${neo ? ' neo-entry-fields' : ''}" data-editor-key="entry-page:${tab}" role="tabpanel">${page}</section></div>`;
}
export function renderStoryAuthoringEntryRelations(ctx: UIContext, state: StoryEditorState, draft: StoryDraft, fileLocated?: boolean): string {
  const e = ctx.escapeHtml;
  const related = draft.authoring;
  const entries = storyEntries(state, ctx.game.registry.storyEntries);
  const tables = [['activeStories','主动 Entry','active','activeStories'],['passiveStories','随机 Entry','random','passiveStories'],['passiveStories','好感／角色阶段 Entry','affection','affection']] as const;
  const rows = tables.map(([table,label,kind,action]) => `<div class="story-editor-list-heading"><h3>${label}</h3><button type="button" class="mini-action" ${fileLocated === undefined ? `data-authoring-add="${action}"` : `data-working-entry-create="${kind}"`} data-editor-key="authoring-add:${kind}"${state.storageBlocked || (fileLocated === undefined ? Boolean(state.readOnlyReason) : !fileLocated) ? ' disabled' : ''}>新增${label}</button></div>${(related?.[table] ?? []).filter(row=>row.activation.kind===kind).map(row =>
    renderStoryEditorTarget(ctx, 'entry', row.id, row.openingTitle || draft.document.name, true, {
      relation: { key: `entry:${table}:${row.id}`, detail: entryDirectorySummary(ctx, row, draft.targetPackId), showType: false },
      gradient: entries.get(row.id)?.cardGradient, entryType: storyEntryType(row),
    })).join('')}`).join('');
  return `<section class="story-editor-authoring" data-editor-key="story-authoring-relations:${e(draft.draftId)}"><h3>关联 Entry</h3><p class="editor-author-hint">创建 Entry，或选择现有 Entry 继续编辑。</p>${rows}</section>`;
}
export function renderStoryPreviewEntrySelect(ctx: UIContext, state: StoryEditorState, draft: StoryDraft): string {
  const e = ctx.escapeHtml;
  const { entries, entryId } = storyPreviewEntries(state, draft, ctx.game.registry.storyEntries);
  if (!entries.length) return '';
  return `<label class="editor-author-property">试播入口<select data-editor-key="preview-entry:${e(draft.draftId)}" data-authoring-preview-entry><option value=""${entryId === '' ? ' selected' : ''}>直接试播正文</option>${entries.map(entry => `<option value="${e(entry.id)}"${entry.id === entryId ? ' selected' : ''}>${e(entry.openingTitle || draft.document.name || entry.id)}</option>`).join('')}</select></label>`;
}

export function renderStoryAuthoringTools(ctx: UIContext, state: StoryEditorState, draft: StoryDraft): string {
  const preview = previewCommand(state, false, false);
  const e = ctx.escapeHtml; const locked = (state.storageBlocked || Boolean(state.readOnlyReason)) ? ' disabled' : '';
  const fileCopyAvailable = Boolean(draft.targetPackId && storyEditingMods(ctx.game)
    .some(pack => (pack.packRecordId ?? pack.id) === draft.targetPackId));
  const copyLocked = state.storageBlocked || Boolean(state.readOnlyReason && !fileCopyAvailable)
    ? ' disabled' : '';
  const advanced = editorLayout.state.mode === 'advanced';
  const value = authoringValueRenderer(ctx,state,draft);
  const catalog = (ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>).getPackCatalog?.();
  const targets = (catalog?.entries ?? []).filter(x => x.editingMode === 'editing');
  const targetPackId = draft.targetPackId ?? state.targetPackId;
  const { entries, entryId } = storyPreviewEntries(state, draft, ctx.game.registry.storyEntries);
  const previewEntry = entries.find(entry => entry.id === entryId);
  return `<section class="story-editor-authoring" data-editor-key="story-authoring:${e(draft.draftId)}">
    ${advanced ? '' : `<section class="story-editor-tool-section">
      <h3>试播</h3>
      <div class="editor-author-actions story-editor-actions--tools">
        ${renderStoryPreviewEntrySelect(ctx, state, draft)}
        <button type="button" class="mini-action" data-authoring-action="preview" data-editor-key="tools-preview"${preview.disabledReason ? ` disabled title="${e(preview.disabledReason)}"` : ''}>试播</button>
      </div>
      ${previewEntry ? renderStoryIdentityInline(ctx, 'entry', previewEntry.openingTitle || draft.document.name || previewEntry.id, previewEntry.id) : ''}
      <p class="editor-author-hint">${entryId ? '使用所选入口试播，会检查入口资格与重读分支条件。' : '从当前正文开始。'} 试播决定只在本次播放中生效。</p>
    </section>`}
    <section class="story-editor-tool-section">
      <h3>检查与应用</h3>
      <div class="editor-author-actions story-editor-actions--tools">
        ${advanced ? '' : `<button type="button" class="mini-action" data-authoring-action="check"${locked}>检查内容</button>`}
        <button type="button" class="mini-action" data-authoring-action="apply"${locked || (state.canApplySource === false ? ' disabled' : '')}>应用正文与关联内容</button>
      </div>
    </section>
    <section class="story-editor-tool-section">
      <h3>数据包</h3>
      <div class="editor-author-actions story-editor-actions--tools">
        ${state.sourceOptions ? `<p class="editor-author-hint">${e(draft.packSource?.label ?? '请打开内容所属的编辑态包。')}</p>` : `<label class="editor-author-property">目标数据包<select data-authoring-target${locked}><option value="">${targets.length ? '选择编辑态数据包' : '请先在包管理创建编辑副本'}</option>${targets.map(target=>`<option value="${e(target.packRecordId ?? target.id)}"${(target.packRecordId ?? target.id)===targetPackId?' selected':''}>${e(target.name)} · ${e(target.modName)}</option>`).join('')}</select></label>`}
        ${advanced && state.sourceOptions ? '' : `<button type="button" class="mini-action" data-authoring-action="pack"${locked}>保存到编辑态包</button>`}
      </div>
      <p class="editor-author-hint">修改在重新载入目标包后生效。新内容 ID 使用目标包命名空间。</p>
    </section>
    <section class="story-editor-tool-section">
      <h3>文档身份</h3>
      <div class="editor-author-actions story-editor-actions--tools">
        <label class="editor-author-property">新 Story ID<input data-editor-key="copy-story-id" data-authoring-copy-id value="${e(state.copyStoryId ?? '')}" placeholder="mod:story:name"${copyLocked}></label>
        <button type="button" class="mini-action" data-authoring-copy${copyLocked}>另存为副本</button>
      </div>
      <p class="editor-author-hint">副本保留正文，入口需要重新配置。</p>
    </section>
    <section class="story-editor-tool-section">
      <h3>文档扩展</h3>
      ${value('$document', ['extra'], draft.document.extra, '扩展数据')}
    </section>
  </section>`;
}
