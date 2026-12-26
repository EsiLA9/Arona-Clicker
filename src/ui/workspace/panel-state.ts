import type { ChatEntry, ChatTextEntry } from '../flow/flow-entry';
import type { InventoryWorkspaceState } from '../utilities/inventory-view';
import type { DatapackWorkspaceState } from '../../arona-clicker/services/runtime/pack-configuration-session';
import type { RuntimeDatapackEditorState } from '../runtime-editor/state';
import type { NextGachaPageState, NextSettingsSection, NextSettingsDetail } from './page-local-state';
import type { WorkspaceState, StoryReplayState } from './workspace-state';
import { createWorkspaceNavigation, type WorkspaceNavigationState, type WorkspaceServicePage } from './workspace-router';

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
  /** UI-only facility focus within the Next Area detail. */
  nextAreaSpotId?:string;
  nextAreaEnhancementId?:string;
  nextAreaEnhancementFeedback?:{id:string;text:string};
  /** UI-only navigation session; never included in PlayerState or save data. */
  areaMapSession?: import('./area-map-session').AreaMapSession;
  /** 当前顶层服务工作区；game = 正常游玩三栏。 */
  service?: 'game' | WorkspaceServicePage;
  datapackWorkspace?: DatapackWorkspaceState;
  runtimeDatapackEditor?: RuntimeDatapackEditorState;
  /** Runtime Editor 面板是否实际打开；仅用于服务页表现当前编辑目标。 */
  runtimeEditorPanelOpen?: boolean;
  workspaceNavigation?: WorkspaceNavigationState;
  /** UI-only binding to the facility entry that opened the current MapRun prep flow. */
  mapEntrySource?: MapEntrySourceBinding;
  /** Synchronous guard against duplicate MapRun start submissions. */
  mapEntrySubmitting?: boolean;
  fieldTripPartySelection?: {mapId:string;characterIds:readonly string[];rearIds?:readonly string[]};
  inventoryWorkspace?: InventoryWorkspaceState;
  nextGacha?: NextGachaPageState;
  nextSettingsSection?:NextSettingsSection;
  nextSettingsCanPersist?:boolean;
  nextSettingsDetail?:NextSettingsDetail;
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

/**
 * Fresh controller-owned state. Drafts and page-specific sessions are opt-in.
 * Read/unread and the actual mounted resource lifetime remain owned by the host.
 */
export function createPanelState(): PanelState {
  return {
    service: 'game',
    leftTab: 'area',
    centerTab: 'chat',
    rightTab: 'spot',
    chatEntries: [],
    chatTexts: [],
    selectedVariantId: null,
    conversationVariantId: null,
    studentChats: {},
    studentChatTexts: {},
    storyNavPath: [],
    storyGate: null,
    openingBanner: null,
    workspaceNavigation: createWorkspaceNavigation(),
  };
}

/** Reset the same session data in place. Host release, replay cancellation and
 * editor lifecycle precede this; a replacement instance starts at the game route, independently of renderer preference. */
export function resetPanelSessionState(state: PanelState): void {
  const defaults = createPanelState();
  Object.assign(state, {
    nextAreaSpotId: undefined,
    nextAreaEnhancementId: undefined,
    nextAreaEnhancementFeedback: undefined,
    service:defaults.service,
    workspaceNavigation: defaults.workspaceNavigation,
    leftTab: defaults.leftTab,
    centerTab: defaults.centerTab,
    rightTab: defaults.rightTab,
    workspace: undefined,
    chatEntries: defaults.chatEntries,
    chatTexts: defaults.chatTexts,
    inventoryWorkspace: undefined,
    nextGacha: undefined,
    conversationVariantId: defaults.conversationVariantId,
    selectedVariantId: defaults.selectedVariantId,
    studentChats: defaults.studentChats,
    studentChatTexts: defaults.studentChatTexts,
    storyNavPath: defaults.storyNavPath,
    storyReplay: undefined,
    storyGate: defaults.storyGate,
    openingBanner: defaults.openingBanner,
    sendGate: null,
  });
}
