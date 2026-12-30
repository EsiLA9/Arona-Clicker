export type WorkspaceSlot = 'left' | 'center' | 'right';
export type WorkspaceLayoutPreset = 'default' | 'center-heavy';
export type WorkspaceComposition = 'columns' | 'left-center' | 'center-right' | 'all';
export type WorkspaceResponsiveProfile = 'default' | 'two-column' | 'single-column' | 'pane-switch';
export type WorkspaceScrollMode = 'auto' | 'content' | 'none';
export type WorkspaceScrollOwner = 'workspace-body' | 'content-region' | 'delegated';
export type WorkspaceSurface = 'panel' | 'none';
export interface WorkspaceColumnBinding {
  afterContentUpdate?(): void;
  dispose(): void;
}
export type WorkspaceColumnBindingResult = void | (() => void) | WorkspaceColumnBinding;
export interface WorkspaceColumnSpec {
  /** Legacy appearance name, never the physical position or instance identity. */
  slot?: WorkspaceSlot;
  key?: string;
  definitionId?: string;
  bindingKey?: string;
  /** On an exact markup match, a changed immutable ownership lease only rebinds handlers. */
  rebindPreservingDOM?: boolean;
  width?: string;
  onBack?: (() => void) | null;
  backSelector?: string;
  actions?: import('./column-actions').ColumnActions;
  bind?: (root: HTMLElement, signal: AbortSignal) => WorkspaceColumnBindingResult;
  /** 稳定的业务语义，供主题编辑器和后续工作区扩展识别；不参与布局。 */
  role?: string;
  /** 当前列的 Workspace owner；用于 DOM 身份检查和刷新边界诊断。 */
  workspaceOwner?: string;
  hostId: string;
  themeScope?: string;
  className?: string;
  /** 列是否拥有统一外层 Panel surface；Game 旧面板由列内业务 Panel 自己持有。 */
  surface?: WorkspaceSurface;
  visible?: boolean;
  scroll?: WorkspaceScrollMode;
  header?: string;
  /** Fixed content outside the independently scrolling column body. */
  footer?: string;
  /** Fixed layer over the body viewport, outside its scrolling content. */
  bodyOverlay?: string;
  content: string;
}
export interface WorkspaceLayoutSpec {
  preset?: WorkspaceLayoutPreset;
  responsive?: WorkspaceResponsiveProfile;
  /** Render only the retained columns; callers place absorbed content in the retained slot explicitly. */
  composition?: WorkspaceComposition;
}
interface WorkspaceFrameBase {
  panelAliases?: Partial<Record<WorkspaceSlot, readonly string[]>>;
  /** Optional mount namespace when two instances use the same workspace design. */
  instanceId?: string;
  /** Specialized keyed renderers (Map/Operation) keep ownership of their internal patches. */
  updates?: 'columns' | 'external';
  id: string;
  onBack?: (() => void) | null;
  layout?: WorkspaceLayoutSpec;
  /** Optional shared surface nodes appended as direct children after the frame columns. */
  overlay?: string;
}
export type WorkspaceFrameSpec = WorkspaceFrameBase & (
  | { columns: readonly WorkspaceColumnSpec[] }
  | { left: WorkspaceColumnSpec; center: WorkspaceColumnSpec; right: WorkspaceColumnSpec }
);
/** Layout-only entry point for tools whose columns own their surface and theme. */
export interface WorkspaceLayoutMarkupSpec {
  instanceId?: string;
  id: string;
  columns: readonly string[];
  className?: string;
  layout?: WorkspaceLayoutSpec;
  overlay?: string;
  widths?: readonly string[];
}
