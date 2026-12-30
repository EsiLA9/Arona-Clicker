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
import type { EditorExplorerNode } from '../workspace/editor-explorer-nodes';
import type { EditorExplorerDescription } from '../workspace/editor-explorer-column';
import { editorLayout } from '../workspace/editor-workspace';
import { authorConflictControls } from '../workspace/author-save-conflicts';
import type { BrowseInstanceSnapshot } from '../workspace/browse-instance-manager';
import type { StoryBrowseInstanceState } from './workspace-session';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import { createEditorWorkspaceColumn } from '../workspace/editor-workspace-frame';
import { neoDocumentColumns } from '../workspace/neo-document-columns';
import { previewCommand, storyDocumentActions, type StoryDocumentActions } from './document-actions';
import { storyEntryType } from '../../data-services/contracts/story-entry';
import { projectStoryContent, storyNodeDisplay } from '../../data-services/authoring/story-content-display';
import { renderStoryClickAppearance } from '../components/story/story';
import { renderPublicDescriptionField, renderStoryAuthoringEntryRelations, renderStoryAuthoringTools, renderStoryEntryFields, renderStoryPreviewEntrySelect } from './authoring-view';
import { renderStoryTransfer } from './transfer-view';
import { isWorkingReferenceNamespace } from './property-options';
import { renderStoryCardOverview, renderStoryEditorTarget, storyEditorTargetColor } from './target-view';
import type { createStoryDirectoryManagement } from './directory-management';
import { renderStoryEditorScene } from './scene-view';
import { renderStoryRelations } from './relations-view';
import { createStoryPreviewFrame } from './preview-view';
import { storyExplorerSourceValue, storySourceContext, type StoryExplorerProjection, type StoryExplorerState } from './pack-source';
import { describeStoryExplorerTree, sidebarInitIds, storyDirectoryMode } from './sidebar-tree';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import { renderStoryFlagCatalog } from './flag-catalog-view';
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
import { renderTabs } from '../components/shared/tabs';
import { renderAvatarSvg } from '../presentation/avatar-renderer';
import { composer, currentDraft, currentNode, senderChangeAllowed, senderForNode, type StoryDraft, type StoryDraftNode, type StoryEditorState, type StorySender } from './model';
import type { WorkingPoolView } from './working-pool-editor';
import type { WorkingEntryFields } from './working-entry-fields';
import { storyReferenceOptions } from './property-options';
import { hasStoryNodeOverlay, renderStoryPerformanceEditing, renderStoryNodeProperties } from './property-fields';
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
function senderOptions(ctx: UIContext, state: StoryEditorState, inspector = false): string {
  const senders = storySenders(ctx, currentDraft(state)?.document);
  const node = currentNode(state);
  const talklet = inspector && node?.type === 'talklet' ? node : null;
  const value = talklet ? senderForNode(talklet, senders) : composer(state).sender;
  const original = value === 'original' && talklet
    ? `<option value="original" data-editor-key="original" selected>${ctx.escapeHtml(talklet.content.kind === 'talk' ? talklet.content.speaker ?? '未命名发出方' : '旁白')}（原值）</option>` : '';
  return original + senders.map(sender => `<option data-editor-key="${ctx.escapeHtml(sender.id)}" value="${ctx.escapeHtml(sender.id)}"${sender.id === value ? ' selected' : ''}${talklet && !senderChangeAllowed(talklet, sender) ? ' disabled' : ''}>${ctx.escapeHtml(sender.label)}</option>`).join('');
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
    const choice = click.interaction?.kind === 'choice' ? click.interaction : undefined;
    body = renderStoryClickPreview(ctx, click.interaction, choice && !compact ? {
      choiceOptionAddon: (option, index) => renderChoiceOptionFlags(ctx, state, node.id, index, option.id, choice.options?.[index]),
    } : {});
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

export function renderEditorNode(ctx: UIContext, state: StoryEditorState, node: StoryDraftNode, workingOrder = false): string {
  const draft = currentDraft(state);
  const documentKey = draft?.draftId ?? state.target?.id ?? 'story';
  const { body, targetEntryId } = editorNodePreview(ctx, state, node);
  const isEntryCard = node.type === 'click' && node.interaction?.kind === 'entryCard';
  const targetDeclarations = targetEntryId === undefined ? []
    : ctx.authoringProjectIndex?.candidates(isEntryCard ? 'activeStories' : 'storyEntries', targetEntryId) ?? [];
  const fileEntry = targetDeclarations.length === 1 ? targetDeclarations[0] : undefined;
  const covered = targetEntryId !== undefined && isWorkingReferenceNamespace(ctx, targetEntryId);
  const entry = targetEntryId === undefined || covered || targetDeclarations.length ? undefined
    : storyEntries(state, ctx.game.registry.storyEntries).get(targetEntryId);
  const entryTarget = targetEntryId === undefined ? '' : renderStoryEditorTarget(ctx, 'entry', targetEntryId,
    fileEntry?.declaration.name ?? (entry ? entryName(ctx, state, entry) : ''), Boolean(fileEntry || entry),
    { gradient: entry?.cardGradient, entryType: fileEntry ? fileEntry.declaration.record.table === 'activeStories' ? 'active' : 'passive' : storyEntryType(entry),
      sourceKey: fileEntry && `pack:${fileEntry.recordId}` });
  const flagRecord = node.requiresFlag ? renderFlowFlag(ctx, state, node.requiresFlag, 'read', 'story-editor-flag-reader-record') : '';
  const editing = state.performanceEditing?.[documentKey]?.includes(node.id) ?? false;
  const performanceToggle = hasStoryNodeOverlay(node) ? `<button type="button" class="mini-action story-editor-performance-toggle${editing ? ' is-active' : ''}" data-story-performance-toggle="${ctx.escapeHtml(node.id)}" data-editor-key="performance-toggle:${ctx.escapeHtml(node.id)}" aria-pressed="${editing}" title="${editing ? '结束此节点的演出编辑' : '在聊天窗格中编辑演出位置'}"${(state.storageBlocked || !workingOrder && Boolean(state.readOnlyReason)) ? ' disabled' : ''}>${editing ? '结束演出' : '演出'}</button>` : '';
  return `<div class="story-editor-node${state.selectedNodeId === node.id ? ' is-selected' : ''}" data-editor-key="node:${ctx.escapeHtml(node.id)}" data-scroll-anchor="node:${ctx.escapeHtml(node.id)}" data-editor-node="${ctx.escapeHtml(node.id)}" data-story-drop-target="story-node" role="button" tabindex="0" draggable="${!(state.storageBlocked || !workingOrder && state.readOnlyReason)}" aria-label="选择${state.historical ? '' : '或拖动'} ${ctx.escapeHtml(node.type)} 节点" aria-pressed="${state.selectedNodeId === node.id}"><div class="story-editor-node-content${flagRecord ? ' has-flag' : ''}${entryTarget ? ' has-target-card' : ''}">${flagRecord}${body}${entryTarget}${performanceToggle}</div></div>`;
}
function renderFlowFlag(ctx: UIContext, state: StoryEditorState, name: string, usage: 'read' | 'write', className = ''): string {
  const e = ctx.escapeHtml;
  return `<button type="button" class="story-editor-target-card story-editor-flow-flag ${className}" data-editor-key="flow-flag:${usage}:${e(name)}" data-story-flow-flag="${usage}" data-story-drop-target="story-flag-reader" data-story-flag-name="${e(name)}" draggable="${!(state.storageBlocked || state.readOnlyReason)}" style="--story-editor-choice-flag-color:${storyEditorTargetColor(name)}" title="${e(name)}"><strong>${e(name)}</strong></button>`;
}
function renderChoiceOptionFlags(ctx: UIContext, state: StoryEditorState, choiceNodeId: string, optionIndex: number, optionId: string,
  option?: { requiresFlag?: string; marks?: readonly string[] },
) {
  const e = ctx.escapeHtml;
  const attributes = `data-editor-key="choice-target:${e(JSON.stringify([choiceNodeId, optionId]))}" data-story-drop-target="choice-flag" data-story-choice-node="${e(choiceNodeId)}" data-story-option-index="${optionIndex}" data-story-option-id="${e(optionId)}"`;
  const names = new Set(Array.isArray(option?.marks) ? option.marks.filter(name => typeof name === 'string' && name.trim()) : []);
  const required = typeof option?.requiresFlag === 'string' && option.requiresFlag.trim() ? option.requiresFlag : '';
  names.delete(required);
  const before = required ? renderFlowFlag(ctx, state, required, 'read') : '';
  const content = names.size ? `<div class="story-editor-choice-flags">${[...names].map(name => renderFlowFlag(ctx, state, name, 'write')).join('')}</div>` : '';
  return { attributes, before, content };
}
function renderInsertionPoint(ctx: UIContext, state: StoryEditorState, beforeNodeId: string | null, workingOrder = false): string {
  const key = beforeNodeId === null ? 'insertion:end' : `insertion:before:${beforeNodeId}`;
  const active = state.insertionBeforeNodeId === beforeNodeId;
  const anchor = beforeNodeId === null ? `data-story-insertion-end="true"` : `data-story-insertion-before="${ctx.escapeHtml(beforeNodeId)}"`;
  const label = beforeNodeId === null ? '在 Story 末尾插入' : '在此节点之前插入';
  return `<button type="button" class="story-editor-insertion-point${active ? ' is-active' : ''}" data-editor-key="${ctx.escapeHtml(key)}" data-story-drop-target="insertion-point" ${anchor} aria-label="${label}" title="${label}"${state.storageBlocked || !workingOrder && state.readOnlyReason ? ' disabled' : ''}><span aria-hidden="true"></span></button>`;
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

function authorFileActions(state: StoryEditorState, working?: StoryWorkingView, documentTools = ''): string {
  if (state.historical) return '';
  const fileTools = working?.entityFile
    ? (working.document ? '<button type="button" class="mini-action mini-action--danger" data-editor-action="remove-working-story">删除 Story</button>' : '') + authorConflictControls : '';
  if (!documentTools) return (fileTools
    ? `<details data-editor-key="author-file-actions"><summary>更多</summary>${fileTools}</details>` : '');
  return `<details class="story-editor-document-tools" data-editor-key="author-file-actions"><summary class="mini-action">更多操作</summary>
    <div class="editor-author-actions" role="group" aria-label="文档操作">${documentTools}${fileTools}</div></details>`;
}

function renderStoryInspector(ctx: UIContext, state: StoryEditorState, draft: StoryDraft, working?: StoryWorkingView): string {
  const e = ctx.escapeHtml;
  const startContext = draft.document.startContext;
  const startDisabled = state.storageBlocked || (working ? !working.located || working.startContextLocked : Boolean(state.readOnlyReason)) ? ' disabled' : '';
  const startKind = startContext?.type === 'chara' ? 'variant' : 'area';
  const startId = startContext?.type === 'chara' ? startContext.characterId : startContext?.areaId;
  const startField = startKind === 'variant' ? 'story-context-character' : 'story-context-area';
  const startOptions = storyReferenceOptions(ctx, startKind, state);
  const startIssues = working?.issues?.filter(issue => issue.path === 'startContext' || issue.path.startsWith('startContext.')) ?? [];
  const readOnly = (state.storageBlocked || Boolean(state.readOnlyReason)) ? ' readonly' : '';
  const tabs = renderTabs(ctx, 'right', [
    { id: 'overview', label: '概述', action: 'story-editor-inspector-tab:overview' },
    { id: 'relations', label: '关系', action: 'story-editor-inspector-tab:relations' },
    { id: 'flags', label: 'Flag表', action: 'story-editor-inspector-tab:flags' },
    { id: 'tools', label: '其他工具包', action: 'story-editor-inspector-tab:tools' },
  ], state.storyInspectorTab, 'Story 属性');
  const panel = (tab: StoryEditorState['storyInspectorTab'], content: string): string =>
    `<section class="story-editor-inspector-page" data-editor-key="story-inspector-panel:${tab}" data-story-inspector-panel="${tab}" role="tabpanel"${state.storyInspectorTab === tab ? '' : ' hidden'}>${content}</section>`;
  const overview = `<div class="story-editor-fields" data-editor-key="document:${e(draft.draftId)}">
    ${renderStoryCardOverview(ctx, 'story', draft.document.id, draft.document.name, draft.document.cardGradient, !readOnly)}
    <label>名称<input data-editor-key="name" data-editor-field="name" value="${e(working?.name ?? draft.document.name)}"${working?.located && !state.storageBlocked ? ' data-story-working-field="name"' : readOnly}></label>
    ${working ? `<label class="editor-author-property">公开简介<textarea data-editor-key="working-description" data-story-working-field="publicDescription"${!working.located || state.storageBlocked ? ' readonly' : ''}>${e(working.publicDescription ?? '')}</textarea></label>`
      : renderPublicDescriptionField(ctx, draft, '$document', ['publicDescription'], draft.document.publicDescription, readOnly,
        '同 Mod 的关联入口未填写简介时，可在入口可见且名称已揭示后使用这段简介。')}
    <label>所属世界线<select data-editor-key="story-init" data-editor-field="story-init"${(state.storageBlocked || Boolean(state.readOnlyReason)) ? ' disabled' : ''}>
      <option value=""${draft.document.initId ? '' : ' selected'}>其他</option>
      ${draft.document.initId && !ctx.game.registry.inits.has(draft.document.initId) ? `<option value="${e(draft.document.initId)}" selected>${e(draft.document.initId)}（未载入）</option>` : ''}
      ${[...ctx.game.registry.inits.values()].map(init => `<option value="${e(init.id)}"${init.id === draft.document.initId ? ' selected' : ''}>${e(init.name || init.id)}</option>`).join('')}
    </select></label>
    <label>起始对话空间<select data-editor-key="story-context-type" data-editor-field="story-context-type"${startDisabled}><option value="area"${startKind === 'area' ? ' selected' : ''}>Area / 通用聊天</option><option value="chara"${startKind === 'variant' ? ' selected' : ''}>Chara / 通讯录</option></select></label>
    <label>${startKind === 'variant' ? '起始角色' : '起始区域'}<select data-story-reference="${startKind}" data-editor-key="${startField}" data-editor-field="${startField}"${startDisabled}><option value="">请选择</option>
      ${startId && !startOptions.some(option => option.value === startId) ? `<option value="${e(startId)}" selected data-reference-missing>${e(startId)}（引用不存在）</option>` : ''}
      ${startOptions.map(option => `<option value="${e(option.value)}"${startId === option.value ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}</select></label>
    ${startIssues.map(issue => `<p class="editor-author-error" data-story-issue-path="${e(issue.path)}">${e(issue.message)}</p>`).join('')}
    <div class="editor-author-actions">${state.historical ? '<span>目录：' + e(draft.document.directoryId ?? draft.document.hierarchyString ?? '未声明') + '</span>' : `<button type="button" class="mini-action" data-editor-directory="story">${draft.document.directoryId || draft.document.hierarchyString ? '定位正文目录' : state.readOnlyReason ? '查看正文目录' : '选择正文目录'}</button>`}${!state.historical && draft.document.hierarchyString ? `<span>${e(draft.document.hierarchyString)}</span>` : ''}</div>
    <div class="story-editor-identity-field" role="group" aria-label="Story ID"><span>Story ID</span><div class="story-editor-readonly"><code>${e(draft.document.id)}</code><button type="button" class="mini-action" data-editor-action="rename-id"${(state.storageBlocked || Boolean(state.readOnlyReason && !(draft.targetPackId && storyEditingMods(ctx.game).some(pack => (pack.packRecordId ?? pack.id) === draft.targetPackId))))?' disabled':''}>更改 ID</button></div></div>
    ${draft.sourceId && draft.sourceId !== draft.document.id ? `<div class="story-editor-identity-field" role="group" aria-label="原 Story ID"><span>原 Story ID</span><div class="story-editor-readonly"><code>${e(draft.sourceId)}</code></div></div>` : ''}
    <p class="editor-author-hint">${state.historical ? '引用保留原 ID。找到目标时可直接打开对应标签。' : working ? '名称与公开简介自动保存到工作文件，返回游戏时应用。' : '草稿保存在本机；保存到运行内容会立即生效，仅当前运行有效。'}</p></div>`;
  return `<div class="story-editor-story-inspector" data-editor-key="story-inspector:${e(draft.draftId)}"><div data-story-inspector-tabs>${tabs}</div>
    ${panel('overview', overview)}
    ${panel('relations', `${renderStoryRelations(ctx,state)}${renderStoryAuthoringEntryRelations(ctx, state, draft, working?.located)}`)}
    ${panel('flags', renderStoryFlagCatalog(ctx,state))}
    ${panel('tools', state.historical ? '<p>历史版本不提供编辑工具。</p>' : renderStoryAuthoringTools(ctx,state,draft))}
  </div>`;
}
function inspector(ctx: UIContext, state: StoryEditorState, working?: StoryWorkingView): string {
  const legacy = currentDraft(state);
  // Business components consume the supplied document. A read-only view never registers a draft.
  const draft: StoryDraft | undefined = working?.document ? { draftId: working.document.id, sourceId: null,
    savedAt: null, dirty:false, persisted:false, ...legacy, document:working.document, editorIssues:working.issues } : legacy;
  if (!draft) return empty(state.historical ? '此版本没有可显示的声明。' : '新建或选择一个 Story 开始编辑。');
  const workingState = working?.located && !working.bodyLocked ? { ...state, readOnlyReason: undefined } : state;
  const node = state.inspectorView === 'story' || working && !working.document ? undefined
    : draft.document.nodes.find(item => item.id === state.selectedNodeId);
  const e = ctx.escapeHtml;
  if (!node) return renderStoryInspector(ctx,state,draft,working);
  const index = draft.document.nodes.findIndex(item => item.id === node.id);
  const properties = renderStoryNodeProperties(ctx, workingState, draft, node, index,
    Boolean(working && !working.bodyLocked), Boolean(working?.deleteLocked));
  return `<div data-editor-key="inspector:${e(node.id)}">${properties}</div>`;
}
function baseColumn(ctx: UIContext, state: StoryEditorState, key: string, panel: 'left' | 'center' | 'right', title: string): WorkspaceColumnSpec {
  const stableKey = panel === 'center' ? 'editor-content' : panel === 'right' ? 'editor-inspector' : 'editor-explorer';
  return createEditorWorkspaceColumn(ctx, { key: stableKey, slot: panel, bindingKey: panel === 'left' ? key : storyEditorTargetKey(state),
    workspaceOwner: 'story-editor', hostId: `${panel}Panel.${key}`, themeScope: `${panel}.story-editor`,
    className: `story-editor-column story-editor-${panel}`, title, leaveAction: panel === 'left' ? 'data-column-back' : undefined, content: '' });
}
function sourceStatus(ctx: UIContext, state: StoryEditorState): string {
  const suspended = suspendedStoryDraft(state);
  const draft = suspended ?? currentAuthoringDraft(state);
  const source = draft?.packSource?.label;
  const advanced = editorLayout.state.mode === 'advanced';
  const recovery = state.sourceSelection?.startsWith('draft:');
  const status = state.readOnlyReason && (!advanced || recovery || state.suspendedDraftId)
    ? [!recovery && source ? source : '', state.readOnlyReason].filter(Boolean).join(' · ') : !advanced ? source : undefined;
  const prototype = draft?.sourceId && (draft.dirty || draft.persisted) && ctx.game.registry.stories.has(draft.sourceId);
  const tools = (suspended || prototype ? button('toggle-prototype', suspended ? '恢复草稿' : '使用原型') : '')
    + (prototype ? button('reset-draft', '从原型重置草稿', state.storageBlocked, true) : '')
    + (recovery ? button('review-recovery', '查看历史草稿') : '')
    + (recovery && !state.suspendedDraftId ? (source ? button('recover-source', '打开原编辑包') : '') + button('copy-recovery', '另存正文') : '')
    + (state.readOnlyReason && (!advanced || recovery) && !state.suspendedDraftId ? button('open-pack-manager', '数据包管理') : '');
  return (status ? `<p class="editor-author-hint" data-editor-key="source-status" role="status">${ctx.escapeHtml(status)}</p>` : '')
    + (tools ? `<div class="editor-author-actions story-editor-actions--tools">${tools}</div>` : '');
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

function documentActions(ctx: UIContext, state: StoryEditorState, entryExists = false): StoryDocumentActions {
  return storyDocumentActions(state, { entryExists, hasEditingMod: Boolean(storyEditingMods(ctx.game).length) });
}

function editorDocumentCommands(ctx: UIContext, state: StoryEditorState, actions: StoryDocumentActions, entry = false, working?: StoryWorkingView) {
  if (state.historical && working?.located) actions.preview = previewCommand(state, entry, true);
  const authoring = (action: string, label: string, reason?: string, key?: string) =>
    `<button type="button" class="mini-action" data-authoring-action="${action}"${key ? ` data-editor-key="${key}"` : ''}${reason ? ` disabled title="${ctx.escapeHtml(reason)}"` : ''}>${label}</button>`;
  const editor = (action: string, label: string, reason?: string, danger = false) =>
    button(action, label, Boolean(reason), danger, reason ? ctx.escapeHtml(reason) : undefined);
  return {
    preview: authoring('preview', '试播', actions.preview.disabledReason, 'quick-preview'),
    save: editor('save', working ? '保存工作文件' : '保存草稿', working?.located && !state.storageBlocked ? undefined : actions.save.disabledReason),
    info: entry ? '' : button('info', '正文信息', !currentAuthoringDraft(state)),
    check: authoring('check', '检查内容', actions.check.disabledReason),
    pack: actions.pack.visible ? authoring('pack', '保存到编辑态包', actions.pack.disabledReason) : '',
    rename: actions.rename.visible ? editor('rename', '重命名', actions.rename.disabledReason) : '',
    removeDraft: actions.delete.visible ? editor('delete-draft', '删除草稿', actions.delete.disabledReason, true) : '',
    apply: entry ? authoring('apply', '应用正文与关联内容', actions.apply.disabledReason)
      : editor('save-to-runtime', '保存到运行内容', actions.apply.disabledReason),
  };
}

function advancedDocumentControls(ctx: UIContext, state: StoryEditorState,
  commands: ReturnType<typeof editorDocumentCommands>, working?: StoryWorkingView): string {
  const draft = state.target?.kind === 'story' ? currentAuthoringDraft(state) : undefined;
  const previewEntry = draft ? renderStoryPreviewEntrySelect(ctx, state, draft) : '';
  return `<div class="editor-author-actions story-editor-actions--tools story-editor-document-controls" role="group" aria-label="当前文档">${state.historical ? '' : commands.save}
    ${authorFileActions(state, working, previewEntry + commands.pack + commands.apply + commands.rename + commands.removeDraft)}</div>`;
}

function editorInsertCommands(editable: boolean): string {
  return button('click', '添加交互', !editable) + button('operation', '添加动作', !editable)
    + button('transfer', '添加剧情转移', !editable) + button('moveToArea', '添加区域移动', !editable)
    + button('moveToCharaspace', '添加角色空间移动', !editable);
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
  const editingFile = editorLayout.state.neo && working?.located && !working.bodyLocked && !state.storageBlocked;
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
    ribbon: editorLayout.state.mode === 'advanced' ? storyRibbonTools(state, actions) : undefined,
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
  activeResourceKey?: string, recovery: readonly EditorExplorerNode[] = []): EditorExplorerDescription {
  const e = ctx.escapeHtml;
  const directoryContext = storySourceContext(ctx, projection);
  const appliedDirectories = directoryContext.game.registry.storyDirectories;
  const documentContext = storySourceContext(ctx, state);
  const initIds = sidebarInitIds(directoryContext, projection);
  const filterInitIds = [...new Set([...initIds, ...recovery.flatMap(node => {
    const init = node.filterValues?.init;
    return typeof init === 'string' && init !== 'other' ? [init] : [];
  })])];
  const initName = (id: string) => id === 'other' ? '其他' : directoryContext.game.registry.inits.get(id)?.name || id;
  const sourceSelection = storyExplorerSourceValue(projection.source);
  const requestedInit = explorer.filters.init ?? '';
  const initFilter = requestedInit === 'other' || filterInitIds.includes(requestedInit) ? requestedInit : '';
  const directoryMode = storyDirectoryMode(explorer.filters.kind);
  const draft = currentDraft(state);
  const advanced = editorLayout.state.mode === 'advanced';
  const newReason = advanced ? documentActions(ctx, state).new.disabledReason : undefined;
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
      key: 'pack-source', attribute: 'data-editor-source', label: editorLayout.state.mode === 'advanced' ? '搜索来源' : '内容来源',
      value: sourceSelection, groups: [
        { options: [{ value: '', label: '当前游戏' }] },
        ...(['packs', 'drafts'] as const).map(group => ({
          label: group === 'packs' ? '已载入数据包' : '保留草稿', options: projection.sourceOptions.filter(option => option.group === group),
        })),
      ],
    } : undefined,
    sourceWarning: projection.sourceWarning,
    panes: [{
      key: 'sidebar-stories', title: '故事目录', className: 'story-editor-sidebar-pane', hidden: isSenderMode,
      scrollKey: 'stories', listKey: 'story-list', listClass: 'story-editor-list',
      tools: `
        ${advanced ? `<button type="button" class="mini-action editor-explorer-icon-action" data-editor-action="new" aria-label="新建 Story" title="${e(newReason ?? '新建 Story')}"${state.storageBlocked || newReason ? ' disabled' : ''}>${editorToolIcon('new')}</button>`
          : button('new', '新建', state.storageBlocked || Boolean(newReason), false, newReason && e(newReason))}<button type="button" class="mini-action editor-explorer-icon-action" data-editor-directory="browse" title="目录管理" aria-label="目录管理">${editorToolIcon('open')}</button>
        ${draft && editorLayout.state.mode !== 'advanced' ? `<details class="story-editor-sidebar-ops" data-editor-key="sidebar-draft-actions"><summary class="mini-action" aria-label="草稿操作" title="草稿操作">⋯</summary>
          <div class="editor-author-actions">${button('rename', '重命名', state.storageBlocked || Boolean(state.readOnlyReason))}${button('delete-draft', '删除草稿', state.storageBlocked || Boolean(state.readOnlyReason) || !draft.persisted && !draft.dirty, true)}</div></details>` : ''}
      `,
      search: { channel: directoryMode === 'entries' ? 'entries' : 'stories', attributes: 'data-editor-key="sidebar-query" data-sidebar-search',
        label: '搜索 Story ／ Entry', placeholder: '名称、正文或 ref:完整引用 ID' },
      filters: { id: 'story-editor-sidebar-filters', clearQueryChannels: ['stories', 'entries'], facets: [
        { label: '世界线', key: 'init', presentation: 'select', attribute: 'data-editor-story-init-filter',
          options: [{ value: '', label: '全部' }, { value: 'other', label: '其他' }, ...filterInitIds.map(value => ({ value, label: initName(value) }))] },
        { label: '内容类型', key: 'kind', actionPrefix: 'story-editor-sidebar:',
          options: [{ value: '', label: '全部' }, { value: 'stories', label: 'Story' }, { value: 'entries', label: 'Entry' }] },
      ] },
      tree: projection.available || recovery.length ? describeStoryExplorerTree(directoryContext, directoryMode, projection, initIds, initFilter, appliedDirectories, explorer, activeResourceKey, recovery) : undefined,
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
function editorHistoryHeader(ctx: UIContext, state: StoryEditorState, title: string): string {
  return renderWorkspaceTitlebar(ctx, 'center', title, undefined,
    `<div class="story-editor-history" role="group" aria-label="浏览历史"><button type="button" class="workspace-back" data-editor-action="history-back" aria-label="后退" title="后退"${state.visitIndex > 0 ? '' : ' disabled'}>←</button><button type="button" class="workspace-back" data-editor-action="history-forward" aria-label="前进" title="前进"${state.visitIndex >= 0 && state.visitIndex < state.visits.length - 1 ? '' : ' disabled'}>→</button></div>`);
}
export function createStoryEditorFlowColumn(ctx: UIContext, state: StoryEditorState, working?: StoryWorkingView): WorkspaceColumnSpec {
  const draft = currentDraft(state);
  const document = working ? working.document : draft?.document;
  const workingOrder = Boolean(working?.document && !working.bodyLocked && !state.storageBlocked);
  const node = state.inspectorView === 'story' ? undefined : document?.nodes.find(item => item.id === state.selectedNodeId);
  const layout = node?.type === 'talklet' || node?.type === 'click' ? node.performance?.layout : undefined;
  const positioned = layout?.mode === 'positioned' ? layout : undefined;
  const positionDisabled = state.storageBlocked || !workingOrder && Boolean(state.readOnlyReason) ? ' disabled' : '';
  const positionTools = positioned && node && draft && state.performanceEditing?.[draft.draftId]?.includes(node.id)
    ? `<div class="story-editor-position-tools" data-editor-key="position-tools" role="group" aria-label="演出定位">
    <div role="group" aria-label="纵向基准">${[['top','上'],['center','中'],['bottom','下']].map(([value,label]) => `<button type="button" class="mini-action" data-story-position-y="${value}" aria-pressed="${positioned.anchor?.y === value}"${positionDisabled}>${label}</button>`).join('')}</div>
    <div role="group" aria-label="横向基准">${[['left','左'],['center','中'],['right','右']].map(([value,label]) => `<button type="button" class="mini-action" data-story-position-x="${value}" aria-pressed="${positioned.anchor?.x === value}"${positionDisabled}>${label}</button>`).join('')}</div>
    <div role="group" aria-label="坐标单位">${[['px','px'],['percent','%']].map(([value,label]) => `<button type="button" class="mini-action" data-story-position-unit="${value}" aria-pressed="${(positioned.unit ?? 'percent') === value}"${positionDisabled}>${label}</button>`).join('')}</div>
  </div>` : '';
  const input = composer(state);
  const senders = storySenders(ctx, currentDraft(state)?.document);
  const selectedSender = senders.find(sender => sender.id === input.sender) ?? senders[0];
  const editable = Boolean(draft) && !(state.storageBlocked || Boolean(state.readOnlyReason));
  const advanced = editorLayout.state.mode === 'advanced';
  const commands = editorDocumentCommands(ctx, state, documentActions(ctx, state), false, working);
  const canSend = editable && Boolean(input.text.trim());
  const nodes = document?.nodes ?? [];
  const canInsert = workingOrder && !working?.deleteLocked;
  const fileControls = `<div class="editor-author-actions story-editor-actions--tools" role="group" aria-label="添加节点">
    <label>发出方<select data-story-working-sender${canInsert ? '' : ' disabled'}>${senders.map(sender =>
      `<option value="${ctx.escapeHtml(sender.id)}"${selectedSender?.id === sender.id ? ' selected' : ''}>${ctx.escapeHtml(sender.label)}</option>`).join('')}</select></label>
    ${button('add-working-talklet', '添加正文', !canInsert)}${button('add-working-click', '添加交互', !canInsert)}${button('add-working-operation', '添加动作', !canInsert)}
    ${button('add-working-transfer', '添加转移', !workingOrder)}${button('add-working-moveToArea', '添加区域移动', !workingOrder)}${button('add-working-moveToCharaspace', '添加角色移动', !workingOrder)}</div>`;
  const flow = working && !document ? empty('工作文件中的 Story 定义暂无法投影，请在「编辑定义字段」或文件编辑器中检查。')
    : !draft && !document ? empty('从左栏选择或新建 Story。') : nodes.length
    ? `${renderInsertionPoint(ctx, state, nodes[0].id, workingOrder)}${nodes.map((node, index) => `${renderEditorNode(ctx, state, node, workingOrder)}${renderInsertionPoint(ctx, state, nodes[index + 1]?.id ?? null, workingOrder)}`).join('')}`
    : `<p class="story-editor-empty">从下方添加第一个节点。</p>${renderInsertionPoint(ctx, state, null, workingOrder)}`;
  const title = (working?.name ?? draft?.document.name) || '编辑';
  return { ...baseColumn(ctx, state, 'story-editor-flow', 'center', title),
    header: editorHistoryHeader(ctx, state, title),
    bodyOverlay: (document ? renderStoryPerformanceEditing(ctx, state, document) : '') + positionTools,
    content: `<div class="story-editor-flow" data-editor-key="flow"${workingOrder ? ' data-story-working-order' : ''}>${document ? renderStoryEditorScene(ctx, document.startContext, true) : ''}${flow}</div>`,
  footer: `<div class="story-editor-composer" data-editor-key="composer">${advanced ? (state.target ? advancedDocumentControls(ctx, state, commands, working) : '') : `<div class="editor-author-actions story-editor-actions--tools" role="group" aria-label="正文操作">${commands.info}${commands.preview}${commands.save}${commands.pack}${commands.apply}<span data-editor-status>${working ? '' : draft?.dirty ? state.readOnlyReason ? '已保留' : '未保存' : draft?.persisted ? '已保存' : ''}</span></div>`}
      ${sourceStatus(ctx, state)}
      ${workingSaveStatus(ctx, working)}
      ${advanced ? '' : authorFileActions(state, working)}
      <p class="editor-author-hint" data-editor-key="save-notice" role="status"${state.notice ? '' : ' hidden'}>${ctx.escapeHtml(state.notice ?? '')}</p>
      <p class="editor-author-error" role="status"${state.error ? '' : ' hidden'}>${ctx.escapeHtml(state.error ?? '')}</p>
      ${working ? fileControls : `<div class="story-editor-composer-talklet chat-talk chat-talk-npc" data-editor-key="composer-talklet">
        <button type="button" class="story-editor-composer-speaker" data-editor-key="composer-sender:${ctx.escapeHtml(selectedSender?.id ?? 'narrator')}" data-editor-action="choose-sender" aria-label="更改发出方，当前为${ctx.escapeHtml(selectedSender?.label ?? '旁白')}" title="更改发出方"${editable ? '' : ' disabled'}>${senderAvatar(ctx, selectedSender ?? { id: 'narrator', label: '旁白' })}</button>
        <div class="chat-talk-main"><div class="chat-name" data-editor-key="composer-speaker-name">${ctx.escapeHtml(selectedSender?.label ?? '旁白')}</div>
          <div class="chat-bubble chat-bubble-npc story-editor-composer-bubble"><textarea data-editor-key="composer-text" data-editor-composer-text aria-label="输入正文" rows="2" placeholder="输入正文…"${editable ? '' : ' disabled'}>${ctx.escapeHtml(input.text)}</textarea></div>
        </div>
        <button type="button" class="send-button send-player story-editor-composer-send${canSend ? '' : ' disabled'}" data-editor-action="send" aria-label="确认发送" title="确认发送"${canSend ? '' : ' disabled'}>
          <span class="send-bubble${canSend ? '' : ' disabled'}"><span class="send-text">确认发送</span><span class="send-arrow" aria-hidden="true">↗</span></span>
        </button>
      </div>
      <div class="editor-author-actions story-editor-actions--tools" role="group" aria-label="添加节点">${editorInsertCommands(editable)}</div>`}</div>` };
}
export function createStoryEditorInspectorColumn(ctx: UIContext, state: StoryEditorState, working?: StoryWorkingView): WorkspaceColumnSpec {
  const current = working ? working.document?.nodes.some(node => node.id === state.selectedNodeId) : currentNode(state);
  return { ...baseColumn(ctx, state, 'story-editor-inspector', 'right', '属性'),
    header: renderWorkspaceTitlebar(ctx, 'right', '属性', state.inspectorView !== 'story' && current ? 'data-column-back' : undefined),
    content: `<div data-editor-key="inspector">${inspector(ctx, state, working)}</div>` };
}
export function createStoryEditorBusinessColumns(ctx: UIContext, state: StoryEditorState, working?: StoryWorkingView): WorkspaceColumnSpec[] {
  if (state.preview) return [...workspaceColumns(createStoryPreviewFrame(storySourceContext(ctx, state), state))];
  const columns: WorkspaceColumnSpec[] = [];
  ctx = storySourceContext(ctx, state);
  if(state.target?.kind!=='entry')state.entryPoolContext=undefined;
  if (state.target?.kind === 'entry') {
    const entry = working ? working.entry as unknown as StoryEntryDef | undefined
      : storyEntries(state, ctx.game.registry.storyEntries).get(state.target.id);
    const pendingRemoval = !entry && Boolean(currentAuthoringDraft(state)?.entryOnly);
    const name = entry ? entryName(ctx, state, working?.located ? { ...entry, openingTitle: working.openingTitle } : entry) : state.target.id;
    const tabs = entry ? renderTabs(ctx, 'center', [
      { id: 'basic', label: '基本信息', action: 'story-editor-entry-tab:basic' },
      { id: 'rewards', label: '奖励信息', action: 'story-editor-entry-tab:rewards' },
      { id: 'gates', label: '详细门控', action: 'story-editor-entry-tab:gates' },
    ], state.entryEditorTab === 'organize' ? 'basic' : state.entryEditorTab ?? 'basic', 'Entry 编辑页') : '';
    const center = baseColumn(ctx, state, 'story-editor-flow', 'center', name);
    const commands = editorDocumentCommands(ctx, state, documentActions(ctx, state, Boolean(entry)), true, working);
    columns.push({ ...center, className: `${center.className} story-editor-entry-column`,
      header: editorHistoryHeader(ctx, state, name) + (tabs ? `<div class="story-editor-entry-tabs" data-editor-key="entry-tabs">${tabs}</div>` : ''),
      bodyOverlay: '',
      content: `<div data-editor-key="entry-page" data-editor-entry-page="${ctx.escapeHtml(state.target.id)}">${entry && (!state.entryEditorTab || state.entryEditorTab === 'basic' || state.entryEditorTab === 'organize')
        ? renderStoryCardOverview(ctx, 'entry', entry.id, name, entry.cardGradient, !state.storageBlocked && !state.readOnlyReason, storyEntryType(entry)) : ''}${entry ? renderStoryEntryFields(ctx, state, working) : empty(working ? '当前工作文件无法定位该 Entry。'
          : pendingRemoval ? '已从草稿移除此入口。保存到编辑态包后更新该包。' : '该 Entry 已不存在。')}</div>`,
      footer: (entry || pendingRemoval || state.suspendedDraftId) ? `${editorLayout.state.mode === 'advanced' ? advancedDocumentControls(ctx, state, commands, working) : `<div class="editor-author-actions story-editor-actions--tools" role="group" aria-label="入口操作">${commands.preview}${commands.save}${commands.check}${commands.pack}${commands.apply}</div>`}${sourceStatus(ctx, state)}${workingSaveStatus(ctx, working)}${editorLayout.state.mode === 'classic' ? authorFileActions(state, working) : ''}<p class="editor-author-hint" role="status"${state.notice ? '' : ' hidden'}>${ctx.escapeHtml(state.notice ?? '')}</p><p class="editor-author-error" role="status"${state.error ? '' : ' hidden'}>${ctx.escapeHtml(state.error ?? '')}</p>` : '' },
    { ...baseColumn(ctx, state, 'story-editor-inspector', 'right', 'Entry 属性'),
      content: `<div data-editor-key="entry-inspector" data-editor-entry-page="${ctx.escapeHtml(state.target.id)}">${renderStoryRelations(ctx,state)}${renderStoryFlagCatalog(ctx,state)}</div>` });
  } else columns.push(createStoryEditorFlowColumn(ctx, state, working), createStoryEditorInspectorColumn(ctx, state, working));
  return columns;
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
    const retry=center&&working?.retrySave&&actions.writable?'<div class="neo-document-actions">'+workingSaveStatus(ctx,working)+neoAction(ctx,working.retrySave==='checking'?'核查保存结果':'重试保存','data-editor-action="save"')+'</div>':undefined;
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
    : tab === 'relations' ? renderNeoRelations(ctx, state) : tab === 'flags' ? renderNeoFlagCatalog(ctx, state, writable) : details;
  return (inspectorOnly ? ['right'] as const : ['center', 'right'] as const).map(slot => {
    const center = slot === 'center';
    const column = baseColumn(ctx, state, center ? 'story-editor-flow' : 'story-editor-inspector', slot, center ? name : '属性');
    const showBack = !center && selected && actions;
    const bar = center && writable && document && !working?.deleteLocked && actions ? neoComposer(ctx, state, actions, document) : undefined;
    return { ...column, className: column.className + ' neo-story-column neo-controls',
      header: showBack ? renderWorkspaceTitlebar(ctx, 'right', '节点属性', 'data-column-back')
        : !center && tabs ? tabs.html : column.header,
      footer: bar?.html,
      onBack: showBack ? () => actions.select(null) : null,
      scroll: 'content' as const, bindingKey: 'neo:' + column.bindingKey + (center ? '' : selected ? ':node' : ':document'),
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
        const releaseDocument = !center && !selected && actions?.bindDocument?.(root);
        return () => { releaseBar?.(); releaseNavi?.(); releaseDesigner?.(); releaseTypes?.(); releaseTabs?.(); if (releaseDocument) releaseDocument(); collection?.(); release?.(); scrollbars.dispose(); };
      } };
  });
}
