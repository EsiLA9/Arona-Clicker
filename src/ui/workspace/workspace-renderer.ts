import type { UIContext } from '../runtime/context';
import { renderHeader } from '../components/shared/header';
import {
  createAreaNavigationColumn,
  createChatColumn,
  createLogColumn,
  createFacilitiesColumn,
  createCharacterColumn,
  createEnhancementsColumn,
  createInventoryEffectsColumn,
  renderGameColumnActions,
} from '../columns';
import { renderConversationColumnHeader } from '../components/character/contacts';
import { renderRegionDecoration } from '../presentation/presentation-service';
import { createServiceWorkspaceFrame } from '../components/shared/service-workspace';
import { createShopWorkspaceFrame } from '../components/inventory/shop';
import { createCharacterWorkspaceFrame } from '../components/character/character-workspace';
import { createContactsWorkspaceFrame } from '../components/character/contacts-workspace';
import { createStoryWorkspaceFrame } from '../components/story/story-workspace';
import { renderOperationWorkspace } from '../components/operation/operation-workspace';
import { renderMapWorkspace } from '../components/map/map-workspace';
import { createSettingsWorkspaceFrame } from '../components/settings/settings-workspace';
import { createInventoryWorkspaceFrame } from '../components/inventory/inventory-workspace';
import { renderWorkspaceFrame } from '../components/shared/workspace-frame';
import type { WorkspaceFrameSpec } from './workspace-frame-contracts';
import { createAreaWorkspaceFrame } from '../components/world/area-workspace';
import { renderAreaMapWorkspace } from '../components/map/area-map-workspace';
import { renderMapEntryWorkspace } from '../components/map/map-entry-workspace';
import type { PanelState } from './panel-state';
import type { WorkspaceRoute } from './workspace-router';
import type { EditorWorkbenchProjection } from './editor-workbench';
import { renderEditorWorkspaceFrame } from './editor-workspace-frame';
import { renderEditorWorkspace } from './editor-workspace';

function studentVariantId(route: WorkspaceRoute, state: PanelState): string | null {
  if (route.kind === 'area-map') return null;
  if (route.kind === 'area') return null;
  if (route.kind === 'character') return state.workspace?.type === 'character' ? state.workspace.conversationVariantId : null;
  if (route.kind === 'contacts') return state.workspace?.type === 'contacts' ? state.workspace.conversationVariantId : null;
  if (route.kind === 'story') return state.workspace?.type === 'story' ? state.workspace.conversationOwner : null;
  return state.conversationVariantId;
}

export function createGameWorkspaceFrame(ctx: UIContext, state: PanelState): WorkspaceFrameSpec {
  const variantId = state.conversationVariantId;
  const replay = state.storyReplay?.owner === variantId && state.storyReplay.replayId ? state.storyReplay : undefined;
  const conversation = variantId ? {
    owner: variantId,
    entries: replay ? replay.entries : state.studentChats[variantId] ?? [],
    chatTexts: replay ? replay.chatTexts : state.studentChatTexts[variantId] ?? [],
  } : undefined;
  const activityHeading = renderRegionDecoration(ctx, 'centerPanel') + (conversation
    ? renderConversationColumnHeader(ctx, variantId!)
    : renderGameColumnActions(ctx, 'activity', state.centerTab, [{ id: 'chat', label: '聊天' }, { id: 'log', label: '日志' }]));
  const activity = !conversation && state.centerTab === 'log'
    ? createLogColumn(ctx, { key: 'activity', width: 'var(--workspace-center-width)', workspaceOwner: 'game', heading: activityHeading, appearance: { slot: 'center', className: 'center-panel ui-cluster--center-panel' } })
    : createChatColumn(ctx, {
        key: 'activity', heading: activityHeading,
        owner: conversation?.owner ?? null,
        entries: replay?.entries ?? conversation?.entries ?? state.chatEntries,
        chatTexts: replay?.chatTexts ?? conversation?.chatTexts ?? state.chatTexts,
        sendState: replay ? ctx.game.story.getReplaySendState(replay.replayId!) : ctx.game.story.getSendState(variantId ?? undefined),
        sendGate: state.sendGate ?? null,
        storyGate: state.storyGate ?? null,
        openingBanner: state.openingBanner ?? null,
        replayId: replay?.replayId,
        appearance: { width: 'var(--workspace-center-width)', workspaceOwner: 'game', slot: 'center', className: `center-panel ui-cluster--center-panel${conversation ? ' conversation-panel' : ''}`, hostId: conversation ? 'centerPanel.conversation' : 'centerPanel.chat', themeScope: conversation ? 'center.conversation' : 'center.chat', surface: 'panel', scroll: 'none' },
      });
  const toolHeading = renderGameColumnActions(ctx, 'tools', state.rightTab, [
    { id: 'spot', label: '设施' }, { id: 'character', label: '学生' }, { id: 'enh', label: '强化' }, { id: 'other', label: '其他' },
  ]);
  const toolOptions = { key: 'tools', width: 'var(--workspace-right-width)', workspaceOwner: 'game', heading: toolHeading, appearance: { width: 'var(--workspace-right-width)', workspaceOwner: 'game', slot: 'right' as const, className: 'right-panel ui-cluster--right-panel', surface: 'panel' as const, scroll: 'none' as const } };
  const tools = state.rightTab === 'character'
    ? createCharacterColumn(ctx, { key: 'tools', heading: toolHeading, appearance: toolOptions.appearance, variantId: state.selectedVariantId })
    : state.rightTab === 'enh'
      ? createEnhancementsColumn(ctx, { ...toolOptions, showResources: true })
      : state.rightTab === 'other'
        ? createInventoryEffectsColumn(ctx, { ...toolOptions, appearance: { ...toolOptions.appearance, scroll: 'content' } })
        : createFacilitiesColumn(ctx, { ...toolOptions, showResources: true });
  return {
    id: 'game',
    panelAliases: { left: ['area-navigation'], center: ['activity'], right: ['tools'] },
    columns: [
      { ...createAreaNavigationColumn(ctx, state, { key: 'area-navigation', width: 'var(--workspace-left-width)', workspaceOwner: 'game' }), slot: 'left' },
      activity,
      tools,
    ],
  };
}

/** One frame projection for regular Legacy pages, shared by full mount and local
 * column refresh. Local refresh does not build HUD, footer or offscreen shell DOM. */
function ordinaryWorkspaceFrame(ctx:UIContext,route:WorkspaceRoute,state:PanelState):{frame:WorkspaceFrameSpec;footerNote:string}|undefined {
  if(route.kind==='area')return {frame:createAreaWorkspaceFrame(ctx,route.areaId,state),footerNote:'区域工作区 · 当前区域'};
  if(route.kind==='service'){
    if(route.page==='settings')return {frame:createSettingsWorkspaceFrame(ctx,state),footerNote:'SETTINGS WORKSPACE · LOCAL SERVICES'};
    if(route.page==='inventory')return {frame:createInventoryWorkspaceFrame(ctx,state),footerNote:'INVENTORY WORKSPACE · LOCAL SORTING'};
    if(route.page==='datapack'||route.page==='saves'||route.page==='records')return {frame:createServiceWorkspaceFrame(ctx,route.page,state),footerNote:'服务工作区 · 只读视图'};
    // A Next-only service does not inherit an unrelated Legacy service as fallback.
    return {frame:{id:'service-unavailable',columns:[{key:'center',slot:'center',width:'minmax(0,1fr)',workspaceOwner:'service-unavailable',
      hostId:'centerPanel.service.unavailable',themeScope:'center.service.unavailable',surface:'panel',className:'service-column service-main',
      header:'<strong>当前服务</strong>',content:'<p>此服务暂未提供旧版界面。可切换新版界面继续，或返回游戏。</p><button type="button" class="toolbar-button" data-service="game">返回游戏</button>'}]},footerNote:'当前渲染方式不支持该服务'};
  }
  if(route.kind==='shop'&&state.workspace?.type==='shop')return {frame:createShopWorkspaceFrame(ctx,state.workspace),footerNote:'SPOT FUNCTION · SHOP WORKSPACE'};
  if(route.kind==='character'&&state.workspace?.type==='character')return {frame:createCharacterWorkspaceFrame(ctx,state.workspace,state),footerNote:'CHARACTER SERVICE · WORKSPACE'};
  if(route.kind==='contacts'&&state.workspace?.type==='contacts')return {frame:createContactsWorkspaceFrame(ctx,state.workspace,state),footerNote:'CONTACTS SERVICE · WORKSPACE'};
  if(route.kind==='story'&&state.workspace?.type==='story')return {frame:createStoryWorkspaceFrame(ctx,state.workspace,state),footerNote:'STORY SERVICE · WORKSPACE'};
  if(route.kind==='story-editor'||route.kind==='world-editor'||route.kind==='map'||route.kind==='map-entry'||route.kind==='operation'||route.kind==='area-map'&&state.areaMapSession?.sessionId===route.sessionId)return;
  return {frame:createGameWorkspaceFrame(ctx,state),footerNote:'TS-HTML ENGINE · NO NETWORK'};
}
export function collectWorkspaceFrames(ctx:UIContext,route:WorkspaceRoute,state:PanelState):void{
  const regular=ordinaryWorkspaceFrame(ctx,route,state);
  if(regular){ctx.workspaceColumns?.(regular.frame);return;}
  // Specialized legacy region renderers register their own frames; the caller
  // uses their dedicated refresh paths and this is only explicit recovery.
  if(route.kind!=='story-editor'&&route.kind!=='world-editor')renderWorkspaceBody(ctx,route,state);
}

function renderWorkspaceBody(ctx: UIContext, route: WorkspaceRoute, state: PanelState,
  editorWorkbenchProjection?: EditorWorkbenchProjection): { body: string; footerNote: string } {
  if (route.kind === 'story-editor' || route.kind === 'world-editor') {
    if (!editorWorkbenchProjection) throw new Error('An open Editor Workbench must provide its live composition projection.');
    return { body: renderEditorWorkspace(ctx, editorWorkbenchProjection.chrome,
      renderEditorWorkspaceFrame(ctx, editorWorkbenchProjection.frame)),
      footerNote: route.kind === 'world-editor' ? '世界编辑器' : 'Story 编辑器 · 本地草稿' };
  }
  if (route.kind === 'area-map' && state.areaMapSession?.sessionId === route.sessionId) {
    return { body: renderAreaMapWorkspace(ctx, state.areaMapSession, state), footerNote: '区域地图' };
  }
  if(route.kind==='map-entry'){
    const entryView=ctx.game.mapRun.getEntryView(route.mapId);
    return {body:renderMapEntryWorkspace(ctx,route.mapId,entryView,state),footerNote:'地图探索 · 行前准备'};
  }
  const regular=ordinaryWorkspaceFrame(ctx,route,state);
  if(regular)return {body:renderWorkspaceFrame(ctx,regular.frame),footerNote:regular.footerNote};
  if (route.kind === 'operation') {
    const workspace = state.workspace?.type === 'operation' && state.workspace.runId === route.runId
      ? state.workspace
      : null;
    const operationView = workspace ? ctx.game.operationEntry.getView(route.runId) : null;
    return { body: renderOperationWorkspace(ctx, operationView), footerNote: '游乐园试玩 · 本地行动记录' };
  }
  if (route.kind === 'map') {
    const mapView = ctx.game.mapRun.getWorkspaceView(route.runId);
    return { body: renderMapWorkspace(ctx, route.runId, mapView), footerNote: '地图探索 · 当前进度' };
  }
  return { body: renderWorkspaceFrame(ctx,createGameWorkspaceFrame(ctx,state)), footerNote: 'TS-HTML ENGINE · NO NETWORK' };
}

export function renderWorkspace(ctx: UIContext, route: WorkspaceRoute, state: PanelState,
  editorTheme?: import('./editor-workspace-appearance').EditorWorkspaceTheme,
  editorWorkbenchProjection?: EditorWorkbenchProjection, preferredNext = false): string {
  const rendered = renderWorkspaceBody(ctx, route, state, editorWorkbenchProjection);
  return `
    <main class="console-shell">
      ${renderHeader(ctx, { studentVariantId: studentVariantId(route, state), editorTheme, extraActions: preferredNext && !editorTheme ? '<small class="game-page-fallback" data-game-page-fallback>Legacy · 当前内容仍用旧界面</small>' : undefined })}
      <div class="workspace-page-content">${rendered.body}</div>
      <footer><span>ARONA CLICKER / LOCAL PROTOTYPE</span><span>${rendered.footerNote}</span></footer>
    </main>`;
}
