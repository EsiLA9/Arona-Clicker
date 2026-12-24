import { UIContext } from '../../runtime/context';
import { ChatEntry, ChatTextEntry } from '../story/story';
import type { ShopSession } from '../../controller/shop-session';
import type { ShopConfirmation } from '../../../arona-clicker/contracts/economy/shop-query';
import type { InventoryWorkspaceState } from '../../utilities/inventory-view';
import type { NextGachaPageState } from '../character/next-gacha-page';
import type { DatapackWorkspaceState } from '../../workspace/datapack-workspace-state';
import type { RuntimeDatapackEditorState } from '../../runtime-editor/state';
import { renderWorkspace } from '../../workspace/workspace-renderer';
import { selectGamePage, type GamePageResolution } from '../../workspace/game-page-renderers';
import { resolveCurrentWorkspaceRoute, type WorkspaceLocation, type WorkspaceNavigationState, type WorkspaceRoute } from '../../workspace/workspace-router';

export type { DatapackWorkspaceSection } from '../../../arona-clicker/services/runtime/datapack-workspace-view';
export type { DatapackWorkspaceState } from '../../workspace/datapack-workspace-state';
export type { RuntimeDatapackEditorState } from '../../runtime-editor/state';
export type { WorkspaceLocation, WorkspaceNavigationState, WorkspaceRoute } from '../../workspace/workspace-router';

export interface MapEntrySourceBinding {
  readonly spotId: string;
  readonly functionalityId: string;
  readonly mapId: string;
}

/** 底部按钮门控阶段（§4 页级节奏）：typing = 对方打字中；pause = 连发停顿拍；thinking = 等待按钮操作。 */
export type SendGatePhase = 'typing' | 'pause' | 'thinking';

/** 开幕标题横幅快照：标题 + 呼出时刻（render 重建元素时按 startedAt 断点续播 CSS 动画，见 story-gate.ts）。 */
export interface ActiveBanner {
  title: string;
  startedAt: number;
}

/** 剧情入口确认浮层（点击剧情入口后等待确认；确认/取消动作见 controller-actions-story）。 */
export interface StoryGateState {
  /** 待进入的剧情入口 id（ActiveStoryEntry.id）。 */
  storyId: string;
  /** 目标沙盒（VariantId）；null = 全局聊天流。 */
  owner: string | null;
  /** 确认后的启动方式：active = startActiveStory / replay = replayStory / card = startCardStory。 */
  mode: 'active' | 'replay' | 'card';
  sourceRunId?: string;
  sourceOwner?: string | null;
  sourceReplayId?: string;
  sourceToken?: string;
}

export interface PanelState {
  /** Independent authoring drafts; never included in PlayerState / SaveData. */
  storyEditor?: import('../../story-editor/model').StoryEditorState;
  /** UI-only facility focus within the Next Area detail. */
  nextAreaSpotId?:string;
  nextAreaEnhancementId?:string;
  nextAreaEnhancementFeedback?:{id:string;text:string};
  /** UI-only navigation session; never included in PlayerState or save data. */
  areaMapSession?: import('../../workspace/area-map-session').AreaMapSession;
  /** 当前顶层服务工作区；game = 正常游玩三栏。 */
  service?: 'game' | 'settings' | 'inventory' | 'datapack' | 'saves' | 'records';
  datapackWorkspace?: DatapackWorkspaceState;
  runtimeDatapackEditor?: RuntimeDatapackEditorState;
  /** Runtime Editor 面板是否实际打开；仅用于服务页表现当前编辑目标。 */
  runtimeEditorPanelOpen?: boolean;
  workspaceNavigation?: WorkspaceNavigationState;
  /** UI-only binding to the facility entry that opened the current MapRun prep flow. */
  mapEntrySource?: MapEntrySourceBinding;
  /** Synchronous guard against duplicate MapRun start submissions. */
  mapEntrySubmitting?: boolean;
  inventoryWorkspace?: InventoryWorkspaceState;
  nextGacha?: NextGachaPageState;
  nextSettingsSection?:import('../settings/next-settings-page').NextSettingsSection;
  nextSettingsCanPersist?:boolean;
  nextSettingsDetail?:import('../settings/next-settings-page').NextSettingsDetail;
  leftTab: string;
  centerTab: string;
  rightTab: string;
  chatEntries: ChatEntry[];
  /** 演出专用文本覆盖层（showChatText，一般聊天流）。 */
  chatTexts: ChatTextEntry[];
  /** 通讯录当前选中的差分 id（驱动右栏培养面板）。 */
  selectedVariantId: string | null;
  /**
   * 对话空间：当前打开的学生差分 id（null = 一般聊天）。
   * 打开时中栏整体替换为该学生的对话视图（含顶部返回栏）。
   */
  conversationVariantId: string | null;
  /** 每个学生各自的聊天流（对话空间复用聊天流机制，按学生恢复语境）。 */
  studentChats: Record<string, ChatEntry[]>;
  /** 每个学生各自的演出专用文本覆盖层。 */
  studentChatTexts: Record<string, ChatTextEntry[]>;
  /** 重播 UI 临时流；不并入主聊天或学生聊天历史。 */
  storyReplay?: StoryReplayState;
  /** 未读消息计数接口（对话空间就绪队列条数，由 controller 提供）。 */
  getUnread?: (variantId: string) => number;
  /**
   * 底部按钮门控阶段（§4 页级节奏，render 前由 ChatStream 计算当前活跃流）：
   * typing = 对方消息未送达；pause = 连发停顿拍；thinking = 等待按钮操作。
   * 三阶段内按钮均无文案、不可推进、点击仅加速 0.1s/次。
   */
  sendGate?: SendGatePhase | null;
  /** 故事层级导航路径：[]=分类选择，['main']=主线篇，['main','part_1']=主线篇1章，['main','part_1','ch_1']=项。 */
  storyNavPath: string[];
  /** 剧情入口确认浮层（非 null 时中心聊天窗格叠加确认浮层，确认才真正启动剧情）。 */
  storyGate?: StoryGateState | null;
  /** 当前活跃流的开幕标题横幅（render 前由 ChatStream.activeBanner 计算；null = 无）。 */
  openingBanner?: ActiveBanner | null;
  /** 当前接管三栏的临时功能工作区；Shop 是首个实现。 */
  workspace?: WorkspaceState;
}

export type WorkspaceReturnContext = WorkspaceLocation;
export type ShopReturnContext = WorkspaceLocation;

export interface ShopFeedEntry {
  kind: 'enter' | 'add' | 'remove' | 'checkout' | 'error' | 'cancel';
  text: string;
}

export interface ShopWorkspaceState {
  type: 'shop';
  spotId: string;
  shopId: string;
  session: ShopSession;
  displayedOffer?: { revision: number; confirmation: ShopConfirmation };
  /** Next view choice; the only basket remains session. */
  selectedEntryId?: string;
  rightMode?: 'detail' | 'basket';
  detailQuantity?: number;
  checkoutSubmitting?: boolean;
  checkoutUnconfirmed?: string;
  feed: ShopFeedEntry[];
  returnContext: ShopReturnContext;
  themeId: string;
}

export interface CharacterWorkspaceState {
  type: 'character';
  variantId: string;
  conversationVariantId: string | null;
  returnContext: ShopReturnContext;
}

export interface ContactsWorkspaceState {
  type: 'contacts';
  selectedVariantId: string | null;
  conversationVariantId: string | null;
  returnContext: WorkspaceReturnContext;
}

export interface StoryWorkspaceState {
  type: 'story';
  navPath: string[];
  subroute: 'overview' | 'archive';
  selectedEntryId: string | null;
  directoryEntryId?: string;
  conversationOwner: string | null;
  mode: 'overview' | 'playing';
  returnContext: WorkspaceReturnContext;
}

export interface StoryReplayState {
  /** Exact source directory for a confirmed independent replay; never persisted. */
  returnWorkspace?:StoryWorkspaceState;
  /** False for a formal channel: its entries reference the current conversation history. */
  isReplay?: boolean;
  entryId: string;
  owner: string | null;
  context?: import('../../../data-services/contracts/story-node').StoryStartContext;
  replayId?: string;
  runId?: string;
  completed?: boolean;
  entries: ChatEntry[];
  chatTexts: ChatTextEntry[];
}

export interface OperationWorkspaceState {
  type: 'operation';
  runId: string;
  returnContext: WorkspaceReturnContext;
}

export type WorkspaceState = ShopWorkspaceState | CharacterWorkspaceState | ContactsWorkspaceState | StoryWorkspaceState | OperationWorkspaceState;

/** Resolve once, before any page implementation or Legacy chrome is generated. */
export function resolveAppRoute(state:PanelState): WorkspaceRoute {
  const workspace = state.workspace;
  const legacyWorkspace = workspace
    ? workspace.type === 'shop'
      ? { type: 'shop' as const, sessionId: `${workspace.spotId}:${workspace.shopId}` }
      : workspace.type === 'character'
        ? { type: 'character' as const, variantId: workspace.variantId }
        : workspace.type === 'contacts'
          ? { type: 'contacts' as const }
          : workspace.type === 'story'
            ? { type: 'story' as const, sessionId: workspace.conversationOwner ?? undefined }
            : { type: 'operation' as const, runId: workspace.runId }
    : null;
  return resolveCurrentWorkspaceRoute(state.workspaceNavigation, { service: state.service, workspace: legacyWorkspace });
}

export function renderAppShell(ctx: UIContext, state: PanelState,
  editorTheme?: import('../../workspace/editor-workspace-appearance').EditorWorkspaceTheme,
  editorWorkbenchProjection?: import('../../workspace/editor-workbench').EditorWorkbenchProjection,
  page: GamePageResolution = selectGamePage('legacy',resolveAppRoute(state)),
): string {
  if(page.renderer==='next') return page.implementation.render(ctx,state,page.route);
  return renderWorkspace(ctx,page.route,state,editorTheme,editorWorkbenchProjection,page.preference==='next');
}
