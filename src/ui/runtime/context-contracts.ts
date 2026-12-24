import type { ConsumerTheme, ThemeConsumerInput } from '../presentation/next-consumer-bindings';
import type { GameView } from '../../arona-clicker/contracts/runtime/view';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { BackgroundView, BackgroundInk, PresentationView } from '../presentation/view-contracts';
import type { ViewFormatting } from '../presentation/view-format';
import type { PresentationHostState, PresentationTextColorMode } from '../../engine/types/theme';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';

export interface PresentationHostStateResult {
  background: BackgroundView;
  protection?: boolean;
  textColorMode: PresentationTextColorMode;
  source: 'state' | 'default' | 'parent' | 'auto';
  /** 宿主自身背景图层的合成代表色；无自有背景层时为 null（此时沿用 auto 语义色）。 */
  ink: BackgroundInk | null;
}

/**
 * 组件层可见的游戏只读门面：仅暴露渲染所需的状态读取与查询系统，
 * 不含写入口（mutations / 各命令门面 / 生命周期 / 存档）。
 * 写操作一律由 controller 层经 GameCommands 发起（架构纪律 #4）。
 */
/**
 * Map 工作区的 UI 临时信息流：Controller 持有真正的 Run 级流实例，
 * 缺失时渲染层只使用 detached View 的基线（无查询与会话观察）。
 */
export interface MapFlowReader {
  entriesFor(runId: string, view: import('../../arona-clicker/contracts/runtime/runtime').MapRunWorkspaceView, ctx: UIContext): readonly import('../flow/flow-entry').FlowEntry[];
}

export interface UIContext extends ViewFormatting {
  next?: ConsumerTheme;
  previewThemeInput?:ThemeConsumerInput;
  /** Optional render collector; owns UI instances, never game state. */
  workspaceColumns?: (spec: import('../workspace/workspace-frame-contracts').WorkspaceFrameSpec) => void;
  game: GameReadModel;
  /** Current revision-scoped authoring files; renderers use it for search and reference candidates. */
  authoringProjectIndex?: AuthoringProjectIndex;
  /** History can navigate explicitly to a current reference; it never borrows that target's displayed data. */
  historicalAuthorFile?: import('../workspace/author-view-contracts').AuthorFileView;
  world: GameReadModel['world'];
  view: GameView;
  saveExists: boolean;
  /** 仅 Map 工作区渲染使用；其他调用方保持缺省。 */
  mapFlow?: MapFlowReader;
  background: BackgroundView;
  presentation: PresentationView;
  /** 选择页主题投影策略；撤离到重选页时不把运行快照中的当前 Area 叠到 Init 预览上。 */
  selectorThemePolicy?: { includeResumedArea: boolean };
  entityPresentation?: GameReadModel['entityPresentation'];
  /** 宿主背景使用自有图层或按 ThemeTree 生成的语义底色；需要页面底图时显式传 inheritGlobal=true。 */
  backgroundForHost(hostId: string, inheritGlobal?: boolean, state?: PresentationHostState): BackgroundView;
  presentationHostState(hostId: string, state?: PresentationHostState, vars?: BackgroundView['themeVars']): PresentationHostStateResult;
  textColorModeForHost(hostId: string, state?: PresentationHostState): PresentationTextColorMode;
  hoverTextColorModeForHost(hostId: string): PresentationTextColorMode;
}
