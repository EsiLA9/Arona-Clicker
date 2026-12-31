import {neoDocumentSource} from '../components/shared/neo-document-identity';
import { pictureUrl } from '../../data-services/contracts/pic';
import { structuredKey } from './authoring-model';
import { bindNavi } from '../components/shared/navi';
import { referenceField } from './neo-navi';
import { bindNeoFields, renderNeoFields, type NeoActions } from './neo-fields';
import { neoAction,neoLine,neoTextControl,neoValue } from '../components/shared/neo-controls';
import { bindNeoCollection, neoInsertionPoint, neoRowActions } from './neo-collection';
import { renderNeoRelations, renderNeoFlagCatalog } from './neo-relations';
import { bindOverlayScrollbars, renderOverlayViewport } from '../interaction/overlay-scrollbar';
import type { EditorExplorerDescription } from '../workspace/editor-explorer-column';
import { editorLayout } from '../workspace/editor-workspace';
import type { BrowseInstanceSnapshot } from '../workspace/browse-instance-manager';
import type { StoryBrowseInstanceState } from './workspace-session';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import { createEditorWorkspaceColumn } from '../workspace/editor-workspace-frame';
import { neoDocumentColumns } from '../workspace/neo-document-columns';
import { previewCommand, storyDocumentActions, type StoryDocumentActions } from './document-actions';
import { storyEntryType } from '../../data-services/contracts/story-entry';
import { projectStoryContent, storyNodeDisplay } from '../../data-services/authoring/story-content-display';
import { renderStoryClickAppearance } from '../components/story/story';
import { renderStoryEntryFields } from './authoring-view';
import { renderStoryTransfer } from './transfer-view';
import { isWorkingReferenceNamespace } from './property-options';
import { renderStoryCardOverview, renderStoryEditorTarget, storyEditorTargetColor } from './target-view';
import type { createStoryDirectoryManagement } from './directory-management';
import { renderStoryEditorScene } from './scene-view';
import { createStoryPreviewFrame } from './preview-view';
import { storyExplorerSourceValue, storySourceContext, type StoryExplorerProjection, type StoryExplorerState } from './pack-source';
import { describeStoryExplorerTree, sidebarInitIds, storyDirectoryMode } from './sidebar-tree';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import type { UIContext } from '../runtime/context';
import { renderChatEntry, renderStoryClickPreview } from '../components/story/story';
import { workspaceColumns } from '../components/shared/workspace-frame';
import type { WorkspaceColumnSpec } from '../workspace/workspace-frame-contracts';
import { renderWorkspaceTitlebar } from '../components/shared/workspace-titlebar';
import { editorToolIcon, type EditorRibbonGroup } from '../workspace/editor-ribbon';
import { storyEditingMods } from './identity';
import type { EditorWorkbenchBusinessChrome, EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import type { StoryEntryDef } from '../../data-services/contracts/story-entry';
import { currentAuthoringDraft, storyEntries, storyEditorTargetKey, suspendedStoryDraft } from './model';
import { switchTabs } from '../components/shared/switch-tabs';
import { renderAvatarSvg } from '../presentation/avatar-renderer';
import { composer, currentDraft, currentNode, senderChangeAllowed, senderForNode, type StoryDraft, type StoryDraftNode, type StoryEditorState, type StorySender } from './model';
import type { WorkingPoolView } from './working-pool-editor';
import type { WorkingEntryFields } from './working-entry-fields';
import type { StoryAction, StoryStateAction, StoryNumericValue } from '../../data-services/contracts/story-node-actions';

import { storySenders } from './senders';
export { storySenders };
const button = (action: string, text: string, disabled = false, danger = false, escapedReason?: string): string =>
  `<button type="button" class="mini-action${danger ? ' mini-action--danger' : ''}" data-editor-action="${action}"${disabled ? ' disabled' : ''}${escapedReason ? ` title="${escapedReason}"` : ''}>${text}</button>`;
const empty = (text: string): string => `<p class="story-editor-empty" data-editor-key="empty">${text}</p>`;
export function senderAvatar(ctx: UIContext, sender: StorySender): string {
  const fallback = ctx.escapeHtml((sender.label.trim() || '?').slice(0, 1));
  const url = pictureUrl(sender.avatar,id=>ctx.game.pics.urlOf(id),true);
  if (url) return `<span class="story-editor-sender-avatar"><img src="${ctx.escapeHtml(url)}" alt="" onerror="this.nextElementSibling.hidden=false;this.remove()"><span hidden>${fallback}</span></span>`;
  if (sender.source) {
    const variant = ctx.game.registry.characterVariants.get(sender.source);
    const group = variant?.colorGroupId ? ctx.game.registry.colorGroups.get(variant.colorGroupId) : undefined;
    const colors = variant?.colorGroupId ? ctx.game.colorEquipmentSystem.avatarColorsForGroup(variant.colorGroupId) : [];
    if (group && colors.length) return `<span class="story-editor-sender-avatar" aria-hidden="true">${renderAvatarSvg(group.compositionType, colors, 36)}</span>`;
    const avatarUrl = pictureUrl(variant?.avatar,id=>ctx.game.pics.urlOf(id),true);
    if (avatarUrl) return `<span class="story-editor-sender-avatar" aria-hidden="true"><img src="${ctx.escapeHtml(avatarUrl)}" alt="" loading="lazy" onerror="this.nextElementSibling.hidden=false;this.remove()"><span hidden>${fallback}</span></span>`;
  }
  return `<span class="story-editor-sender-avatar" aria-hidden="true"><span>${fallback}</span></span>`;
}
function referenceLabel<T>(items: Iterable<T>, id: string | undefined, identify: (item: T) => string, label: (item: T) => string | undefined): string {
  if (!id) return '未指定';
  const item = [...items].find(candidate => identify(candidate) === id);
  return item ? label(item) || id : id;
}

function amountLabel(ctx: UIContext, amount: StoryNumericValue | undefined): string {
  return typeof amount === 'number' ? ctx.formatNumber(amount) : amount === undefined ? '未填写数值' : '计算数值';
}

function stateEffectSummary(ctx: UIContext, effect: StoryStateAction): string {
  const registry = ctx.game.registry;
  switch (effect.op) {
    case 'setResource':
    case 'addResource': {
      const resource = referenceLabel(registry.resourceDefinitions.values(), effect.resourceId, item => item.resourceId, item => item.label);
      return `${effect.op === 'setResource' ? '设置' : '增加'}${resource} ${amountLabel(ctx, effect.amount)}`;
    }
    case 'setSpotLevel':
    case 'addSpotLevel': {
      const spot = referenceLabel(registry.spots.values(), effect.spotId, item => item.id, item => item.name);
      return `${effect.op === 'setSpotLevel' ? '设置' : '提升'}${spot}等级至 ${amountLabel(ctx, effect.amount)}`;
    }
    case 'addEnhancement':
      return `获得强化：${referenceLabel(registry.enhancements.values(), effect.enhancementId, item => item.id, item => item.name)}`;
    case 'addItem':
      return `获得${referenceLabel(registry.items.values(), effect.itemId, item => item.id, item => item.name)} ×${amountLabel(ctx, effect.amount)}`;
    case 'unlockInit':
      return `解锁世界线：${referenceLabel(registry.inits.values(), effect.initId, item => item.id, item => item.name)}`;
    case 'acquireAreaMap':
      return `收录地图：${referenceLabel(registry.areaMaps.values(), effect.mapId, item => item.id, item => item.name)}`;
    case 'revealInformation': {
      const target = effect.target;
      if (!target) return '告知世界信息（待选择目标）';
      const subject = target.entityKind === 'area'
        ? referenceLabel(registry.areas.values(), target.entityId, item => item.id, item => item.name)
        : target.entityKind === 'areaMap'
          ? referenceLabel(registry.areaMaps.values(), target.entityId, item => item.id, item => item.name)
          : `${registry.areaMaps.get(target.mapId)?.name ?? target.mapId} / ${registry.areaMaps.get(target.mapId)?.nodes.find(node => node.id === target.nodeId)?.name ?? target.nodeId}`;
      const face = { existence: '存在', name: '身份', utility: '用途', condition: '方法' }[target.target];
      return `告知${subject}的${face}`;
    }
    case 'setFlag':
      return `设置全局标记：${effect.flagId || '未指定'}`;
    case 'setExtra':
      return `设置 Extra：${effect.path || '未指定路径'}`;
    case 'addExtra':
      return `增加 Extra：${effect.path || '未指定路径'} ${amountLabel(ctx, effect.amount)}`;
    case 'removeExtra':
      return `移除 Extra：${effect.path || '未指定路径'}`;
    case 'grantCharacter':
      return `获得角色：${referenceLabel(registry.characterVariants.values(), effect.variantId, item => item.id, item => item.displayName)}`;
    case 'addAffectionExp':
      return `增加${referenceLabel(registry.characterVariants.values(), effect.variantId, item => item.id, item => item.displayName)}好感经验 ${amountLabel(ctx, effect.amount)}`;
    default:
      return '更新状态';
  }
}

function operationSummary(ctx: UIContext, action: Exclude<StoryAction, { kind: 'entryRequest' }> | undefined): string {
  if (!action) return '尚未配置行为';
  const registry = ctx.game.registry;
  switch (action.kind) {
    case 'clearNode': return `清除节点展示：${action.storyId} / ${action.nodeId}`;
    case 'localFlag':
      return action.op === 'set'
        ? `写入局部标记：${action.name || '未指定'} = ${action.value === undefined ? '未填写值' : typeof action.value === 'object' ? '复合值' : String(action.value)}`
        : `移除局部标记：${action.name || '未指定'}`;
    case 'state': {
      const effects = action.effects?.map(effect => stateEffectSummary(ctx, effect)) ?? [];
      if (!effects.length) return '未配置状态变更';
      const visible = effects.slice(0, 3).join(' · ');
      return `变更状态：${visible}${effects.length > 3 ? ` 等 ${effects.length} 项` : ''}`;
    }
    case 'travel':
      return `前往区域：${referenceLabel(registry.areas.values(), action.areaId, item => item.id, item => item.name)}`;
    case 'overlay': {
      const command = action.command;
      if (!command) return '执行覆盖层演出';
      if (command.command === 'clearId') return `清除覆盖层：${command.id || '未指定'}`;
      if (command.command === 'clearAllTexts') return '清除全部覆盖文本';
      if (command.command === 'clearFlow') return '清空当前聊天流';
      const content = command.content;
      if (!content) return '显示覆盖层内容';
      const label = content.kind === 'text' ? (content.text || '文本')
        : content.kind === 'message' ? (content.content.text || '消息')
          : (content.card.title || content.card.buttonText || '剧情入口卡');
      return `显示覆盖层：${label}`;
    }
    case 'presentation': {
      const command = action.command;
      if (!command) return '执行表现演出';
      if (command.command === 'openingTitle') return `显示开幕标题${command.title ? `：${command.title}` : ''}`;
      if (command.command === 'theme') return '切换剧情主题';
      return command.command === 'setEntityPresentation'
        ? `切换实体表现：${command.target} · ${command.optionId || '未指定表现'}`
        : `清除实体表现：${command.target}`;
    }
  }
}

function renderOperationPreview(ctx: UIContext, action: StoryAction | undefined): string {
  if (action?.kind === 'entryRequest') {
    const type = action.request?.entryType === 'active' ? '主动' : action.request?.entryType === 'passive' ? '被动' : '';
    return `<div class="story-editor-action-node"><span>请求${type}入口</span></div>`;
  }
  return `<div class="chat-current story-editor-operation-preview">${renderChatEntry(ctx, { kind: 'system', text: operationSummary(ctx, action) })}</div>`;
}

function editorNodePreview(ctx: UIContext, state: StoryEditorState, node: StoryDraftNode, compact = false, scope = currentDraft(state)?.document) {
  const draft = currentDraft(state);
  const documentKey = draft?.draftId ?? state.target?.id ?? 'story';
  let body: string;
  let targetEntryId: string | undefined;
  if (node.type === 'talklet') {
    const talklet = node as Partial<Extract<StoryDraftNode, { type: 'talklet' }>>;
    const content = talklet.content;
    if (!content) {
      body = '<div class="story-editor-action-node"><span>Talklet</span><strong>未配置正文</strong></div>';
    } else {
      // Drafts may hold an incomplete payload; the preview must not invent data.
      body = renderChatEntry(ctx, { ...projectStoryContent({...content,text:content.text??''},(node.appearance?.presentation ?? node.presentation), scope), kind:content.kind,performance:storyNodeDisplay(node)      }, { instanceKey: `${documentKey}/${node.id}` });
    }
  } else if (node.type === 'click') {
    const click = node as Partial<Extract<StoryDraftNode, { type: 'click' }>>;
    const legacyTargets = [...new Set([...(draft?.authoring?.activeStories ?? []), ...(draft?.authoring?.passiveStories ?? [])].flatMap(entry => entry.kizuna ? [entry.kizuna.entryId] : []))];
    targetEntryId = click.interaction?.kind === 'entryCard' ? click.interaction.card?.request?.entryId ?? ''
      : click.interaction?.kind === 'kizunaCard' ? legacyTargets.length === 1 ? legacyTargets[0] : '' : undefined;
    body = renderStoryClickPreview(ctx, click.interaction);
    body=renderStoryClickAppearance(body,storyNodeDisplay(node));
  } else {
    if (node.type === 'operation') {
      body = renderOperationPreview(ctx, node.action);
      if (node.action?.kind === 'entryRequest') targetEntryId = node.action.request?.entryId ?? '';
      if (node.action?.kind === 'overlay' && node.action.command?.command === 'show' && node.action.command.content?.kind === 'entryCard') {
        targetEntryId = node.action.command.content.card?.request?.entryId ?? '';
      }
    }
    else if (node.type === 'transfer') {
      body = renderStoryTransfer(ctx, state, node.transfer);
    } else {
      body = renderStoryEditorScene(ctx, node.type === 'moveToArea'
        ? { type: 'area', areaId: node.areaId ?? '' }
        : { type: 'chara', characterId: node.characterId ?? '' });
    }
  }
  return { body, targetEntryId };
}

export interface StoryWorkingView extends WorkingEntryFields {
  readonly pools?: readonly WorkingPoolView[];
  readonly name: string;
  readonly publicDescription?: string;
  readonly openingTitle?: string;
  readonly saveLabel?: string;
  readonly saveError?: string;
  readonly retrySave?: 'failed'|'checking';
  readonly triggerCondition?: unknown;
  readonly triggerConditionLocked?: boolean;
  readonly issues?: StoryDraft['editorIssues'];
  readonly document?: StoryDraft['document'];
  readonly located: boolean;
  readonly entityFile?: boolean;
  readonly bodyLocked: boolean;
  readonly startContextLocked: boolean;
  readonly deleteLocked: boolean;
}

function baseColumn(ctx: UIContext, state: StoryEditorState, key: string, panel: 'left' | 'center' | 'right', title: string): WorkspaceColumnSpec {
  const stableKey = panel === 'center' ? 'editor-content' : panel === 'right' ? 'editor-inspector' : 'editor-explorer';
  return createEditorWorkspaceColumn(ctx, { key: stableKey, slot: panel, bindingKey: panel === 'left' ? key : storyEditorTargetKey(state),
    workspaceOwner: 'story-editor', hostId: `${panel}Panel.${key}`, themeScope: `${panel}.story-editor`,
    className: `story-editor-column story-editor-${panel}`, title, leaveAction: panel === 'left' ? 'data-column-back' : undefined, content: '' });
}
function entryName(ctx: UIContext, state: StoryEditorState, entry: StoryEntryDef): string {
  if (entry.openingTitle) return entry.openingTitle;
  if (state.authorRelations) {
    const selected = state.authorRelations.resolve({ kind: 'story', id: entry.storyId }).definition;
    return selected && 'name' in selected ? selected.name || entry.id : entry.id;
  }
  return state.drafts.find(draft => draft.document.id === entry.storyId)?.document.name
    || ctx.game.registry.stories.get(entry.storyId)?.name || entry.id;
}
export function storyEditorDocumentName(ctx: UIContext, state: StoryEditorState): string | undefined {
  if (state.target?.kind === 'entry') {
    const entry = storyEntries(state, ctx.game.registry.storyEntries).get(state.target.id);
    return entry ? entryName(ctx, state, entry) : state.target.id;
  }
  return currentDraft(state)?.document.name || state.target?.id;
}

function workingSaveStatus(ctx: UIContext, working?: StoryWorkingView): string {
  return working?.saveLabel ? `<p role="status" data-story-author-save-status data-editor-key="working-save-status">${ctx.escapeHtml(working.saveLabel)}</p>` : '';
}

function workingSaveRecovery(ctx: UIContext, working: StoryWorkingView | undefined, writable: boolean): string | undefined {
  if (!writable || !working?.retrySave) return;
  return '<div class="neo-document-actions">' + workingSaveStatus(ctx, working)
    + neoAction(ctx, working.retrySave === 'checking' ? '核查保存结果' : '重试保存', 'data-editor-action="save"') + '</div>';
}

function documentActions(ctx: UIContext, state: StoryEditorState, entryExists = false): StoryDocumentActions {
  return storyDocumentActions(state, { entryExists, hasEditingMod: Boolean(storyEditingMods(ctx.game).length) });
}

function storyRibbonTools(state: StoryEditorState, actions: StoryDocumentActions): readonly EditorRibbonGroup[] {
  if (!state.preview && !actions.preview.visible) return [];
  return [{ id: 'story-preview', label: state.preview ? '试播控制' : '剧情工具', items: state.preview
    ? [
      { kind: 'authoring', id: 'ribbon:restart-preview', icon: 'restart', size: 'prominent', label: '从头试播', action: 'restart-preview' },
      { kind: 'authoring', id: 'ribbon:close-preview', icon: 'stop', size: 'prominent', label: '退出试播', action: 'close-preview' },
    ] : [
      { kind: 'authoring', id: 'quick-preview', icon: 'play', size: 'prominent', label: '试播', action: 'preview',
        disabled: Boolean(actions.preview.disabledReason), title: actions.preview.disabledReason },
      ...(!state.historical && actions.check.visible ? [{
        kind: 'authoring', id: 'ribbon:check-story', icon: 'check', size: 'prominent', label: '检查内容', action: 'check',
        disabled: Boolean(actions.check.disabledReason), title: actions.check.disabledReason,
      } as const] : []),
    ] }];
}

export function storyEditorBusinessChrome(ctx: UIContext, state: StoryEditorState,
  instances: BrowseInstanceSnapshot<StoryBrowseInstanceState> | BrowseInstanceSnapshot<EditorBrowseInstanceState>, working?: StoryWorkingView): EditorWorkbenchBusinessChrome {
  const fileSave = working?.saveLabel;
  ctx = storySourceContext(ctx, state);
  const e = ctx.escapeHtml;
  const draft = currentAuthoringDraft(state);
  const name = working?.name ?? storyEditorDocumentName(ctx, state);
  const entry = state.target?.kind === 'entry';
  const hasEntry = entry && (working ? Boolean(working.entry) : storyEntries(state, ctx.game.registry.storyEntries).has(state.target!.id));
  const temporaryView = Boolean(state.preview);
  const title = state.preview ? '剧情试播' : name ?? '故事编辑';
  const source = draft?.packSource?.label ?? (state.sourceSelection?.startsWith('pack:')
    ? state.sourceOptions?.find(option => option.value === state.sourceSelection)?.label : undefined) ?? '当前游戏';
  const editingFile = working?.located && !working.bodyLocked && !state.storageBlocked;
  const access = state.historical ? '只读' : editingFile ? '工作文件' : state.storageBlocked ? '草稿存储不可用' : state.readOnlyReason ? '只读'
    : draft ? '可编辑' : '';
  const saved = fileSave ? '' : draft?.dirty ? (state.readOnlyReason ? '草稿已保留' : '草稿未保存') : draft?.persisted ? '草稿已保存' : '';
  const message = working?.saveError || state.error || state.notice || state.sourceWarning;
  const issues = !entry && !temporaryView ? draft?.editorIssues ?? [] : [];
  const canLocate = issues.some(issue => issue.nodeId);
  const actions = documentActions(ctx, state, hasEntry);
  actions.preview = previewCommand(state, hasEntry, Boolean(working?.located));
  return {
    temporaryView, viewOverride: temporaryView ? 'three' : undefined,
    canDuplicate: !temporaryView && Boolean(state.target
      && !(instances.instances.find(instance => instance.id === instances.activeBrowseInstanceId)?.state as StoryBrowseInstanceState | undefined)?.unavailable),
    ribbon: storyRibbonTools(state, actions),
    status: `<span title="${e(editingFile ? source : state.readOnlyReason ?? source)}">${e([source, access].filter(Boolean).join(' · '))}</span>
      <span title="${e(state.selectedNodeId ?? state.target?.id ?? title)}">${e([title, state.selectedNodeId].filter(Boolean).join(' / '))}</span>
      <div class="editor-workspace__feedback"><span title="${e(message ?? saved)}" role="status">${e([saved, message].filter(Boolean).join(' · '))}</span>
        ${canLocate ? `<button type="button" class="mini-action" data-editor-workspace-action="issue" title="定位首个节点问题">${issues.length} 处问题</button>`
        : issues.length ? `<span>${issues.length} 处问题</span>` : ''}</div>`,
  };
}

const emptyExplorerState: EditorExplorerStateSnapshot = { queries: {}, filters: {}, filterPanels: {}, expandedPlacementKeys: [], searchExpandedPlacementKeys: [],
  expandedOverrides: {}, searchExpandedOverrides: {}, scrollTopByHost: {} };

export function describeStoryEditorExplorer(ctx: UIContext, state: StoryEditorState, explorerState: StoryExplorerState,
  projection: StoryExplorerProjection, explorer: EditorExplorerStateSnapshot = emptyExplorerState, senderEnabled = false,
  activeResourceKey?: string): EditorExplorerDescription {
  const e = ctx.escapeHtml;
  const directoryContext = storySourceContext(ctx, projection);
  const appliedDirectories = directoryContext.game.registry.storyDirectories;
  const documentContext = storySourceContext(ctx, state);
  const initIds = sidebarInitIds(directoryContext, projection);
  const filterInitIds = initIds;
  const initName = (id: string) => id === 'other' ? '其他' : directoryContext.game.registry.inits.get(id)?.name || id;
  const sourceSelection = storyExplorerSourceValue(projection.source);
  const requestedInit = explorer.filters.init ?? '';
  const initFilter = requestedInit === 'other' || filterInitIds.includes(requestedInit) ? requestedInit : '';
  const directoryMode = storyDirectoryMode(explorer.filters.kind);
  const draft = currentDraft(state);
  const newReason = documentActions(ctx, state).new.disabledReason;
  const isSenderMode = !explorer.reveal && explorerState.auxiliaryTool === 'senders' && senderEnabled && Boolean(draft);
  const senders = storySenders(documentContext, draft?.document);
  const selectedSender = composer(state).sender;
  const mode = isSenderMode ? 'senders' : 'directory';
  return {
    title: 'Story 编辑器', leaveAction: 'data-column-back',
    views: { id: 'story-editor-sidebar-modes', value: mode, actionPrefix: 'story-editor-sidebar:',
      options: [{ value: 'directory', label: '故事目录' }, { value: 'senders', label: '发出方' }] },
    className: 'story-editor-column story-editor-left', contentClass: 'story-editor-list-content story-editor-sidebar',
    source: projection.sourceOptions.length ? {
      key: 'pack-source', attribute: 'data-editor-source', label: '搜索来源',
      value: sourceSelection, groups: [
        { options: [{ value: '', label: '当前游戏' }] },
        ...(['packs'] as const).map(group => ({
          label: '已载入数据包', options: projection.sourceOptions.filter(option => option.group === group),
        })),
      ],
    } : undefined,
    sourceWarning: projection.sourceWarning,
    panes: [{
      key: 'sidebar-stories', title: '故事目录', className: 'story-editor-sidebar-pane', hidden: isSenderMode,
      scrollKey: 'stories', listKey: 'story-list', listClass: 'story-editor-list',
      tools: `
        <button type="button" class="mini-action editor-explorer-icon-action" data-editor-action="new" aria-label="新建 Story" title="${e(newReason ?? '新建 Story')}"${state.storageBlocked || newReason ? ' disabled' : ''}>${editorToolIcon('new')}</button><button type="button" class="mini-action editor-explorer-icon-action" data-editor-directory="browse" title="目录管理" aria-label="目录管理">${editorToolIcon('open')}</button>
      `,
      search: { channel: directoryMode === 'entries' ? 'entries' : 'stories', attributes: 'data-editor-key="sidebar-query" data-sidebar-search',
        label: '搜索 Story ／ Entry', placeholder: '名称、正文或 ref:完整引用 ID' },
      filters: { id: 'story-editor-sidebar-filters', clearQueryChannels: ['stories', 'entries'], facets: [
        { label: '世界线', key: 'init', presentation: 'select', attribute: 'data-editor-story-init-filter',
          options: [{ value: '', label: '全部' }, { value: 'other', label: '其他' }, ...filterInitIds.map(value => ({ value, label: initName(value) }))] },
        { label: '内容类型', key: 'kind', actionPrefix: 'story-editor-sidebar:',
          options: [{ value: '', label: '全部' }, { value: 'stories', label: 'Story' }, { value: 'entries', label: 'Entry' }] },
      ] },
      tree: projection.available ? describeStoryExplorerTree(directoryContext, directoryMode, projection, initIds, initFilter, appliedDirectories, explorer, activeResourceKey) : undefined,
      list: projection.available ? undefined : `<p class="editor-author-hint" role="status">${e(projection.sourceWarning ?? '当前目录来源暂不可用。')}</p>`,
    }, {
      key: 'sidebar-senders', title: '发出方', className: 'story-editor-sidebar-pane story-editor-senders-content', hidden: !isSenderMode,
      search: { channel: 'senders', label: '搜索发出方', className: 'story-editor-search',
        attributes: 'data-editor-key="sender-search" data-editor-sender-search' },
      scrollKey: 'senders', listKey: 'sender-list', listClass: 'story-editor-sender-list',
      controls: draft && senderEnabled ? '' : empty('先选择或新建一个 Story。'),
      tree: {
        positions: senders.map(sender => ({
          placementKey:'sender:'+sender.id, label:sender.label, searchableText:[sender.label,sender.id],
          presentation:{sender:{id:sender.id,avatar:senderAvatar(documentContext,sender)}},
          selectDisabledReason:!draft || !senderEnabled || state.storageBlocked || state.readOnlyReason ? '请先打开可编辑的 Story。' : undefined,
        })),
        options:{selectedPlacementKey:'sender:'+selectedSender},
        emptyMessage:'没有发出方。', noMatchMessage:'没有匹配的发出方。',
      },
    }],
  };
}
export function createStoryHomeOrPreviewColumns(ctx: UIContext, state: StoryEditorState): WorkspaceColumnSpec[] {
  if (state.preview) return [...workspaceColumns(createStoryPreviewFrame(storySourceContext(ctx, state), state))];
  return [
    { ...baseColumn(ctx, state, 'story-editor-flow', 'center', 'Story'), content: empty('从左栏选择或新建 Story。') },
    { ...baseColumn(ctx, state, 'story-editor-inspector', 'right', '属性'), content: '' },
  ];
}

export function createNeoEntryColumns(ctx: UIContext, state: StoryEditorState, working: StoryWorkingView | undefined, actions: NeoActions): WorkspaceColumnSpec[] {
  ctx = storySourceContext(ctx,state);
  const target = state.target;
  if (target?.kind !== 'entry') return [];
  const e = ctx.escapeHtml;
  const entry = working ? working.entry as unknown as StoryEntryDef | undefined : storyEntries(state,ctx.game.registry.storyEntries).get(target.id);
  const name = entry ? entryName(ctx,state,working?.located ? { ...entry,openingTitle:working.openingTitle } : entry) : target.id;
  const mode = { writable: actions.writable, reason: actions.lockReason,
    navi: actions.navi && referenceField(actions.navi,state,actions.writable,target.id) };
  const history = ctx.historicalAuthorFile?.declaration;
  const source = history?.source?.label ?? state.sourceOptions?.find(option=>option.value===state.sourceSelection)?.label ?? state.sourceSelection ?? '当前游戏';
  const version = history?.mode === 'baseline' ? '上一大版本' : history?.mode === 'lastRunnable' ? '上次可运行' : working ? '工作文件' : '当前版本';
  const channel = entry?.activation?.kind === 'active' ? '主动接取' : entry?.activation?.kind === 'random' ? '随机抽取' : entry?.activation?.kind === 'affection' ? '好感／角色阶段' : '待配置';
  const identity = entry && (state.entryEditorTab ?? 'basic') === 'basic'
    ? `<div class="neo-entry-identity">${renderStoryCardOverview(ctx,'entry',entry.id,name,entry.cardGradient,actions.writable,storyEntryType(entry))}<span class="neo-entry-channel">${e(channel)}</span></div>` : '';
  const main = entry ? renderStoryEntryFields(ctx,state,working,mode) : `<p role="status">${e(state.error || '当前来源无法定位此入口。')}</p>`;
  const details = `<h3>基本身份</h3><div class="neo-fields" data-editor-key="neo-entry:${e(target.id)}">
    ${neoValue(ctx,'name','名称',name,'reference')}${neoValue(ctx,'kind','入口类型',channel,'reference')}
    ${neoValue(ctx,'id','Entry ID',target.id,'reference')}${neoValue(ctx,'mod','所属 Mod ID',target.id.split(':')[0],'fixed')}
    ${neoDocumentSource(ctx,{source,version,path:history?.source?.path})}</div>
    ${renderNeoRelations(ctx,state)}${renderNeoFlagCatalog(ctx,state,false)}`;
  const pane=(slot:'center'|'right')=>{
    const center=slot==='center';
    const base=baseColumn(ctx,state,center?'story-editor-flow':'story-editor-inspector',slot,center?'入口编辑':'入口属性');
    const retry = center ? workingSaveRecovery(ctx, working, actions.writable) : undefined;
    return {column:{...base,className:`${base.className} neo-story-column neo-entry-column`,footer:retry},
      body:center?identity+main:details,label:center?'入口编辑':'入口属性',viewportClass:'neo-story neo-entry',
      bind(root:HTMLElement){
        const releaseNavi=center&&actions.navi?bindNavi(root,actions.navi):undefined;
        const releaseDocument=center?actions.bindDocument?.(root):undefined;
        const conditionView=(event:Event)=>{const trigger=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-nc-readonly]'):null;if(trigger)actions.condition?.(trigger);};
        if(center&&!actions.writable)root.addEventListener('click',conditionView);
        const release=!center?bindNeoFields(root,actions,()=> ''):undefined;
        return ()=>{root.removeEventListener('click',conditionView);releaseNavi?.();releaseDocument?.();release?.();};
      }
    };
  };
  return neoDocumentColumns(ctx,{key:'neo-entry',center:pane('center'),right:pane('right'),
    tabs:entry?{group:'story-editor-entry-tab',label:'Entry 编辑页',items:[
      {id:'basic',label:'基本信息'},{id:'rewards',label:'奖励信息'},
      {id:'gates',label:'详细门控'},{id:'organize',label:'编排与归属'},
    ],active:state.entryEditorTab??'basic',select:tab=>actions.entryTab?.(tab)}:undefined});
}

export function createStoryDirectoryBusinessProjection(ctx: UIContext,
  directory: ReturnType<typeof createStoryDirectoryManagement>, instanceKey: string,
  bind: (root: HTMLElement) => () => void): EditorWorkbenchBusinessProjection {
  const title = directory.title();
  const columns: WorkspaceColumnSpec[] = [
    createEditorWorkspaceColumn(ctx, { key: 'editor-content', slot: 'center', bindingKey: instanceKey,
      workspaceOwner: 'editor-workbench', hostId: 'directory-content', themeScope: 'center.story-directory', title,
      accessory: `<div class="story-editor-entry-tabs" data-editor-key="directory-tabs">${directory.renderTabs()}</div>`,
      content: `<section aria-label="目录内容" data-editor-key="directory-content">${directory.renderContent()}</section>`, bind }),
    createEditorWorkspaceColumn(ctx, { key: 'editor-inspector', slot: 'right', bindingKey: instanceKey,
      workspaceOwner: 'editor-workbench', hostId: 'directory-details', themeScope: 'right.story-directory', title: '层级与手动资料',
      content: `<section aria-label="目录资料" data-editor-key="directory-details">${directory.renderDetails()}</section>`,
      footer: `<p class="editor-author-hint" data-editor-key="directory-status" role="status"${directory.status() ? '' : ' hidden'}>${ctx.escapeHtml(directory.status())}${directory.hasWriteConflict()
        ? ' <button type="button" class="mini-action" data-directory-action="reload-latest">放弃未保存输入并重新载入</button>' : ''}</p>`, bind }),
  ];
  return { columns, canDuplicate: false, instancesVisible: true, status: directory.status() || '目录管理' };
}

function neoPreview(ctx: UIContext, state: StoryEditorState, node: StoryDraftNode, scope = currentDraft(state)?.document) {
  const e = ctx.escapeHtml;
  const type = String(node?.type ?? '未知');
  let body: string;
  if (node?.type === 'operation') {
    const action = node.action;
    body = e(action?.kind === 'entryRequest' ? '请求入口 · ' + (action.request?.entryId || '未指定') : operationSummary(ctx, action) || '未知指令（只读）');
  } else if (['talklet', 'click', 'transfer', 'moveToArea', 'moveToCharaspace'].includes(type)) {
    body = editorNodePreview(ctx, state, node, true, scope).body;
  } else {
    body = '未知节点 · ' + e(type) + '（只读）';
  }
  return (node?.requiresFlag ? `<small>需要 Flag · ${e(String(node.requiresFlag))}</small>` : '') + body;
}

/** Reflect a local selected sender without rebuilding the author's document. */
export function reflectNeoComposerSender(ctx: UIContext, bar: HTMLElement | null | undefined, sender: StorySender): boolean {
  const select=bar?.querySelector<HTMLSelectElement>('select');
  if(!select||!Array.from(select.options).some(option=>option.value===sender.id))return false;
  if(select.value!==sender.id)select.value=sender.id;
  const avatar=bar?.querySelector<HTMLElement>('[data-neo-avatar]');
  if(avatar) {
    const markup=senderAvatar(ctx,sender);
    if(avatar.innerHTML!==markup)avatar.innerHTML=markup;
  }
  return true;
}

function neoComposer(ctx: UIContext, state: StoryEditorState, actions: NeoActions, document: StoryDraft['document']) {
  const input = composer(state), senders = storySenders(ctx, document), e = ctx.escapeHtml;
  const sender = senders.find(item => item.id === input.sender) ?? senders[0];
  const html = `<div class="neo-composer" data-editor-key="neo-composer">
    <label title="选择发送方"><span data-neo-avatar>${senderAvatar(ctx, sender)}</span>
      <select aria-label="发送方">${senders.map(item => `<option value="${e(item.id)}"${item === sender ? ' selected' : ''}>${e(item.label)}</option>`).join('')}</select>
    </label>
    <div class="chat-bubble chat-bubble-npc"><textarea rows="2" aria-label="输入正文" placeholder="输入正文…">${e(input.text)}</textarea></div>
    <button type="button" aria-label="发送" title="发送"${input.text.trim() ? '' : ' disabled'}>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v6a4 4 0 0 1-4 4H4m5-5-5 5 5 5"/></svg>
    </button></div>`;
  return { html, bind(root: HTMLElement) {
    const abort = new AbortController(), options = {signal: abort.signal};
    root.addEventListener('input', event => {
      const field = event.target;
      if (!(field instanceof HTMLTextAreaElement)) return;
      const bar = field.closest('.neo-composer');
      if (!bar) return;
      input.text = field.value;
      bar.querySelector('button')!.disabled = !input.text.trim();
    }, options);
    root.addEventListener('change', event => {
      const select = event.target;
      if (!(select instanceof HTMLSelectElement)) return;
      const bar = select.closest<HTMLElement>('.neo-composer');
      const next = senders.find(item => item.id === select.value);
      if (!bar || !next || !reflectNeoComposerSender(ctx,bar,next)) return;
      input.sender = next.id;
    }, options);
    root.addEventListener('click', event => {
      const button = event.target instanceof Element && event.target.closest<HTMLButtonElement>('.neo-composer button');
      if (!button || button.disabled || !actions.sendText?.()) return;
      const field = root.querySelector('.neo-composer textarea') as HTMLTextAreaElement | null;
      if (field) { field.value = ''; field.focus({preventScroll:true}); }
      button.disabled = true;
    }, options);
    return () => abort.abort();
  }};
}

export function createNeoStoryColumns(ctx: UIContext, state: StoryEditorState, working?: StoryWorkingView, actions?: NeoActions, inspectorOnly = false): WorkspaceColumnSpec[] {
  ctx = storySourceContext(ctx, state);
  const draft = currentDraft(state);
  const document = working ? working.document : draft?.document;
  const name = working?.name || document?.name || state.target?.id || 'Story';
  const history = ctx.historicalAuthorFile?.declaration;
  const source = history?.source?.label ?? draft?.packSource?.label ?? state.sourceOptions?.find(option => option.value === state.sourceSelection)?.label
    ?? state.sourceSelection ?? '当前游戏';
  const e = ctx.escapeHtml;
  const selected = state.inspectorView === 'node' && state.selectedNodeId
    ? document?.nodes.find(node => node?.id === state.selectedNodeId) : undefined;
  const senders = selected?.type === 'talklet' ? storySenders(ctx, document) : [];
  const writable = !!actions?.writable;
  const flow = inspectorOnly ? '' : !document ? `<p role="status">${e(state.error || (working?.located
    ? '无法投影正文，请检查工作文件中的 nodes 字段。' : '当前来源中未找到这份剧情。'))}</p>`
    : `<div data-neo-collection="story"><div inert>${renderStoryEditorScene(ctx, document.startContext, true)}</div>
      ${document.nodes.length ? document.nodes.map((node, i) => {
        const key = String(node?.id ?? '');
        const id = e(key);
        const unique = !!key && document.nodes.filter(row => row?.id === key).length === 1;
        const editable = writable && unique && ['talklet', 'click', 'operation', 'transfer', 'moveToArea', 'moveToCharaspace'].includes(node?.type);
        const active = !!selected && node === selected;
        return `${writable && unique ? neoInsertionPoint(ctx, key, false, state.insertionBeforeNodeId === key) : ''}<div class="neo-story-node${active ? ' is-selected' : ''}" data-editor-key="neo:${unique ? id : i}" data-neo-node="${id}" data-scroll-anchor="neo:${unique ? id : i}" data-node-type="${e(String(node?.type ?? '未知'))}"${unique ? ` data-neo-collection-row="${id}"` : ''}${editable ? ' draggable="true"' : ''}>
          <div inert data-neo-preview>${neoPreview(ctx, state, node, document)}</div>${editable ? neoRowActions(i === 0, i === document.nodes.length - 1, !working?.deleteLocked) : ''}</div>`;
      }).join('') : '<p class="story-editor-empty">暂无节点</p>'}
      ${writable ? neoInsertionPoint(ctx, null, !document.nodes.length, state.insertionBeforeNodeId === null) : ''}</div>`;
  const mode = writable ? 'edit' : 'locked';
  const reason = actions?.lockReason;
  const storyId = state.target?.id ?? document?.id ?? '';
  const version = history?.mode === 'baseline' ? '上一大版本' : history?.mode === 'lastRunnable' ? '上次可运行'
    : state.historical ? '历史版本' : working ? '工作文件' : draft?.persisted ? '本地草稿' : '当前版本';
  const description = working ? working.publicDescription : draft?.structuredInputs?.[structuredKey(draft, '$document', ['publicDescription'])]?.text ?? document?.publicDescription;
  const lock = writable ? '' : ' readonly';
  const designable = selected?.type === 'talklet' || selected?.type === 'click';
  const page = designable ? state.nodeDesignerTab ?? 'basic' : 'basic';
  const designer = switchTabs<NonNullable<StoryEditorState['nodeDesignerTab']>>(ctx, 'right', 'neo-designer', '节点设计', [
    { id: 'basic', label: '内容' }, { id: 'appearance', label: '外观' }, { id: 'performance', label: '演出' },
  ], page, 'wrap');
  const details = selected ? renderNeoFields(ctx, selected, senders, writable, reason, page, designable ? designer.html : '', history || state.historical ? undefined : draft?.localFlagInputs, actions?.navi && referenceField(actions.navi,state,writable,selected.id),
    key=>actions?.pendingField?.(selected.id,page,key))
    : `${document && storyId ? `<div class="neo-story-swatch">${renderStoryCardOverview(ctx, 'story', storyId, name, document.cardGradient, writable)}</div>` : ''}
    <h3>剧情身份</h3><div class="neo-fields" data-editor-key="neo-document:${e(storyId)}">
      ${neoLine(ctx,'name','名称',mode,neoTextControl(ctx,'data-editor-field="name"'+(working?' data-story-working-field="name"':'')+lock,working?.name??document?.name??name),reason)}
      ${neoLine(ctx,'description','公开简介',mode,neoTextControl(ctx,(working?'data-story-working-field="publicDescription"':'data-public-description data-value-scope="$document" data-value-path="[&quot;publicDescription&quot;]"')+lock,description??'',{multiline:true}),reason)}
      ${neoValue(ctx, 'id', 'Story ID', storyId, mode, writable ? neoAction(ctx,'更改 ID','data-editor-action="rename-id"') : '', reason)}
      ${neoValue(ctx, 'mod', '所属 Mod ID', storyId.split(':')[0], 'fixed')}
      ${neoValue(ctx, 'source', '来源', source, 'reference')}
      ${neoValue(ctx, 'version', '版本', version, 'reference')}
    </div>
    <h3>本篇角色</h3><div class="neo-fields" data-editor-key="cast:${e(storyId)}">
      ${Object.entries(document?.cast ?? {}).map(([key,member]) => neoValue(ctx, key, key, member?.name || member?.source || key, mode,
        writable ? `<button type="button" class="mini-action" data-neo-cast="${e(key)}">编辑</button>` : '', reason)).join('')}
      ${writable ? '<button type="button" class="mini-action" data-neo-cast="">添加本篇角色</button>' : ''}
    </div>`;
  const tab = state.storyInspectorTab === 'tools' ? 'overview' : state.storyInspectorTab;
  const tabs = selected ? undefined : switchTabs(ctx, 'right', 'story-editor-inspector-tab', 'Story 属性', [
    { id: 'overview', label: '概述' }, { id: 'relations', label: '关系' }, { id: 'flags', label: 'Flag 表' },
  ], tab);
  const nodeTabs = selected ? switchTabs<import('./property-model').StoryNodeType>(ctx, 'right', 'neo-node-type', '节点类型', [
    { id: 'talklet', label: 'Talklet' }, { id: 'click', label: 'Click' },
    { id: 'operation', label: 'Operation' }, { id: 'transfer', label: 'Transfer' },
    { id: 'moveToArea', label: '移动到 Area' }, { id: 'moveToCharaspace', label: '移动到 Chara' },
  ], selected.type, 'wrap') : undefined;
  const inspector = selected ? `<fieldset class="neo-node-types"${writable ? '' : ` disabled title="${e(reason ?? '当前来源不可写。')}"`}>${nodeTabs?.html}</fieldset>` + details
    : tab === 'relations' ? renderNeoRelations(ctx, state) + (writable && working?.located && (history === undefined || history.mode === 'current') && !state.historical
      ? '<section class="neo-relations"><h3>新增关联入口</h3><div class="editor-actions">'
        + neoAction(ctx,'主动接取','data-working-entry-create="active"')
        + neoAction(ctx,'随机抽取','data-working-entry-create="random"')
        + neoAction(ctx,'好感／角色阶段','data-working-entry-create="affection"')+'</div></section>' : '')
      : tab === 'flags' ? renderNeoFlagCatalog(ctx, state, writable) : details;
  return (inspectorOnly ? ['right'] as const : ['center', 'right'] as const).map(slot => {
    const center = slot === 'center';
    const column = baseColumn(ctx, state, center ? 'story-editor-flow' : 'story-editor-inspector', slot, center ? name : '属性');
    const showBack = !center && selected && actions;
    const bar = center && writable && document && !working?.deleteLocked && actions ? neoComposer(ctx, state, actions, document) : undefined;
    const recovery = center ? workingSaveRecovery(ctx, working, writable) : undefined;
    return { ...column, className: column.className + ' neo-story-column neo-controls',
      header: showBack ? renderWorkspaceTitlebar(ctx, 'right', '节点属性', 'data-column-back')
        : !center && tabs ? tabs.html : column.header,
      footer: recovery ? (bar?.html ?? '') + recovery : bar?.html,
      onBack: showBack ? () => actions.select(null) : null,
      scroll: 'content' as const, bindingKey: 'neo:' + column.bindingKey + (center ? (recovery ? ':recovery' : '') : selected ? ':node' : ':document'),
      content: renderOverlayViewport('neo-story', `data-scroll-owner="content-region" data-scroll-key="neo-story-${slot}" aria-label="${center ? '剧情正文' : '剧情属性'}"`,
        `<div data-overlay-scrollbar-content>${center ? flow : inspector}</div>`),
      bind(root: HTMLElement) {
        const scrollbars = bindOverlayScrollbars(root, true);
        const releaseTabs = !center ? tabs?.bind(root, id => actions?.inspectorTab?.(id)) : undefined;
        const releaseNavi = !center && actions?.navi ? bindNavi(root,actions.navi) : undefined;
        const releaseDesigner = center ? undefined : designer.bind(root, tab => actions?.designerTab?.(tab));
        const releaseTypes = center ? undefined : nodeTabs?.bind(root, type => {
          const id = root.querySelector<HTMLElement>('[data-neo-fields]')?.dataset.neoFields;
          if (id) actions?.nodeType?.(id, type);
        });
        const releaseBar = bar?.bind(root);
        const collection = center && actions?.writable ? bindNeoCollection(root, actions) : undefined;
        const release = actions && bindNeoFields(root, actions, node => neoPreview(ctx, state, node, document));
        const controls = recovery ? root.querySelector<HTMLElement>('.neo-document-actions') : !center && !selected ? root : undefined;
        const releaseDocument = controls && actions?.bindDocument?.(controls);
        return () => { releaseBar?.(); releaseNavi?.(); releaseDesigner?.(); releaseTypes?.(); releaseTabs?.(); if (releaseDocument) releaseDocument(); collection?.(); release?.(); scrollbars.dispose(); };
      } };
  });
}
