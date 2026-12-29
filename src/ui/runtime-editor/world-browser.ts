import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { RuntimeWorkbenchPort,RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import { requireContentPolicy } from '../../data-services/authoring/content-policy';
import { projectRecord } from '../../data-services/datapack/project-source';
import type { UIContext } from '../runtime/context';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { neoLine, neoSelectControl, neoValue } from '../components/shared/neo-controls';
import { switchTabs } from '../components/shared/switch-tabs';
import { renderNeoAuthorRelations } from '../workspace/neo-author-relations';
import { neoWorldAmountRows } from '../workspace/neo-world-service-rows';
import { renderNeoWorldDefaults, type WorldNeoDefaultsPort } from './neo-world-defaults';
import {neoAreaReferenceChoices,renderNeoAreaTopology} from './neo-world-area';
import type { AuthorFileVersionTarget,AuthorFileView } from '../workspace/author-file-versions';
import { authorConflictControls } from '../workspace/author-save-conflicts';
import { renderAuthorSemanticReference } from '../workspace/author-semantic-reference';
import { AuthorViewSave,authorViewSaveLabel,readAuthorViewSaveState } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';
import { editorExplorerKindFilter,type EditorExplorerDescription } from '../workspace/editor-explorer-column';
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import { chooseEditorExplorerPosition,indexEditorExplorer } from '../workspace/editor-explorer-nodes';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import { renderEditorReviewFields,renderEditorReviewSection } from '../workspace/editor-review';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { editorLayout } from '../workspace/editor-workspace';
import { createEditorWorkspaceColumn } from '../workspace/editor-workspace-frame';
import { workingDefinitionButton } from '../workspace/pack-working-definitions';
import { runtimePackAvailable,runtimeWorldPack } from '../workspace/runtime-pack-source';
import { renderWorkingListButton } from '../workspace/working-list-controls';
import type { WorkspaceColumnSpec } from '../workspace/workspace-frame-contracts';
import { renderTagList } from './collections';
import { runtimeEditorFieldViews, type RuntimeEditorFieldView } from './form';
import {neoSpotAreaChoices} from './neo-world-spot';
import {visualReferenceTable} from '../workspace/entity-document';
import { renderAreaInformation,renderAreaReference,renderAreaTopology } from './working-area';
import { renderWorkingSpotFunctions,renderWorkingSpotFunctionDetail,renderWorkingSpotPools } from './working-spot-functions';
import { renderWorkingSpotPayments } from './working-spot-payments';
import { renderInitStartStory,renderWorkingRevealList } from './working-world-reveal';
import type { WorldAuthoringSource } from './world-authoring-source';
import { bindWorldEditor } from "./world-browser-bindings";
import { resolveWorldSummary,summarizeWorldDeclaration,worldEntityKey,worldExplorerNodes,type WorldBrowseInstance,type WorldEntityRef,type WorldSummary } from './world-browser-provider';
import { acceptedWorldViewEdits,mountedWorldSaves,worldDefaultIds,worldDefaults,worldFieldValue,worldSaveButtonLabel,worldTables,worldTagInputs,worldWorkingFields,worldWorkingLists,type WorldFields } from "./world-edit-model";
import type { OpenDeviceQuery,OpenWorldAction,OpenWorldCondition,OpenWorldList } from "./world-edit-ports";
export { resolveWorldResourceRequest,worldEntityKey,type WorldBrowseInstance,type WorldBrowseInstanceState,type WorldEntityRef,type WorldProviderState } from './world-browser-provider';
export type WorldBrowserSession = WorldBrowseInstance;

const worldColumns = {
  detail: { slot: 'center', key: 'editor-content', title: '内容摘要' },
  review: { slot: 'right', key: 'editor-inspector', title: '便捷信息' },
} as const;
export function worldSourceKey(ctx: UIContext, ref: WorldEntityRef, packRecordId?: string): string | undefined {
  if (packRecordId) return `pack:${packRecordId}`;
  const packId = runtimeWorldPack(ctx, ref);
  return packId ? `pack:${packId}` : undefined;
}

type WorldVersionReference = (tables: readonly string[], id: string) => string;

export function renderWorldDetail(ctx: UIContext, summary?: WorldSummary, sourceKey?: string, reference?: WorldVersionReference, navigation?: WorldVersionReference,showChildren=true,readOnlyRuntime=false): string {
  const e = ctx.escapeHtml;
  if (!summary) return '<p>从左侧目录选择世界内容。</p>';
  const link = (ref: WorldEntityRef, name: string) => {
    if (reference || navigation) return (reference ?? navigation)!([worldTables[ref.kind]], ref.id);
    const exactSource=worldSourceKey(ctx,ref);
    if(readOnlyRuntime&&sourceKey!==exactSource)return `<code>${e(ref.id)}</code> <small>不属于此运行来源</small>`;
    const source = sourceKey ?? exactSource;
    return `<button type="button" class="mini-action" data-editor-resource-origin="instance-link" data-editor-resource-provider="world" data-editor-resource-kind="${ref.kind}" data-editor-resource-id="${e(ref.id)}" data-editor-resource-key="${e(worldEntityKey(ref))}"${source ? ` data-editor-resource-source="${e(source)}"` : ''}>${e(name)}</button>`;
  };
  const fields = [
    { label: '类型', content: summary.kindLabel },
    { label: 'ID', content: `<code>${e(summary.ref.id)}</code>` },
    ...(summary.parent ? [{ label: summary.ref.kind === 'area' ? '所属 Init' : '所属 Area', content: link(summary.parent.ref, summary.parent.label) }] : []),
  ];
  return `<h3>${e(summary.title)}</h3>${renderEditorReviewFields(ctx, '内容摘要', fields)}
    <p>${e(summary.description)}</p>
    ${showChildren && (summary.children.length || summary.ref.kind !== 'spot') ? renderEditorReviewSection(ctx, 'world-children', summary.ref.kind === 'init' ? '所属 Area' : '所属 Spot',
      summary.children.length ? `<ul>${summary.children.map(item => `<li>${link(item.ref, item.label)}</li>`).join('')}</ul>` : '',
      reference ? '此版本仅记录本条声明，明确指定的默认内容见下方。' : readOnlyRuntime?'当前运行来源无同源条目。':'暂无条目。') : ''}`;
}

export function describeWorldExplorer(ctx: UIContext, state: EditorExplorerStateSnapshot, active?: { resourceKey: string; sourceKey?: string },
  recovery: readonly EditorExplorerNode[] = [], authoringSources: readonly WorldAuthoringSource[] = []): EditorExplorerDescription {
  const positions = [...worldExplorerNodes(ctx.game.registry, ref => worldSourceKey(ctx, ref), authoringSources), ...recovery];
  const reveal = state.reveal;
  const revealPlacementKey = reveal && chooseEditorExplorerPosition(indexEditorExplorer(positions).candidates(reveal.resourceKey, reveal.sourceKey),
    reveal.placementKey ?? state.selectedPlacementKey)?.placementKey;
  return { title: '世界目录', leaveAction: 'data-world-editor-leave', panes: [{
      key: 'world-directory', title: '世界目录', scrollKey: 'world-tree', listKey: 'world-tree-list',
      search: { channel: 'default', label: '搜索世界内容', className: 'editor-explorer-search',
        attributes: 'data-editor-key="world-search"' },
      filters: { id: 'world-explorer-filters', defaultOpen: true, facets: [editorExplorerKindFilter(['init', 'area', 'spot'])] },
      tools: `<button type="button" class="mini-action" data-editor-workspace-action="locate-world"${active ? '' : ' disabled'}>定位当前世界资源</button>`,
      navigationAttribute: 'data-world-tree',
      tree: { positions, options: {
        expandedOverrides: state.expandedOverrides, searchExpandedOverrides: state.searchExpandedOverrides,
        selectedPlacementKey: state.selectedPlacementKey, activeResourceKey: active?.resourceKey, activeSourceKey: active?.sourceKey, revealPlacementKey,
      }, emptyMessage: '当前没有世界内容。', noMatchMessage: '没有匹配的世界内容。' },
  }] };
}

/** Reopening the same document may refresh its provider state, but it must not discard an accepted save receipt. */
export function reuseWorldBrowseState(previous:WorldBrowserSession['state'],requested:WorldBrowserSession['state']):WorldBrowserSession['state']{
  const old=previous.provider,next=requested.provider;
  if(old.recovery||next.recovery||old.packRecordId!==next.packRecordId||old.sourceKey!==next.sourceKey||
    !old.target||!next.target||worldEntityKey(old.target)!==worldEntityKey(next.target))return requested;
  const state={...requested,inspector:previous.inspector};
  const accepted=acceptedWorldViewEdits.get(previous);
  if(accepted&&accepted.recordId===next.packRecordId)acceptedWorldViewEdits.set(state,accepted);
  return state;
}

export function worldWorkingClosePlan(session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort): AuthorWorkbenchClosePlan | undefined {
  const working = worldWorkingFields(session, copies);
  if (!copies || !working || !copies.isDirty(working.copy.recordId)) return;
  const copy = acceptedWorldViewEdits.get(session.state);
  if (!copy || copy.recordId !== working.copy.recordId || (copies.savedRevision(copy.recordId) ?? -1) >= copy.revision) return;
  const saves = new AuthorViewSave(copies);
  return { localInput:false, cancelWait: () => saves.dispose(), save(observer) {
    const kind = saves.state(copy).kind;
    const scope = { ...observer, current: () => observer.current() && copies.get(copy.recordId) === copy };
    return kind === 'failed' || kind === 'checking' ? saves.retry(copy, scope) : saves.save(copy, scope);
  } };
}

function worldVersionReference(ctx: UIContext, view?: AuthorFileView): WorldVersionReference {
  return (tables, id) => id ? renderAuthorSemanticReference(ctx, view, tables, id) : '未设置';
}

function renderWorldDefaults(ctx: UIContext, working: WorldFields, reference?: WorldVersionReference, navigation?: WorldVersionReference): string {
  if (!working.defaults) return '';
  const e = ctx.escapeHtml;
  const { field, table, parent, label } = working.defaults;
  const ids = worldDefaultIds(working);
  if (!ids) return `<p role="status">${label}无法读取，请用「编辑定义字段」检查对应输入。</p>`;
  if (reference) return `<fieldset data-editor-key="ias-list:${field}"><legend>${label}</legend><ul>${ids.map(id =>
    `<li>${reference([table], id)}</li>`).join('')}</ul></fieldset>`;
  const options = new Map<string, string>();
  const applied = table === 'areas' ? ctx.game.registry.areas : ctx.game.registry.spots;
  for (const item of applied.values()) {
    const ref = { kind: table === 'areas' ? 'area' as const : 'spot' as const, id: item.id };
    if (runtimeWorldPack(ctx, ref) === working.copy?.recordId) continue;
    if ((parent === 'initId' ? 'initId' in item && item.initId : 'areaId' in item && item.areaId) === working.value.id) {
      options.set(item.id, item.name || item.id);
    }
  }
  for (const row of working.children) {
    if (row.value[parent] === working.value.id) options.set(row.id, typeof row.value.name === 'string' ? row.value.name : row.id);
    else options.delete(row.id);
  }
  const available = [...options].filter(([id]) => !ids.includes(id));
  return `<fieldset data-editor-key="ias-list:${field}"><legend>${label}</legend>
    ${ids.length ? `<ul>${ids.map((id, index) => `<li data-editor-key="ias-list:${field}:${index}">${navigation ? navigation([table],id) : e(options.get(id) ?? id)}
      <button type="button" class="mini-action" data-ias-move-default="up" data-ias-default-index="${index}" data-ias-default-id="${e(id)}"${index ? '' : ' disabled'}>上移</button>
      <button type="button" class="mini-action" data-ias-move-default="down" data-ias-default-index="${index}" data-ias-default-id="${e(id)}"${index + 1 < ids.length ? '' : ' disabled'}>下移</button>
      <button type="button" class="mini-action" data-ias-remove-default="${index}" data-ias-default-id="${e(id)}" aria-label="移除 ${e(options.get(id) ?? id)}">移除</button></li>`).join('')}</ul>` : ''}
    ${available.length ? `<label>添加${label}<select data-ias-add-default data-editor-key="ias-add:${field}">
      <option value="">选择…</option>${available.map(([id, name]) => `<option value="${e(id)}">${e(name)}</option>`).join('')}</select></label>` : ''}
  </fieldset>`;
}

export function worldFileVersionTarget(ctx: UIContext, session: WorldBrowserSession,
  runtime?: RuntimeWorkbenchPort): AuthorFileVersionTarget | undefined {
  if (!runtime) return;
  const working = worldWorkingFields(session, runtime.workingCopies);
  if (!working) return;
  const owner = session.state.provider;
  const query = ctx.game as Partial<PackCatalogReadModel>;
  const revision = query.getRunningPackRevision?.();
  const same = () => session.state.provider === owner && runtimePackAvailable(query, working.copy.recordId, revision);
  const mod = query.getRunningPackSources?.().find(pack => pack.packRecordId === working.copy.recordId)?.modName
    ?? query.getPackRecord?.(working.copy.recordId)?.manifest.modName ?? working.copy.entityFileMod;
  const contentId = contentIdForDeclaration(mod, { table: working.table, key: owner.target?.id, value: working.value });
  if (!contentId) return;
  return { runtime, copy: working.copy, path: working.path, isCurrent: same, contentId, contentValue: working.value,
    onChanged: next => { if (same()) acceptedWorldViewEdits.set(session.state, next); } };
}


type WorldFieldSection='all'|'center'|'properties';
const splitWorldPage=(session:WorldBrowserSession)=>editorLayout.state.neo&&!session.state.provider.recovery&&Boolean(session.state.provider.target);

function renderWorldWorkingFields(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort, navigation?: WorldVersionReference, view?:AuthorFileView,neo=false,section:WorldFieldSection='all'): string {
  const { target, packRecordId } = session.state.provider;
  if (!target || !packRecordId || !copies?.owns(packRecordId)) return '';
  const working = worldWorkingFields(session, copies);
  if (!working) return '<p role="status">无法定位工作文件中的定义，请在文件编辑器中检查。</p>';
  const e = ctx.escapeHtml;
  const save = mountedWorldSaves.get(session.state)?.state(working.copy) ?? readAuthorViewSaveState(copies, working.copy);
  return (section==='properties'?'':`<p role="status" data-ias-save-status>${e(authorViewSaveLabel(save))}</p>
    <button type="button" class="mini-action" data-ias-save-action${save.kind === 'conflict' ? ' disabled' : ''}>${worldSaveButtonLabel(save)}</button>`)
    + renderWorldDeclarationFields(ctx, session.id, working, `<div class="editor-author-actions">
      <button type="button" class="mini-action" data-working-init-action="create">新增 ${working.table === 'inits' ? 'Init' : working.table === 'areas' ? 'Area' : 'Spot'}</button>
      ${working.copy.entityFileMod && working.table !== 'spots' ? `<button type="button" class="mini-action" data-working-init-action="create-child">新增 ${working.table === 'inits' ? 'Area' : 'Spot'}</button>` : ''}
      <button type="button" class="mini-action mini-action--danger" data-working-init-action="remove">删除 ${working.table === 'inits' ? 'Init' : working.table === 'areas' ? 'Area' : 'Spot'}</button></div>`,undefined,navigation,view,neo,section);
}

function renderWorldDeclarationFields(ctx: UIContext, sessionId: string, working: WorldFields, editingTools = '',
  reference?: WorldVersionReference,navigation?:WorldVersionReference,view?:AuthorFileView,neo=false,section:WorldFieldSection='all'): string {
  const e = ctx.escapeHtml;
  const scope=neo&&working.copy?{index:ctx.authoringProjectIndex,owner:working.copy.recordId}:undefined;
  if(section==='center')return (working.table==='spots'?renderWorkingSpotFunctions(ctx,worldFieldValue(working,'functionalities'),worldFieldValue(working,'gachaPools'),Boolean(working.hasPending('functionalities')),reference,navigation,neo,scope):renderNeoWorldDefaults(ctx,working,view,Boolean(reference)))+editingTools;
  const policy = requireContentPolicy(working.table);
  const tags = worldTagInputs(working);
  const tagForm = tags ? renderTagList(ctx, tags) + (working.hasPending('tags')
    ? '<p role="status">工作稿已保留标签原文，请补齐每一级路径或移除未完成的标签。</p>' : '')
    : '<p role="status">标签无法读取，请在「编辑定义字段」检查标签数组。</p>';
  const nested = (markup: string) => reference && markup
    ? `<fieldset style="border:0;margin:0;padding:0;min-width:0">${markup.replace(/<(button|input|select|textarea)\b[^>]*>/g,tag=>tag.includes('data-nc-readonly=')||/\bdisabled\b/.test(tag)?tag:tag.slice(0,-1)+' disabled>')}</fieldset>` : markup;
  // These references edit author declarations, never the installed projection.
  const authoredVisualFields: RuntimeEditorFieldView[] = ['themeId','coverPicId','iconPicId',...(neo&&working.table==='spots'?['colorGroupId']:[])].flatMap(key => {
    const table = visualReferenceTable(working.table,key);
    if (!table) return [];
    const label = key === 'themeId' ? '主题声明' : key === 'coverPicId' ? '封面图片' : key==='colorGroupId'?'默认色组':'图标图片';
    const index = ctx.authoringProjectIndex;
    const owner = working.copy?.recordId;
    const candidates = index?.candidates(table) ?? [];
    const options = [...new Map(candidates.flatMap(row => {
      const id = row.declaration.key;
      if (!id || owner && index?.resolveReference(owner,[table],id).kind !== 'unique') return [];
      return [[id,{value:id,label:row.declaration.name || id}] as const];
    })).values()];
    return [{key,label,control:'select' as const,value:typeof working.value[key]==='string'?working.value[key] as string:'',required:false,locked:Boolean(reference),options,hint:null}];
  });
  const fileView=view;
  return [...runtimeEditorFieldViews(ctx, policy, working.value, { referenceOptions: !reference }),...authoredVisualFields].filter(view => view.key !== 'idName').map(view => {
    const retained = working.hasPending(view.key);
    const key = e(view.key);
    const value = retained?.raw ?? view.value;
    const attr = `data-ias-working-field="${key}" data-editor-key="ias:${key}"`;
    let control: string;
    const table = view.key === 'startStoryId' ? ['stories', 'activeStories'] : view.key === 'initId' ? ['inits']
        : view.key === 'areaId' ? ['areas'] : view.key === 'navigationMapId' ? ['areaMaps'] : visualReferenceTable(working.table,view.key) ? [visualReferenceTable(working.table,view.key)!] : undefined;
    if (reference && view.control !== 'checkbox') {
      if (table && value) return neo?neoLine(ctx,key,view.label,'locked',reference(table,value),undefined,true):`<div data-editor-key="ias-row:${key}"><span>${e(view.label)}</span> ${reference(table, value)}</div>`;
      control = view.key === 'description' ? `<textarea ${attr} readonly>${e(value)}</textarea>`
        : `<input ${attr} readonly${view.control === 'number' ? ' inputmode="numeric"' : ''} value="${e(value)}">`;
    } else if (working.table === 'inits' && view.key === 'startStoryId') {
      if(neo&&working.copy){
        const ids=new Set(['stories','activeStories'].flatMap(table=>(ctx.authoringProjectIndex?.candidates(table)??[]).map(row=>row.declaration.key)).filter((id):id is string=>!!id));
        const opts=[{id:'',label:'未设置'},...[...ids].flatMap(id=>{const found=fileView?.semanticReference?.resolve(['stories','activeStories'],id);return found?.kind==='one'?[{id,label:found.label||id}]:[];})];
        control=neoSelectControl(ctx,attr,value,opts,{missingReference:true,missingLabel:value+'（来源未解析）'});
      }else control = renderInitStartStory(ctx, attr, value);
    } else if (working.table === 'areas' && (view.key === 'initId' || view.key === 'navigationMapId')) {
      if(neo&&working.copy){
        const options=neoAreaReferenceChoices(ctx.authoringProjectIndex,working.copy.recordId,working.value,view.key)
          .map(option=>({id:option.value,label:option.label,disabled:option.disabled}));
        if(view.key==='navigationMapId')options.unshift({id:'',label:'未设置',disabled:false});
        control=neoSelectControl(ctx,attr,value,options,{missingReference:true,missingLabel:value+'（来源或范围无效）'});
      }else control = renderAreaReference(ctx, attr, value, view.key === 'initId' ? 'init' : 'areaMap', view.key === 'navigationMapId');
    } else if(neo&&working.table==='spots'&&view.key==='areaId'&&working.copy){
      const options=neoSpotAreaChoices(ctx.authoringProjectIndex,working.copy.recordId,working.value).map(option=>({id:option.value,label:option.label,disabled:option.disabled}));
      control=neoSelectControl(ctx,attr,value,options,{missingReference:true,missingLabel:value+'（来源未解析）'});
    } else if (visualReferenceTable(working.table,view.key)) {
      const options = [...new Map([...view.options, ...(value&&!view.options.some(option=>option.value===value)?[{value,label:value}]:[])].map(option=>[option.value,option])).values()];
      control = `<select ${attr}><option value="">未引用</option>${options.map(option=>`<option value="${e(option.value)}"${option.value===value?' selected':''}>${e(option.label)}</option>`).join('')}</select>`;
    } else if (view.control === 'checkbox') {
      const invalid = ['', 'true', 'false'].includes(value) ? '' : `<option value="${e(value)}" selected disabled>${e(value)}</option>`;
      control = `<select ${attr}${reference ? ' disabled' : ''}>${[['', '默认'], ['true', '是'], ['false', '否']].map(([option, label]) =>
        `<option value="${option}"${value === option ? ' selected' : ''}>${label}</option>`).join('')}${invalid}</select>`;
    } else if (view.key === 'description') {
      control = `<textarea ${attr}>${e(value)}</textarea>`;
    } else {
      const listId = `ias-${sessionId.replace(/[^a-z0-9_-]/gi, '-')}-${key}`;
      const list = view.options.length ? ` list="${e(listId)}"` : '';
      control = `<input ${attr}${list}${view.control === 'number' ? ' inputmode="numeric"' : ''} value="${e(value)}">`;
      if (list) control += `<datalist id="${e(listId)}">${view.options.map(option =>
        `<option value="${e(option.value)}" label="${e(option.label)}"></option>`).join('')}</datalist>`;
    }
    const nav=navigation&&table&&view.value?navigation(table,view.value):'';
    return (neo?neoLine(ctx,key,view.label,reference?'locked':'edit',control+nav,undefined,!!nav):`<label data-editor-key="ias-row:${key}">${e(view.label)}${control}</label>`+nav)+`${
      retained ? `<p role="status" data-editor-key="ias-error:${key}">工作稿已保留输入，请修正后返回游戏。</p>` : ''}`;
  }).join('') + (section==='properties'?'':neo?renderNeoWorldDefaults(ctx,working,view,Boolean(reference)):renderWorldDefaults(ctx, working, reference,navigation)) + nested(tagForm)
    + nested(working.table === 'spots' ? renderWorkingSpotPayments(ctx, worldFieldValue(working, 'purchaseOptions'),
      worldFieldValue(working, 'levelUpgrades'), worldFieldValue(working, 'maxLevel'), Boolean(working.hasPending('purchaseOptions') || working.hasPending('levelUpgrades')), Boolean(reference),neo) : '')
    + nested((working.table === 'inits' ? worldWorkingLists(working) : []).map(list => `<div data-editor-key="ias-list:${e(JSON.stringify(list.path))}">${neo&&list.kind==='resource-amount'?neoWorldAmountRows(ctx,list.value,'resource-amount',list.label,reference?undefined:{label:'编辑',attrs:`data-working-list="${e(JSON.stringify(list.path))}"`}):renderWorkingListButton(ctx, JSON.stringify(list.path),
      list.label, list.value, list.kind !== 'resource-amount' && Boolean(working.hasPending(String(list.path[0]))))}
      ${list.pending ? '<span role="status">工作稿已保留输入原文，请修正后返回游戏。</span>' : ''}</div>`).join(''))
    + nested(working.table === 'inits' || working.table === 'spots' ? renderWorkingRevealList(ctx, worldFieldValue(working, 'revealTriggers'), Boolean(working.hasPending('revealTriggers')), working.table === 'inits' ? 'world.reveal' : 'spot.reveal', Boolean(reference)) : '')
    + (section!=='properties'&&working.table === 'spots' ? renderWorkingSpotFunctions(ctx, worldFieldValue(working, 'functionalities'),
      worldFieldValue(working, 'gachaPools'), Boolean(working.hasPending('functionalities')), reference,navigation,neo,scope) : '')
    + (section==='properties'&&working.table==='spots'?renderWorkingSpotPools(ctx,worldFieldValue(working,'gachaPools'),reference,navigation,scope):'')
    + (section==='properties'?'':editingTools)
    + (working.table === 'areas' ? (neo?renderNeoAreaTopology(ctx,working,fileView,Boolean(reference)):renderAreaTopology(ctx, working.value, reference,navigation))
      + nested(renderAreaInformation(ctx, worldFieldValue(working, 'reveal'), worldFieldValue(working, 'onVisitReveal'), Boolean(working.hasPending('reveal')), Boolean(reference))) : '')
    + nested(working.table === 'areas' ? renderConditionField(ctx, 'enterCondition', '进入条件', working.value.enterCondition,
      { purpose:'area.enter', optional: true, readOnly:Boolean(reference), pending: Boolean(working.hasPending('enterCondition')) }) : '')
    + (section==='properties'?'<div class="neo-fields">'+['theme','enterEffects','triggers','presentation'].filter(key=>working.value[key]!==undefined).map(key=>neoValue(ctx,key,key,Array.isArray(working.value[key])?String((working.value[key] as unknown[]).length)+' 项 · 保留原声明':'已有声明 · 请使用定义字段或原编辑入口','reference')).join('')+'</div>'
      :`<details data-editor-key="ias-source-file"><summary>完整声明</summary><code>${e(working.path)}</code><pre>${e(JSON.stringify(working.value, null, 2))}</pre></details>`);
}

function runtimeWorldPreview(ctx:UIContext,session:WorldBrowserSession,copies?:RuntimeWorkingCopyPort,view?:AuthorFileView){
  const {target,packRecordId,recovery}=session.state.provider;
  if(!target||!packRecordId||recovery||view?.historical||view?.declaration||copies?.owns(packRecordId)||
    !runtimePackAvailable(ctx.game as Partial<PackCatalogReadModel>,packRecordId)||runtimeWorldPack(ctx,target)!==packRecordId)return;
  const summary=resolveWorldSummary(ctx.game.registry,target);
  if(!summary)return;
  const query=ctx.game as Partial<PackCatalogReadModel>;
  const source=query.getRunningPackSources?.().find(row=>row.packRecordId===packRecordId);
  return {summary:{...summary,children:summary.children.filter(child=>runtimeWorldPack(ctx,child.ref)===packRecordId),
    parent:summary.parent&&{...summary.parent,label:runtimeWorldPack(ctx,summary.parent.ref)===packRecordId?summary.parent.label:summary.parent.ref.id}},
    label:(source?source.modName+' @ '+source.version+' · ': '')+packRecordId};
}

export function renderWorldSessionDetail(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  authoringSource?: WorldAuthoringSource, view?: AuthorFileView): string {
  const e = ctx.escapeHtml;
  const { target, packRecordId, recovery } = session.state.provider;
  const declaration = view?.declaration;
  const readOnly = declaration !== undefined && declaration.mode !== 'current';
  const neo=editorLayout.state.neo&&!recovery;
  const section=splitWorldPage(session)?'center':'all';
  if (recovery) {
    const e = ctx.escapeHtml;
    const { resource, sourceKey } = recovery;
    return `<h3>${e(session.presentation.title)}</h3><p>此草稿由旧 Runtime 编辑会话保管。</p>
      <button type="button" class="mini-action" data-editor-resource-origin="instance-link" data-editor-resource-provider="runtime-draft"
        data-editor-resource-id="${e(resource.id)}" data-editor-resource-kind="${e(resource.kind)}"
        data-editor-resource-key="${e(resource.resourceKey)}" data-editor-resource-source="${e(sourceKey ?? '')}">打开旧编辑会话</button>`;
  }
  if (packRecordId && !runtimePackAvailable(ctx.game as Partial<PackCatalogReadModel>, packRecordId)) {
    return '<p role="status">此数据包当前不可用。可在数据包管理中继续处理其工作文件。</p>';
  }
  const hasWorkingCopy = Boolean(packRecordId && copies?.owns(packRecordId));
  if(neo&&!hasWorkingCopy&&!readOnly&&!view?.historical){
    const runtime=runtimeWorldPreview(ctx,session,copies,view);
    if(runtime)return '<p role="status" data-world-runtime-readonly>当前运行来源 · 只读 · '+e(runtime.label)+'</p><p class="editor-author-hint">所属列表仅显示此运行来源的条目。</p>'+
      renderWorldDetail(ctx,runtime.summary,'pack:'+packRecordId,undefined,undefined,true,true);
    return '<p role="status">当前声明的指定运行来源不可用。</p>';
  }
  const catalog = hasWorkingCopy ? authoringSource?.catalog : ctx.game.registry;
  let summary: WorldSummary | undefined;
  let fields = '';
  const reference = readOnly ? worldVersionReference(ctx, view) : undefined;
  const navigation = !readOnly && view?.semanticReference ? (tables:readonly string[],id:string)=>renderAuthorSemanticReference(ctx,view,tables,id,true) : undefined;
  if (target && declaration && readOnly) {
    const table = worldTables[target.kind];
    const value = projectRecord(declaration.value);
    if (declaration.unavailable || declaration.key.type !== table || declaration.key.id !== target.id
      || declaration.source?.recordId !== packRecordId || value?.id !== target.id || !declaration.source) {
      return `<p role="status">${e(declaration.unavailable?.message ?? '无法读取这条世界声明的所选版本。')}</p>`;
    }
    const defaults = table === 'spots' ? undefined : worldDefaults[table];
    const working: WorldFields = { table, path: declaration.source.path, value: { ...value, id: target.id },
      defaults, children: [], hasPending: () => undefined };
    summary = summarizeWorldDeclaration(target, value, []);
    fields = renderWorldDeclarationFields(ctx, session.id, working, '', reference,undefined,view,neo,section);
  } else if (target) {
    summary = catalog && (hasWorkingCopy || !packRecordId || runtimeWorldPack(ctx, target) === packRecordId)
      ? resolveWorldSummary(catalog, target) : undefined;
    fields = packRecordId ? renderWorldWorkingFields(ctx, session, copies,navigation,view,neo,section) : '';
  }
  const readIssue = authoringSource?.diagnostics[0];
  const authoringDiagnostics = !readOnly && hasWorkingCopy && authoringSource?.authoringDiagnostics?.length
    ? `<details class="editor-author-hint"><summary>${authoringSource.authoringDiagnostics.length} 条作者来源诊断</summary><ul>${authoringSource.authoringDiagnostics.map(item => `<li>${e(item)}</li>`).join('')}</ul></details>` : '';
  const details = target && !summary
    ? `<p role="status">${hasWorkingCopy ? readIssue ? `工作文件 ${e(readIssue.path)} 有读取问题：${e(readIssue.message)}`
      : authoringSource ? '该资源已从当前工作文件删除；其他来源仍可独立打开。' : '正在读取此包的工作文件，或当前声明无法定位。'
      : '原世界内容当前不可用。重新启用其数据包后，可返回此实例。'}</p>`
    : section==='center'&&summary?`<h3>${e(summary.title)}</h3>`:renderWorldDetail(ctx, summary, packRecordId ? `pack:${packRecordId}` : undefined, reference,navigation,!neo);
  return details + authoringDiagnostics
    + (target && packRecordId ? `<section data-ias-working-fields aria-label="工作文件字段">${fields}</section>` : '')
    + (target && !readOnly ? workingDefinitionButton(ctx, packRecordId, worldTables[target.kind], target.id) : '');
}

function renderWorldFunctionDetail(ctx:UIContext,session:WorldBrowserSession,copies?:RuntimeWorkingCopyPort,view?:AuthorFileView):string{
  const selected=session.state.inspector?.function;
  if(!selected)return '';
  const historical=view?.declaration&&view.declaration.mode!=='current';
  const working=historical?undefined:worldWorkingFields(session,copies);
  const value=historical?projectRecord(view!.declaration!.value):working?.value;
  const functions=working?worldFieldValue(working,'functionalities'):value?.functionalities;
  return renderWorkingSpotFunctionDetail(ctx,functions,selected,Boolean(working?.hasPending('functionalities')),
    historical?worldVersionReference(ctx,view):undefined,!historical&&view?.semanticReference?(tables,id)=>renderAuthorSemanticReference(ctx,view,tables,id,true):undefined,
    working?{index:ctx.authoringProjectIndex,owner:working.copy.recordId}:undefined);
}

function bindWorldFunctionOpen(ctx:UIContext,session:WorldBrowserSession,copies:RuntimeWorkingCopyPort|undefined,root:HTMLElement,signal:AbortSignal,view:AuthorFileView|undefined,port?:WorldNeoDefaultsPort){
  if(session.state.provider.target?.kind!=='spot'||!port?.refresh)return;
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-spot-function-open]'):null;
    if(!button||signal.aborted||!root.isConnected||!root.contains(button)||port.view().generation!==view?.generation)return;
    const index=Number(button.dataset.spotFunctionOpen),id=button.dataset.spotFunctionId;
    const chosen=port.view().declaration;
    const working=worldWorkingFields(session,copies);
    const list=chosen&&chosen.mode!=='current'?projectRecord(chosen.value)?.functionalities:working&&worldFieldValue(working,'functionalities');
    if(!id||!Number.isSafeInteger(index)||!Array.isArray(list)||projectRecord(list[index])?.id!==id)return;
    const memory=session.state.inspector??={page:'properties'};
    memory.function={index,id};port.refresh?.();
  },{signal});
}

// The world document remains the only writer. The inspector is a separate view of that same document.
const worldInspectorTabs = [{id:'properties',label:'属性'},{id:'relations',label:'关系'}] as const;

function worldNeoInspector(ctx:UIContext, session:WorldBrowserSession, copies:RuntimeWorkingCopyPort|undefined,
  view:AuthorFileView|undefined,binding:string,openCondition?:OpenWorldCondition,port?:WorldNeoDefaultsPort):WorkspaceColumnSpec {
  const memory = session.state.inspector ??= {page:'properties'};
  const selectedFunction=session.state.provider.target?.kind==='spot'?memory.function:undefined;
  const page = selectedFunction?'properties':memory.page;
  const tabs = switchTabs(ctx,'right','world-inspector','世界实体',worldInspectorTabs,page,'wrap');
  const target = session.state.provider.target;
  const content = (selected:typeof page):string => {
    if (selected==='relations') return runtimeWorldPreview(ctx,session,copies,view)
      ?'<p role="status">当前运行来源只读，不代表完整作者关系；打开作者工作副本后可检查引用。</p>':renderNeoAuthorRelations(ctx,view);
    const declaration = view?.declaration;
    const historical = declaration && declaration.mode!=='current';
    const runtime=runtimeWorldPreview(ctx,session,copies,view);
    if(runtime)return '<div class="neo-fields" data-world-runtime-readonly>'+neoValue(ctx,'id','ID',runtime.summary.ref.id,'fixed')
      +neoValue(ctx,'source','当前运行来源',runtime.label,'locked','','尚未创建作者工作副本。')+'</div>';
    const current=worldWorkingFields(session,copies);
    const value = historical ? projectRecord(declaration.value) : current?.value;
    const path = historical ? declaration.source?.path : current?.path;
    if (!target || !value || value.id!==target.id || declaration?.unavailable || historical&&(declaration.key.type!==worldTables[target.kind]||declaration.key.id!==target.id||declaration.source?.recordId!==session.state.provider.packRecordId)) {
      return '<p role="status">'+ctx.escapeHtml(declaration?.unavailable?.message ?? '当前声明未能定位到作者文件。')+'</p>';
    }
    const split=splitWorldPage(session);
    if(selectedFunction)return `<div class="neo-fields" data-ias-properties-fields>${renderWorldFunctionDetail(ctx,session,copies,view)}</div>`;
    const properties=split?(historical&&declaration?.source?renderWorldDeclarationFields(ctx,session.id,{table:worldTables[target.kind],path:declaration.source.path,value:{...value,id:target.id},defaults:target.kind==='init'?worldDefaults.inits:target.kind==='area'?worldDefaults.areas:undefined,children:[],hasPending:()=>undefined},'',worldVersionReference(ctx,view),undefined,view,true,'properties')
      :renderWorldWorkingFields(ctx,session,copies,view?.semanticReference?(tables,id)=>renderAuthorSemanticReference(ctx,view,tables,id,true):undefined,view,true,'properties')):'';
    return '<div class="neo-fields">'+neoValue(ctx,'id','ID',target.id,'fixed')
      +(split?'':neoValue(ctx,'name','名称',typeof value.name==='string'?value.name:'','reference'))
      +neoValue(ctx,'source','作者文件',path??'','reference')+(split?`<div data-ias-properties-fields>${properties}</div>`:'')+'</div>';
  };
  return createEditorWorkspaceColumn(ctx,{...worldColumns.review,title:selectedFunction?'功能详情':'检查器',bindingKey:`world-neo-inspector:${binding}`,
    hostId:'world-review',workspaceOwner:'world-editor',themeScope:'right.world-editor',visible:true,
    content:`<section data-world-neo-inspector data-world-author-binding="${ctx.escapeHtml(binding)}">${selectedFunction?'':tabs.html}${worldInspectorTabs.map(({id}) =>
      `<div data-world-inspector-page="${id}"${page===id?'':' hidden'}>${content(id)}</div>`).join('')}</section>`,
    bind(root,signal){
      root.addEventListener('click',event=>{
        const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-spot-function-back]'):null;
        if(!button||signal.aborted||!root.isConnected||!root.contains(button))return;
        delete memory.function;port?.refresh?.();
      },{signal});
      if(view?.declaration&&view.declaration.mode!=='current')root.addEventListener('click',event=>{
        const trigger=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-nc-readonly]'):null;
        if(trigger&&!signal.aborted&&root.isConnected&&root.contains(trigger))openCondition?.(trigger);
      },{signal});
      const unbind = tabs.bind(root,selected=>{
        if(signal.aborted||!root.isConnected)return;
        memory.page=selected;
        tabs.setActive(root,selected);
        for(const panel of root.querySelectorAll<HTMLElement>('[data-world-inspector-page]')) panel.hidden=panel.dataset.worldInspectorPage!==selected;
      });
      return unbind;
    }});
}

export function createWorldEditorBusinessColumns(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  onSaveError?: (message: string) => void, authoringSource?: WorldAuthoringSource, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: (id: string, recordId: string, kind: WorldEntityRef['kind']) => void, openDeviceQuery?: OpenDeviceQuery, view?: AuthorFileView,neoDefaults?:WorldNeoDefaultsPort): WorkspaceColumnSpec[] {
  const detail = renderWorldSessionDetail(ctx, session, copies, authoringSource, view);
  const readOnly = view?.declaration !== undefined && view.declaration.mode !== 'current';
  const neo = editorLayout.state.neo && !session.state.provider.recovery;
  const split=splitWorldPage(session);
  const binding = `${session.id}:${session.state.provider.recovery?.sourceKey ?? 'document'}:${view?.generation ?? 0}:${neo?'neo':'classic'}`;
  return [
    createEditorWorkspaceColumn(ctx, { ...worldColumns.detail, bindingKey: `world-detail:${binding}`, hostId: 'world-detail',
      workspaceOwner: 'world-editor', themeScope: 'center.world-editor',
      content: `<section data-world-detail data-world-author-binding="${ctx.escapeHtml(binding)}">${detail}${!readOnly && session.state.provider.packRecordId && copies?.isAuthorView(session.state.provider.packRecordId)
        ? `<details><summary>处理保存冲突</summary>${authorConflictControls}</details>` : ''}</section>`, bind: readOnly ? (root,signal) => {
          if(neo)bindWorldFunctionOpen(ctx,session,copies,root,signal,view,neoDefaults);
          root.addEventListener('click',event=>{
            const trigger=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-nc-readonly]'):null;
            if(trigger&&!signal.aborted&&root.isConnected&&root.contains(trigger))openCondition?.(trigger);
          },{signal});
        } : copies ? (root, signal) => {
        if(neo)bindWorldFunctionOpen(ctx,session,copies,root,signal,view,neoDefaults);
        return bindWorldEditor(ctx, session, copies, root, signal, () => renderWorldWorkingFields(ctx, session, copies,view?.semanticReference?(tables,id)=>renderAuthorSemanticReference(ctx,view,tables,id,true):undefined,neoDefaults?.view()??view,neo,split?'center':'all'),
          view, onSaveError, openCondition, openList, openAction, onCreated, openDeviceQuery,neo?neoDefaults:undefined,split?()=>session.state.inspector?.function?renderWorldFunctionDetail(ctx,session,copies,neoDefaults?.view()??view):renderWorldWorkingFields(ctx,session,copies,view?.semanticReference?(tables,id)=>renderAuthorSemanticReference(ctx,view,tables,id,true):undefined,neoDefaults?.view()??view,true,'properties'):undefined); } : undefined }),
    neo ? worldNeoInspector(ctx,session,copies,view,binding,openCondition,neoDefaults) : createEditorWorkspaceColumn(ctx, { ...worldColumns.review, bindingKey: `world-review:${binding}`, hostId: 'world-review',
      workspaceOwner: 'world-editor', themeScope: 'right.world-editor', visible: editorLayout.state.mode === 'advanced', content: '' }),
  ];
}

export function createWorldEditorBusinessProjection(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  onSaveError?: (message: string) => void, authoringSource?: WorldAuthoringSource, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: (id: string, recordId: string, kind: WorldEntityRef['kind']) => void, openDeviceQuery?: OpenDeviceQuery, view?: AuthorFileView,neoDefaults?:WorldNeoDefaultsPort): EditorWorkbenchBusinessProjection {
  const mode = view?.declaration?.mode;
  const status = mode === 'baseline' ? '上一大版本 · 只读' : mode === 'lastRunnable' ? '上次可运行 · 只读'
    : mode === 'current' ? '当前编辑' : '当前运行内容';
  return { columns: createWorldEditorBusinessColumns(ctx, session, copies, onSaveError, authoringSource, openCondition, openList, openAction,
    onCreated, openDeviceQuery, view,neoDefaults), canDuplicate: true, status };
}
