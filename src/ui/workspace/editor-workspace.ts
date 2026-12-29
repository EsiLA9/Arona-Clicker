import { patchEditorDOM } from './editor-dom';
import { editorToolIcon, renderEditorRibbonGroups, type EditorRibbonGroup } from './editor-ribbon';
export { editorToolIcon } from './editor-ribbon';
import { captureWorkspaceColumnScroll, restoreWorkspaceColumnScroll } from '../interaction/workspace-scroll';
import { bindOverlayScrollbars, renderOverlayScrollbar } from '../interaction/overlay-scrollbar';
import type { PackCatalogReadModel, PackOrganizationStatus } from '../../arona-clicker/contracts/runtime/runtime';
import type { WorkspaceSlot } from './workspace-frame-contracts';
import type { UIContext } from '../runtime/context';
import { LocalStorageAdapter } from '../../data-services/persistence/storage-adapter';

export type EditorWorkspaceMode = 'classic' | 'advanced';
export type EditorWorkspaceView = 'three' | 'browse' | 'focus';
export type EditorWorkspaceEdge = 'left' | 'right';
type EditorRibbonDensity = 'compact' | 'expanded';

const layoutKey = 'acprogram.editor-layout.v1';
const resumeKey = 'acprogram.resume-advanced-editor';
const viewPreferenceKey = 'acprogram.editor-view-preferences.v1';
// Only presentation choices are eligible. Entity enums, history, and selected
// objects remain owned by the declaration or individual browse instance.
const viewChoices = {
  'areaMaps.right.inspector': ['overview','relations'],
  'pic.center.background': ['checker','light','dark'],
  'story.left.view': ['directory','cast'],
  'story.right.inspector': ['overview','relations','flags'],
  'story.right.designer': ['basic','appearance','performance'],
  'entry.center.page': ['basic','rewards','gates','organize'],
  'pack.center.scope': ['classic','development'],
} as const;
type ViewKey = keyof typeof viewChoices;
type ViewChoice<K extends ViewKey> = (typeof viewChoices)[K][number];
const storage = new LocalStorageAdapter();
export const editorDefaultWidths = { left: 300, right: 320 };
export const editorWidth = (width: number): number => Math.max(150, Math.min(720, Math.round(width)));

export interface EditorLayoutState {
  mode: EditorWorkspaceMode;
  neo: boolean;
  ribbon: EditorRibbonDensity;
  view: EditorWorkspaceView;
  widths: Record<EditorWorkspaceEdge, number>;
}

const defaults = (): EditorLayoutState => ({ mode: 'advanced', neo: false, ribbon: 'expanded', view: 'three', widths: { ...editorDefaultWidths } });

function preferenceRecord(key: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(storage.get(key) ?? 'null');
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
  } catch { return undefined; }
}

function applyRecord(state: EditorLayoutState, record: Record<string, unknown> | undefined): void {
  if (!record) return;
  // The product now opens only the advanced workbench; retain other saved layout preferences.
  state.neo = record.neo === true;
  if (record.ribbon === 'compact' || record.ribbon === 'expanded') state.ribbon = record.ribbon;
  // Layout presets are no longer a user tool; old preset preferences must not hide panes on startup.
  const widths = record.widths && typeof record.widths === 'object' ? record.widths as Record<string, unknown> : {};
  for (const edge of ['left', 'right'] as const) {
    if (typeof widths[edge] === 'number' && Number.isFinite(widths[edge])) state.widths[edge] = editorWidth(widths[edge]);
  }
}

function persistLayout(state: EditorLayoutState): boolean {
  try { storage.set(layoutKey, JSON.stringify(state)); return true; }
  catch { /* Layout remains usable with session-only preferences. */ return false; }
}

export class EditorLayoutService {
  private value = defaults();
  private readonly sessionViewPreferences: Partial<Record<ViewKey,string>> = {};
  viewChoice<K extends ViewKey>(key: K): ViewChoice<K> {
    const value = this.sessionViewPreferences[key] ?? preferenceRecord(viewPreferenceKey)?.[key];
    return ((viewChoices[key] as readonly unknown[]).includes(value) ? value : viewChoices[key][0]) as ViewChoice<K>;
  }
  setViewChoice<K extends ViewKey>(key: K, value: ViewChoice<K>): void {
    if (!(viewChoices[key] as readonly unknown[]).includes(value)) return;
    if (this.viewChoice(key) === value) return;
    try {
      storage.set(viewPreferenceKey, JSON.stringify({ ...preferenceRecord(viewPreferenceKey), [key]:value }));
      delete this.sessionViewPreferences[key];
    }
    catch { this.sessionViewPreferences[key] = value; }
  }
  private readonly widthListeners = new Set<() => void>();

  constructor() { applyRecord(this.value, preferenceRecord(layoutKey)); }

  shouldResumeEditor(): boolean {
    try { return storage.get(resumeKey) === '1'; }
    catch { return false; }
  }

  rememberSurface(inEditor: boolean): void {
    try {
      if (inEditor && this.value.mode === 'advanced') storage.set(resumeKey, '1');
      else storage.remove(resumeKey);
    } catch { /* Storage is optional for navigation. */ }
  }

  onWidthChange(listener: () => void, signal: AbortSignal): void {
    if (signal.aborted) return;
    this.widthListeners.add(listener);
    signal.addEventListener('abort', () => this.widthListeners.delete(listener), { once: true });
  }

  get state(): Readonly<EditorLayoutState> {
    return { ...this.value, widths: { ...this.value.widths } };
  }

  setNeo(neo: boolean): void { this.value.neo = neo; persistLayout(this.value); }
  setMode(mode: EditorWorkspaceMode): void { this.value.mode = mode; persistLayout(this.value); }
  setView(view: EditorWorkspaceView): void { this.value.view = view; persistLayout(this.value); }
  setRibbon(ribbon: EditorRibbonDensity, persist = true): void {
    this.value.ribbon = ribbon;
    if (persist) persistLayout(this.value);
  }
  setWidth(edge: EditorWorkspaceEdge, width: number, persist = true): void {
    const value = editorWidth(width);
    const changed = this.value.widths[edge] !== value;
    this.value.widths[edge] = value;
    if (persist) persistLayout(this.value);
    if (changed) for (const listener of this.widthListeners) listener();
  }
}

export const editorLayout = new EditorLayoutService();

const frameFolds = new WeakMap<HTMLElement, Set<EditorWorkspaceEdge>>();
const unfolded: ReadonlySet<EditorWorkspaceEdge> = new Set();
export function editorWorkspaceFoldedEdges(shell: HTMLElement): ReadonlySet<EditorWorkspaceEdge> {
  return frameFolds.get(shell) ?? unfolded;
}

export function setEditorWorkspaceFolded(shell: HTMLElement, edge: EditorWorkspaceEdge, folded: boolean): void {
  if (!folded) { frameFolds.get(shell)?.delete(edge); return; }
  let edges = frameFolds.get(shell);
  if (!edges) frameFolds.set(shell, edges = new Set());
  edges.add(edge);
}

const editorCenterMinWidth = 340;
const editorPaneInsetTotal = 12;
const foldedTrack = 8;
const editorEdges = ['left', 'right'] as const;
const otherEdge = (edge: EditorWorkspaceEdge): EditorWorkspaceEdge => edge === 'left' ? 'right' : 'left';

function sideBudget(stageWidth: number, foldedCount = 0): number {
  return Math.max(0, stageWidth - editorCenterMinWidth - editorPaneInsetTotal - foldedTrack * foldedCount);
}

export function actualEditorWidths(
  stageWidth: number, widths: EditorLayoutState['widths'], view: EditorWorkspaceView,
  folded?: ReadonlySet<EditorWorkspaceEdge>,
): EditorLayoutState['widths'] {
  if (view === 'focus') return { left: 0, right: 0 };
  if (view === 'browse') return { left: Math.min(widths.left, sideBudget(stageWidth)), right: 0 };
  const left = folded?.has('left') ? 0 : widths.left;
  const right = folded?.has('right') ? 0 : widths.right;
  const available = sideBudget(stageWidth, folded?.size);
  const scale = left + right > available ? available / (left + right) : 1;
  return {
    left: folded?.has('left') ? foldedTrack : left * scale,
    right: folded?.has('right') ? foldedTrack : right * scale,
  };
}

type EditorWorkspaceRailEntry = { id: string; name: string; icon: string };
export type EditorWorkspaceRailItem = EditorWorkspaceRailEntry
  & ({ kind: 'navigation'; active: boolean } | { kind: 'command' });

export interface EditorWorkspaceChrome {
  exitLabel?: string;
  layout: Readonly<EditorLayoutState>;
  viewOverride?: EditorWorkspaceView;
  temporaryView: boolean;
  instancesVisible?: boolean;
  instanceSequence?: 'instances-recent' | 'instances-all';
  edges: readonly EditorWorkspaceEdge[];
  workTypes: readonly EditorWorkspaceRailItem[];
  instances: readonly { id: string; title: string; typeLabel?: string; label?: string; icon?: string; status?: string; active: boolean; locatable?: boolean; typeLocatable?: boolean }[];
  canDuplicate: boolean;
  canReturn?: boolean;
  ribbon: readonly EditorRibbonGroup[];
  ribbonNotice?: string;
  status: string;
}

export function editorWorkspaceEdges(slots: readonly WorkspaceSlot[]): EditorWorkspaceEdge[] {
  return slots.filter((slot): slot is EditorWorkspaceEdge => slot !== 'center');
}

export function editorWorkspaceViews(edges: readonly EditorWorkspaceEdge[]): EditorWorkspaceView[] {
  const views: EditorWorkspaceView[] = [];
  if (edges.includes('right')) views.push('three');
  if (edges.includes('left')) views.push('browse');
  views.push('focus');
  return views;
}

export function editorWorkspaceView(edges: readonly EditorWorkspaceEdge[], view: EditorWorkspaceView): EditorWorkspaceView {
  const views = editorWorkspaceViews(edges);
  return views.includes(view) ? view : views[0];
}

export function editorWorkspaceViewAttributes(spec: EditorWorkspaceChrome) {
  const view = editorWorkspaceView(spec.edges, spec.viewOverride ?? spec.layout.view);
  return {
    'data-editor-workspace-mode': spec.layout.mode,
    'data-editor-workspace-view': view,
    'data-editor-workspace-temporary': String(spec.temporaryView),
  };
}

export function isEditorWorkspaceSlotVisible(shell: HTMLElement, slot: WorkspaceSlot): boolean {
  if (shell.dataset.editorWorkspaceMode !== 'advanced' || slot === 'center') return true;
  const view = shell.dataset.editorWorkspaceView;
  return !shell.hasAttribute('data-editor-folded-' + slot)
    && (view === 'three' || slot === 'left' && view === 'browse');
}

function captureEditorWidthScroll(shell: HTMLElement, stage?: HTMLElement | null) {
  return [...(stage?.querySelectorAll<HTMLElement>('[data-column-instance]') ?? [])]
    .filter(column => column.closest('[data-editor-workspace]') === shell)
    .map(column => ({ column, positions: captureWorkspaceColumnScroll(column) }));
}

function restoreEditorWidthScroll(shell: HTMLElement, reading: ReturnType<typeof captureEditorWidthScroll>): void {
  for (const { column, positions } of reading) {
    if (column.isConnected && column.closest('[data-editor-workspace]') === shell) restoreWorkspaceColumnScroll(column, positions);
  }
}

export function applyEditorWorkspaceWidths(
  shell: HTMLElement, layout = editorLayout.state, view?: EditorWorkspaceView, folded = editorWorkspaceFoldedEdges(shell),
  option: { stageWidth?: number; preserveScroll?: boolean } = {},
): void {
  const stage = shell.querySelector<HTMLElement>('.editor-workspace__stage');
  const effective = editorWorkspaceView(editorEdges, view ?? layout.view);
  const collapsible = effective === 'three' && shell.dataset.editorWorkspaceMode === 'advanced'
    && shell.dataset.editorWorkspaceTemporary === 'false';
  const widths = actualEditorWidths(option.stageWidth ?? stage?.clientWidth ?? 0, layout.widths, effective, collapsible ? folded : undefined);
  const tracksChanged = editorEdges.some(edge => {
    const prior = shell.style.getPropertyValue('--editor-track-' + edge);
    return prior && prior !== widths[edge] + 'px';
  });
  // Ordinary discrete geometry changes keep precise anchors. A drag is one
  // such change, not a new tree measurement for every pointer sample.
  const reading = tracksChanged && option.preserveScroll !== false ? captureEditorWidthScroll(shell, stage) : [];
  const paint = (name: string, value: string) => {
    if (shell.style.getPropertyValue(name) !== value) shell.style.setProperty(name, value);
  };
  const attribute = (node: HTMLElement, name: string, value: string) => {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  };
  for (const edge of editorEdges) {
    const isFolded = collapsible && folded.has(edge);
    const foldAttribute = 'data-editor-folded-' + edge;
    if (shell.hasAttribute(foldAttribute) !== isFolded) shell.toggleAttribute(foldAttribute, isFolded);
    const grip = stage?.querySelector<HTMLElement>('[data-editor-workspace-edge="' + edge + '"]');
    if (grip) {
      const label = edge === 'left' ? '导航' : '属性';
      const width = Math.round(widths[edge]);
      attribute(grip, 'aria-label', (isFolded ? '展开' : '调整') + label + '栏');
      attribute(grip, 'aria-valuenow', String(isFolded ? 0 : width));
      attribute(grip, 'aria-valuetext', isFolded ? '已折叠' : width + ' 像素');
      attribute(grip, 'title', isFolded ? '点击或向外拖动展开' : '拖动调整栏宽度，双击复位');
    }
    paint('--editor-' + edge + '-width', layout.widths[edge] + 'px');
    paint('--editor-track-' + edge, widths[edge] + 'px');
  }
  restoreEditorWidthScroll(shell, reading);
}

export interface EditorWorkspaceBinding {
  edges: readonly EditorWorkspaceEdge[];
  onBeforeViewChange?: (from: EditorWorkspaceView, to: EditorWorkspaceView) => void;
  onViewChange?: (view: EditorWorkspaceView) => void;
  onPipelineChange?: () => void;
  onModeChange?: (mode: EditorWorkspaceMode) => void;
  onToggleTheme?: () => void;
  onExit?: () => void;
}

export function setEditorWorkspaceView(
  shell: HTMLElement,
  edges: readonly EditorWorkspaceEdge[],
  view: EditorWorkspaceView,
  binding: Pick<EditorWorkspaceBinding, 'onBeforeViewChange' | 'onViewChange'> = {},
): void {
  const next = editorWorkspaceView(edges, view);
  const previous = editorWorkspaceView(edges, shell.dataset.editorWorkspaceView as EditorWorkspaceView);
  if (next === previous) return;
  binding.onBeforeViewChange?.(previous, next);
  editorLayout.setView(next);
  shell.dataset.editorWorkspaceView = next;
  const rail = shell.querySelector<HTMLElement>('[data-editor-workspace-rail]');
  if (rail) rail.hidden = next === 'focus';
  applyEditorWorkspaceWidths(shell, editorLayout.state, next);
  binding.onViewChange?.(next);
}

export function bindEditorWorkspace(root: HTMLElement, signal: AbortSignal, binding: EditorWorkspaceBinding): void {
  if (signal.aborted) return;
  const cancelResize = bindEditorWorkspaceResize(root, signal);
  // Keep chrome scroll ownership separate from the directory and content columns.
  const shell = root.matches('[data-editor-workspace]') ? root : root.querySelector<HTMLElement>('[data-editor-workspace]');
  const chrome = shell?.querySelector<HTMLElement>(':scope > .editor-workspace__top');
  if (chrome) {
    const scrollbars = bindOverlayScrollbars(chrome, true);
    signal.addEventListener('abort', () => scrollbars.dispose(), { once: true });
  }
  root.addEventListener('wheel', event => {
    if (!event.cancelable || event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
    const bar = event.target instanceof Element
      ? event.target.closest<HTMLElement>('[data-editor-instance-scroll], [data-editor-ribbon-scroll]') : null;
    if (!bar || bar.scrollWidth <= bar.clientWidth) return;
    const unit = event.deltaMode === 2 ? bar.clientWidth : event.deltaMode === 1 ? 16 : 1;
    const before = bar.scrollLeft;
    bar.scrollLeft += event.deltaY * unit;
    if (bar.scrollLeft !== before) event.preventDefault();
  }, { passive: false, signal });
  const options = { signal };
  const shellFor = (target: EventTarget | null): HTMLElement | undefined => target instanceof Element
    ? target.closest<HTMLElement>('[data-editor-workspace]') ?? undefined : undefined;
  root.addEventListener('click', event => {
    const shell = shellFor(event.target);
    const button = event.target instanceof Element
      ? event.target.closest<HTMLButtonElement>('[data-editor-workspace-action="neo"], [data-editor-workspace-action="mode"], [data-editor-workspace-action="back"], [data-editor-workspace-action="theme"], [data-editor-workspace-action="preview"]') : null;
    if (!shell || !button || button.disabled) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (import.meta.env.DEV && button.dataset.editorWorkspaceAction === 'preview') {
      const url = new URL(location.pathname, location.origin);
      url.searchParams.set('preview', '1');
      window.open(url.href, '_blank', 'noopener');
      return;
    }
    if (button.dataset.editorWorkspaceAction === 'neo') {
      cancelResize();
      editorLayout.setNeo(!editorLayout.state.neo);
      binding.onPipelineChange?.();
      return;
    }
    if (button.dataset.editorWorkspaceAction === 'theme') {
      binding.onToggleTheme?.();
      return;
    }
    if (button.dataset.editorWorkspaceAction === 'back') {
      binding.onExit?.();
      return;
    }
    if (editorLayout.state.mode === 'advanced') return;
    const mode = 'advanced';
    cancelResize();
    editorLayout.setMode(mode);
    shell.dataset.editorWorkspaceMode = mode;
    applyEditorWorkspaceWidths(shell, editorLayout.state, shell.dataset.editorWorkspaceView as EditorWorkspaceView);
    binding.onModeChange?.(mode);
  }, options);
}

function bindEditorWorkspaceResize(root: HTMLElement, signal: AbortSignal): () => void {
  const shellFor = () => root.matches('[data-editor-workspace]') ? root
    : root.querySelector<HTMLElement>('[data-editor-workspace]') ?? undefined;
  const view = (shell: HTMLElement) => editorWorkspaceView(editorEdges, shell.dataset.editorWorkspaceView as EditorWorkspaceView);
  const refresh = (shell: HTMLElement) => applyEditorWorkspaceWidths(shell, editorLayout.state, view(shell));
  const cancelRibbon = bindRibbonResize(root, signal);
  const options = { signal };

  function metrics(shell: HTMLElement, grip: HTMLElement) {
    const edge = grip.dataset.editorWorkspaceEdge as EditorWorkspaceEdge;
    const other = otherEdge(edge);
    const stageWidth = grip.parentElement!.clientWidth;
    const mode = view(shell);
    const folded = mode === 'three' ? editorWorkspaceFoldedEdges(shell) : undefined;
    const widths = editorLayout.state.widths;
    const actual = actualEditorWidths(stageWidth, widths, mode, folded);
    const available = sideBudget(stageWidth, folded?.size);
    const otherWidth = folded?.has(other) ? 0 : actual[other];
    return { edge, stageWidth, mode, available, startWidth: actual[edge], max: Math.min(720, available - otherWidth),
      otherPreference: mode === 'three' && !folded?.has(other) ? widths[other] : 0, folded: Boolean(folded?.has(edge)) };
  }

  type WidthProposal = { folded: boolean; width?: number };
  let drag: (ReturnType<typeof metrics> & {
    shell: HTMLElement; grip: HTMLElement; pointerId: number; start: number; previewFolded: boolean;
    reading: ReturnType<typeof captureEditorWidthScroll>; pending?: WidthProposal;
  }) | undefined;
  let previewFrame: number | undefined;

  function preferredWidth(position: ReturnType<typeof metrics>, desired: number): number {
    const width = Math.max(150, Math.min(position.max, desired));
    return editorWidth(width + position.otherPreference > position.available
      ? width * position.otherPreference / Math.max(1, position.available - width) : width);
  }
  function proposal(current: NonNullable<typeof drag>, delta: number): WidthProposal {
    if (current.folded) return { folded: delta <= 8 };
    const desired = current.startWidth + delta;
    const foldThreshold = Math.min(150, current.startWidth) - (current.previewFolded ? 4 : 12);
    if (current.mode === 'three' && desired <= foldThreshold) return { folded: true };
    return { folded: false, width: current.max >= 150 ? preferredWidth(current, desired) : undefined };
  }
  const deltaFor = (current: NonNullable<typeof drag>, x: number) =>
    (x - current.start) * (current.edge === 'left' ? 1 : -1);

  const queuePreview = (current: NonNullable<typeof drag>, next: WidthProposal) => {
    current.pending = next;
    if (previewFrame !== undefined) return;
    previewFrame = requestAnimationFrame(() => {
      previewFrame = undefined;
      if (drag !== current || !current.grip.isConnected || !current.pending || signal.aborted) return;
      const proposed = current.pending;
      current.pending = undefined;
      const folded = new Set(editorWorkspaceFoldedEdges(current.shell));
      if (proposed.folded) folded.add(current.edge);
      else folded.delete(current.edge);
      const layout = editorLayout.state;
      const widths = proposed.width === undefined ? layout.widths : { ...layout.widths, [current.edge]: proposed.width };
      // Like kManager, the hot path only paints the latest track size.
      // The native scrollports remain mounted during the preview.
      applyEditorWorkspaceWidths(current.shell, { ...layout, widths }, current.mode, folded,
        { stageWidth: current.stageWidth, preserveScroll: false });
    });
  };
  const cancelSide = () => {
    const current = drag;
    drag = undefined;
    if (previewFrame !== undefined) {
      cancelAnimationFrame(previewFrame);
      previewFrame = undefined;
    }
    if (!current) return;
    delete current.grip.dataset.dragging;
    if (current.grip.hasPointerCapture?.(current.pointerId)) current.grip.releasePointerCapture(current.pointerId);
    if (!signal.aborted && current.shell.isConnected) {
      applyEditorWorkspaceWidths(current.shell, editorLayout.state, view(current.shell), undefined, { preserveScroll: false });
      restoreEditorWidthScroll(current.shell, current.reading);
    }
  };
  const cancel = () => { cancelSide(); cancelRibbon(); };

  let observedShell: HTMLElement | undefined;
  let observedStage: HTMLElement | undefined;
  let activeTabKey: string | undefined;
  let shellView: string | undefined;
  const observeShell = (): void => {
    if (signal.aborted) return;
    const shell = shellFor();
    if (observedShell !== shell && observedShell) frameFolds.delete(observedShell);
    observedShell = shell;
    const stage = shell?.querySelector<HTMLElement>('.editor-workspace__stage') ?? undefined;
    const nextView = shell && [shell.dataset.editorWorkspaceMode, shell.dataset.editorWorkspaceView, shell.dataset.editorWorkspaceTemporary].join('/');
    if (stage !== observedStage || nextView !== shellView) cancel();
    shellView = nextView;
    if (stage !== observedStage) {
      if (observedStage) resizeObserver?.unobserve(observedStage);
      observedStage = stage;
      if (stage) resizeObserver?.observe(stage);
    }
    if (!shell) return;
    if (drag && !drag.grip.isConnected) cancelSide();
    if (!drag) refresh(shell);
    const tab = shell.querySelector<HTMLElement>('[data-editor-workspace-documents]:not([hidden]) [data-current="true"]');
    const key = tab?.dataset.editorKey;
    if (key === activeTabKey) return;
    activeTabKey = key;
    if (!tab) return;
    const bar = tab.closest<HTMLElement>('[data-editor-instance-scroll]');
    if (!bar) return;
    const bounds = bar.getBoundingClientRect();
    const active = tab.getBoundingClientRect();
    const right = bounds.left + bar.clientWidth;
    if (active.left < bounds.left) bar.scrollLeft += active.left - bounds.left;
    else if (active.right > right) bar.scrollLeft += active.right - right;
  };
  editorLayout.onWidthChange(observeShell, signal);
  const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
    if (drag && drag.stageWidth !== observedStage?.clientWidth) cancelSide();
    observeShell();
  });
  const mutationObserver = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(observeShell);
  mutationObserver?.observe(root, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['data-editor-workspace-view', 'data-editor-workspace-mode', 'data-editor-workspace-temporary', 'data-current'] });
  observeShell();
  signal.addEventListener('abort', () => {
    cancel();
    mutationObserver?.disconnect();
    resizeObserver?.disconnect();
  }, { once: true });

  const splitter = (event: Event) => event.target instanceof Element
    ? event.target.closest<HTMLElement>('[data-editor-workspace-edge]') : null;
  const advancedShell = (grip: HTMLElement | null) => grip?.closest<HTMLElement>(
    '[data-editor-workspace-mode="advanced"][data-editor-workspace-temporary="false"]',
  );
  root.addEventListener('pointerdown', event => {
    const grip = splitter(event);
    const shell = advancedShell(grip);
    if (!shell || !grip || event.button !== 0 || drag || getComputedStyle(grip).display === 'none') return;
    const position = metrics(shell, grip);
    drag = { shell, grip, pointerId: event.pointerId, start: event.clientX, previewFolded: position.folded,
      reading: captureEditorWidthScroll(shell, grip.parentElement), ...position };
    grip.focus({ preventScroll: true });
    grip.setPointerCapture?.(event.pointerId);
    grip.dataset.dragging = '';
    event.preventDefault();
  }, options);
  root.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId || !drag.grip.isConnected) return;
    const next = proposal(drag, deltaFor(drag, event.clientX));
    drag.previewFolded = next.folded;
    queuePreview(drag, next);
  }, options);
  root.addEventListener('pointerup', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const delta = deltaFor(drag, event.clientX);
    const next = proposal(drag, delta);
    if (drag.mode === 'three') setEditorWorkspaceFolded(drag.shell, drag.edge, next.folded && !(drag.folded && Math.abs(delta) < 5));
    if (next.width !== undefined && Math.abs(delta) >= 1) editorLayout.setWidth(drag.edge, next.width);
    cancelSide();
  }, options);
  for (const type of ['pointercancel', 'lostpointercapture'] as const) {
    root.addEventListener(type, event => { if (drag?.pointerId === event.pointerId) cancelSide(); }, options);
  }
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && drag) {
      event.preventDefault();
      cancelSide();
      return;
    }
    const grip = splitter(event);
    const shell = advancedShell(grip);
    if (!shell || !grip || !['ArrowLeft', 'ArrowRight', 'Home', 'Enter', ' '].includes(event.key)) return;
    const toggle = event.key === 'Enter' || event.key === ' ';
    if (toggle && view(shell) !== 'three') return;
    event.preventDefault();
    cancelSide();
    const position = metrics(shell, grip);
    const { edge, folded, mode, startWidth, max } = position;
    const delta = (event.key === 'ArrowLeft' ? -24 : 24) * (edge === 'left' ? 1 : -1);
    if (event.key === 'Home') {
      setEditorWorkspaceFolded(shell, edge, false);
      editorLayout.setWidth(edge, editorDefaultWidths[edge]);
    } else if (toggle) {
      setEditorWorkspaceFolded(shell, edge, !folded);
    } else if (folded) {
      if (delta > 0) setEditorWorkspaceFolded(shell, edge, false);
    } else if (mode === 'three' && delta < 0 && startWidth <= 150) {
      setEditorWorkspaceFolded(shell, edge, true);
    } else if (max >= 150) {
      editorLayout.setWidth(edge, preferredWidth(position, startWidth + delta));
    }
    refresh(shell);
  }, options);
  root.addEventListener('dblclick', event => {
    const grip = splitter(event);
    const shell = advancedShell(grip);
    if (!shell || !grip) return;
    const edge = grip.dataset.editorWorkspaceEdge as EditorWorkspaceEdge;
    cancelSide();
    setEditorWorkspaceFolded(shell, edge, false);
    editorLayout.setWidth(edge, editorDefaultWidths[edge]);
    refresh(shell);
  }, options);
  return cancel;
}

function ribbonGripValue(ribbon: EditorRibbonDensity) {
  return ribbon === 'expanded' ? { value: '1', label: '展开', toggle: '折叠功能区' }
    : { value: '0', label: '紧凑', toggle: '展开功能区' };
}

function bindRibbonResize(root: HTMLElement, signal: AbortSignal): () => void {
  const options = { signal };
  const gripFor = (event: Event) => event.target instanceof Element
    ? event.target.closest<HTMLElement>('[data-editor-workspace-ribbon-grip]') : null;
  let drag: { grip: HTMLElement; pointerId: number; start: number; original: EditorRibbonDensity } | undefined;
  const set = (grip: HTMLElement, ribbon: EditorRibbonDensity): void => {
    const header = grip.closest('[data-editor-workspace-header]');
    header?.setAttribute('data-editor-workspace-ribbon', ribbon);
    const { value, label, toggle } = ribbonGripValue(ribbon);
    const button = header?.querySelector('[data-editor-ribbon-toggle]');
    button?.setAttribute('aria-expanded', String(ribbon === 'expanded'));
    button?.setAttribute('title', toggle);
    button?.setAttribute('aria-label', toggle);
    grip.setAttribute('aria-valuenow', value);
    grip.setAttribute('aria-valuetext', label);
  };
  const densityFor = (original: EditorRibbonDensity, delta: number): EditorRibbonDensity =>
    delta >= 20 ? 'expanded' : delta <= -20 ? 'compact' : original;
  const commit = (grip: HTMLElement, ribbon: EditorRibbonDensity) => {
    editorLayout.setRibbon(ribbon);
    set(grip, ribbon);
  };
  const cancel = () => {
    const current = drag;
    drag = undefined;
    if (!current) return;
    set(current.grip, current.original);
    if (current.grip.hasPointerCapture?.(current.pointerId)) current.grip.releasePointerCapture(current.pointerId);
  };
  root.addEventListener('pointerdown', event => {
    const grip = gripFor(event);
    if (!grip || event.button !== 0 || drag?.grip.isConnected) return;
    grip.focus({ preventScroll: true });
    grip.setPointerCapture?.(event.pointerId);
    drag = { grip, pointerId: event.pointerId, start: event.clientY, original: editorLayout.state.ribbon };
    event.preventDefault();
  }, options);
  root.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId || !drag.grip.isConnected) return;
    set(drag.grip, densityFor(drag.original, event.clientY - drag.start));
  }, options);
  root.addEventListener('pointerup', event => {
    if (!drag || drag.pointerId !== event.pointerId || !drag.grip.isConnected) return;
    const { grip, start, original } = drag;
    drag = undefined;
    commit(grip, densityFor(original, event.clientY - start));
  }, options);
  for (const type of ['pointercancel', 'lostpointercapture'] as const) {
    root.addEventListener(type, event => { if (drag?.pointerId === event.pointerId) cancel(); }, options);
  }
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && drag) {
      event.preventDefault();
      cancel();
      return;
    }
    const grip = gripFor(event);
    if (!grip || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    cancel();
    commit(grip, event.key === 'ArrowUp' ? 'compact' : 'expanded');
  }, options);
  root.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-editor-ribbon-toggle]') : null;
    const grip = button?.closest('[data-editor-workspace-header]')?.querySelector<HTMLElement>('[data-editor-workspace-ribbon-grip]');
    if (!grip) return;
    cancel();
    commit(grip, editorLayout.state.ribbon === 'expanded' ? 'compact' : 'expanded');
  }, options);
  root.addEventListener('dblclick', event => {
    const grip = gripFor(event);
    if (!grip) return;
    cancel();
    commit(grip, editorLayout.state.ribbon === 'expanded' ? 'compact' : 'expanded');
  }, options);
  return cancel;
}

export function editorPackOrganizationLabel({ stage, loadedCount }: PackOrganizationStatus): string {
  switch (stage) {
    case 'waiting': return '数据包 · 等待装载';
    case 'restoring': return '数据包 · 正在恢复本机包库';
    case 'registering': return '数据包 · 正在登记开发包';
    case 'validating': return '数据包 · 正在校验内容';
    case 'loading': return '数据包 · 正在装载运行时内容';
    case 'ready': return '数据包 · 已就绪（' + loadedCount + ' 个已载入）';
    case 'failed': return loadedCount ? '数据包 · 组织失败（' + loadedCount + ' 个已载入）' : '数据包 · 组织失败';
  }
}

function editorRailPressed(item: EditorWorkspaceRailItem): string | null {
  return item.kind === 'navigation' ? String(item.active) : null;
}

export function reflectEditorWorkspaceRail(shell: HTMLElement, items: readonly EditorWorkspaceRailItem[]): void {
  const byId = new Map(items.map(item => [item.id, item]));
  for (const button of shell.querySelectorAll<HTMLElement>('[data-editor-workspace-rail] [data-editor-work-type]')) {
    const item = byId.get(button.dataset.editorWorkType ?? '');
    if (!item) continue;
    const pressed = editorRailPressed(item);
    if (button.getAttribute('aria-pressed') === pressed) continue;
    if (pressed === null) button.removeAttribute('aria-pressed');
    else button.setAttribute('aria-pressed', pressed);
  }
}

export function renderEditorWorkspaceRegions(ctx: UIContext, spec: EditorWorkspaceChrome) {
  const e = ctx.escapeHtml;
  const advanced = spec.layout.mode === 'advanced';
  const navigation: EditorRibbonGroup = { id: 'navigation', label: '浏览实例', items: [
    { kind: 'workspace', id: 'ribbon:neo', icon: 'layout', size: 'prominent', label: 'NEO', action: 'neo',
      pressed: spec.layout.neo, title: spec.layout.neo ? '切回原版实例界面' : '切换到 NEO 实例界面' },
    { kind: 'workspace', id: 'ribbon:return', icon: 'return', size: 'prominent', label: '上一位置', title: '返回上一工作位置', action: 'return-location', disabled: !spec.canReturn },
    { kind: 'workspace', id: 'ribbon:duplicate', icon: 'new', size: 'prominent', label: '新建实例', title: '在新实例中打开当前内容', action: 'duplicate', disabled: !spec.canDuplicate },
  ] };
  const preview = import.meta.env.DEV && typeof document !== 'undefined' && document.documentElement.dataset.temporaryPreview === 'true';
  const workspace: EditorRibbonGroup = { id: 'workspace', label: '工作区', items: [
    ...(import.meta.env.DEV && !preview ? [{ kind: 'workspace', id: 'ribbon:preview', icon: 'preview', size: 'prominent',
      label: '临时预览', title: '在临时窗口中预览已保存内容', action: 'preview' } as const] : []),
    { kind: 'workspace', id: 'ribbon:theme', icon: 'palette', size: 'prominent', label: '配色', title: '配色实验室 · 主题与管线', action: 'theme' },
    ...(spec.temporaryView ? [] : [{ kind: 'workspace', id: 'ribbon:back', icon: 'exit', size: 'prominent',
      label: spec.exitLabel ?? '返回游戏', action: 'back' } as const]),
  ] };
  const ribbon = spec.layout.ribbon;
  const grip = ribbonGripValue(ribbon);
  const status = (ctx.game as Partial<PackCatalogReadModel>).getPackOrganizationStatus?.();
  const packStatus = status ? e(editorPackOrganizationLabel(status)) : undefined;
  return {
    header: `<header class="editor-workspace__header" data-editor-workspace-header${advanced ? ` data-editor-workspace-ribbon="${ribbon}"` : ''}>
      ${advanced ? `<div class="editor-workspace__ribbon" data-editor-key="ribbon-tools">
        ${renderOverlayScrollbar(`<div class="editor-workspace__ribbon-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-editor-ribbon-scroll data-editor-key="ribbon-scroll"><div class="editor-workspace__ribbon-content" data-overlay-scrollbar-content data-editor-key="ribbon-items"><strong class="editor-workspace__ribbon-brand" data-editor-key="ribbon-brand">${preview ? '临时预览<span>修改不保存</span>' : '高级编辑器<span>作者工作台</span>'}</strong>${renderEditorRibbonGroups(ctx, [...(spec.temporaryView ? [] : [navigation]), ...spec.ribbon, workspace])}</div></div>`,'editor-workspace__ribbon-overflow','horizontal')}
        <button class="editor-workspace__tool editor-workspace__ribbon-toggle" type="button" data-editor-ribbon-toggle
          data-editor-key="ribbon-toggle" aria-expanded="${ribbon === 'expanded'}" aria-label="${grip.toggle}" title="${grip.toggle}">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 15 6-6 6 6"/></svg>
        </button>${spec.ribbonNotice ? `<div class="editor-workspace__ribbon-notice" data-editor-key="ribbon-notice">${spec.ribbonNotice}</div>` : ''}
      </div>
        <div class="editor-workspace__ribbon-grip" data-editor-workspace-ribbon-grip data-editor-key="ribbon-grip"
          role="separator" tabindex="0" aria-orientation="horizontal" aria-label="功能区高度" aria-valuemin="0" aria-valuemax="1"
          aria-valuenow="${grip.value}" aria-valuetext="${grip.label}" title="上下拖动或按方向键切换功能区密度"></div>`
        : '<button type="button" class="mini-action editor-workspace__mode" data-editor-workspace-action="mode" data-editor-key="editor-workspace-mode">高级模式</button>'}
    </header>`,
    documents: `<nav class="editor-workspace__documents" data-editor-workspace-documents aria-label="浏览实例"${advanced && (!spec.temporaryView || spec.instancesVisible) ? '' : ' hidden'}>
        ${advanced && (!spec.temporaryView || spec.instancesVisible) ? `
          <div class="editor-workspace__instance-tools" data-editor-key="instance-tools">
            ${([{id:'instances-recent',name:'最近关闭',icon:'trash'},{id:'instances-all',name:'全部实例',icon:'list'}] as const).map(tool => '<button type="button" class="mini-action" data-editor-workspace-action="work-type" data-editor-work-type="'+tool.id+'" data-editor-key="'+tool.id+'" title="'+tool.name+'" aria-label="'+tool.name+'" aria-pressed="'+(spec.instanceSequence===tool.id)+'">'+editorToolIcon(tool.icon)+'</button>').join('')}
          </div>${renderOverlayScrollbar(`<div class="editor-workspace__document-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-editor-instance-scroll data-editor-key="instance-scroll"><div class="editor-workspace__document-content" data-overlay-scrollbar-content data-editor-key="instance-items">
          ${spec.instances.map(item => {
            const name = e([item.typeLabel, item.title, item.status].filter(Boolean).join(' · '));
            const title = e(item.status ? `${item.label ?? item.title} · ${item.status}` : item.label ?? item.title);
            const icon = item.icon?.trimStart().startsWith('<svg') ? item.icon : editorToolIcon('open');
            return `<div class="editor-workspace__document" data-editor-tab="${item.id}" data-editor-key="browse-instance:${item.id}" data-current="${item.active}"${item.status ? ` data-status="${e(item.status)}"` : ''}>
              ${item.locatable === false ? `<span class="mini-action editor-workspace__document-icon" aria-hidden="true">${icon}</span>` : `<button type="button" class="mini-action editor-workspace__document-icon" data-editor-workspace-action="locate-instance" data-editor-location="path" data-editor-instance="${item.id}" aria-label="在数据包路径定位 ${name}" title="在数据包路径定位 ${name}">${icon}</button>`}
              <button type="button" class="mini-action" data-editor-workspace-action="activate" data-editor-instance="${item.id}"${item.typeLocatable ? ' data-editor-location="type"' : ''} aria-label="${name}" aria-pressed="${item.active}" title="${title}"><span class="editor-workspace__document-title">${e(item.title)}</span></button>
              <button type="button" class="mini-action" data-editor-workspace-action="close" data-editor-instance="${item.id}" aria-label="关闭 ${name}" title="关闭实例">${editorToolIcon('close')}</button>
            </div>`;
          }).join('')}
          </div></div>`,'editor-workspace__document-overflow','horizontal')}
` : ''}
    </nav>`,
    rail: `<nav class="editor-workspace__rail" data-editor-workspace-rail aria-label="工作类型"${advanced && (spec.temporaryView || editorWorkspaceView(spec.edges, spec.viewOverride ?? spec.layout.view) !== 'focus') ? '' : ' hidden'}>${spec.workTypes.map(type => {
      const pressed = editorRailPressed(type);
      return `<button type="button" class="editor-workspace__work-type" data-editor-workspace-action="work-type" data-editor-work-type="${e(type.id)}" title="${e(type.name)}" aria-label="${e(type.name)}"${pressed === null ? '' : ` aria-pressed="${pressed}"`}>${type.icon}</button>`;
    }).join('')}</nav>`,
    status: `<footer class="editor-workspace__status" data-editor-workspace-status${advanced ? '' : ' hidden'}>${spec.status}${
      packStatus === undefined ? '' : `<span class="editor-workspace__pack-status" data-editor-key="pack-organization"
        data-editor-pack-organization role="status" title="${packStatus}">${packStatus}</span>`}</footer>`,
  };
}

export function reflectEditorWorkspaceChrome(ctx: UIContext, shell: HTMLElement, spec: EditorWorkspaceChrome,
  beforeRemove: (root: HTMLElement) => void,
  regions?: readonly ('header' | 'documents' | 'rail' | 'status')[]): boolean {
  const markup = renderEditorWorkspaceRegions(ctx, spec);
  const targets = (regions ?? ['header', 'documents', 'rail', 'status'] as const)
    .map(name => ({ name, root: shell.querySelector<HTMLElement>(`[data-editor-workspace-${name}]`) }));
  if (targets.some(target => !target.root)) return false;
  const template = document.createElement('template');
  if (!regions) {
    for (const [key, value] of Object.entries(editorWorkspaceViewAttributes(spec))) {
      if (shell.getAttribute(key) !== value) shell.setAttribute(key, value);
    }
    applyEditorWorkspaceWidths(shell, spec.layout, spec.viewOverride);
  }
  for (const { name, root } of targets) {
    template.innerHTML = markup[name];
    patchEditorDOM(root!, template.content.firstElementChild as HTMLElement, beforeRemove);
  }
  return true;
}

export function renderEditorWorkspace(ctx: UIContext, spec: EditorWorkspaceChrome, frame: string): string {
  const { header, documents, rail, status } = renderEditorWorkspaceRegions(ctx, spec);
  const attributes = Object.entries(editorWorkspaceViewAttributes(spec)).map(([key, value]) => `${key}="${value}"`).join(' ');
  return `<section class="editor-workspace" data-editor-workspace ${attributes}
    style="--editor-left-width:${spec.layout.widths.left}px;--editor-right-width:${spec.layout.widths.right}px;--editor-track-left:${spec.layout.widths.left}px;--editor-track-right:${spec.layout.widths.right}px;--editor-track-center:minmax(0,1fr)">
    <div class="editor-workspace__top">${header}${documents}</div>
    <div class="editor-workspace__body">
      ${rail}
      <div class="editor-workspace__stage">
        <div class="editor-workspace__frame" data-editor-workspace-frame-host>${frame}</div>
        ${spec.edges.map(edge => `<div class="editor-workspace__splitter" data-editor-workspace-edge="${edge}" role="separator" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="720" aria-label="调整${edge === 'left' ? '导航' : '属性'}栏宽度" title="拖动调整栏宽度，双击复位"></div>`).join('')}
      </div>
    </div>
    ${status}
  </section>`;
}
