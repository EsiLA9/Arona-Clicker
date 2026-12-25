import { bindRuntimeCollectionActions, openRuntimeStoryReference } from './collection-actions';
import { readRuntimeEditorModFields, runtimeAuthoringContext, stashRuntimeDefinitionForm, stashSpotForm, saveRuntimeDefinitionDraft, saveRuntimeSpotDraft, type RuntimeEditorFormNavigation } from './form-drafts';
import { removeRuntimeSpot, runtimeEditorWriteSourceReady, applyRuntimeEditorDraft, type RuntimeEditorApplyPresentation } from './apply-actions';
import { bindRuntimeInitAreaActions, bindRuntimeAreaTopologyActions, type WorldFormPort } from './world-form-bindings';
import { bindRuntimeDraftCapture, bindRuntimeChromeActions, bindRuntimeSubmitActions, bindRuntimeRowActions } from './action-bindings';
import { iasDraftKinds, iasKinds, projectRuntimeEditorRecovery } from './recovery-tree';
import { runtimePackId } from '../workspace/runtime-pack-source';
import type { EditorRecoveryItem } from '../workspace/editor-recovery-tree';
import type { EditorResourceOpenRequest } from '../workspace/editor-resource-request';
// ============================================================
// ui/runtime-editor/actions.ts — 运行时编辑器交互接线
// 自 controller-actions-topbar.ts 拆出：编辑器开关、Spot 表单、
//   Draft 保存 / Apply、删除确认与 Affector 列表事件绑定。
// 只编排 UI 与命令层，不持有业务规则与渲染细节。
// ============================================================

import { getContentPolicy } from '../../data-services/authoring/content-policy';
import { getRuntimeEditorCodexView, renderRuntimeEditorBrowserDetail, renderRuntimeEditorBrowserEntries, renderRuntimeEditorCodexParts, renderRuntimeEditorLauncher, renderRuntimeEditorPanel, runtimeEditorInitProblems } from './view';
import { createRuntimeDatapackEditorState, getSelectedRuntimeEditorSpot, hydrateRuntimeEditor, prepareRuntimeEditorForNewDefinition, prepareRuntimeEditorForNewSpot, removeRuntimeEditorDefinition, runtimeEditorAppliedDefinitions, runtimeEditorDefinitions, runtimeEditorPendingDefinitions, runtimeEditorPendingSpots, selectRuntimeEditorDefinition, selectRuntimeEditorSpot, setRuntimeEditorError, setRuntimeEditorNotice, setRuntimeEditorProblems, snapshotRuntimeEditor, type RuntimeDatapackEditorState, type RuntimeEditorContentKind } from './state';
import { openLegacyDraftReview } from '../workspace/pack-working-definitions';
import { type RuntimeEditorLauncherAction, type RuntimeEditorLauncherEntry, runtimeEditorLauncherEntries } from './launcher';
import { compileRuntimeEditorPack, writeRuntimeEditorPack } from './pack-export';

import { clearSubDialogs } from './subdialog';

import type { RuntimeEditorHost } from './host';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';
import { downloadBytes } from '../utilities/file-download';

import { createUIContext } from '../runtime/context';

import { hasDatapackWorkspaceChanges } from '../workspace/datapack-workspace-state';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character));
}

export function syncRuntimeSpotCreateAction(ctrl: RuntimeEditorHost): void {
  syncRuntimeEditorPanel(ctrl);
}

export function scheduleRuntimeEditorDraft(ctrl: RuntimeEditorHost): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (editor && (!editor.packRecordId || !ctrl.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId))) {
    ctrl.runtimeEditorPersistence.schedule(editor);
  }
}

function requireDatapackConfigurationApplied(ctrl: RuntimeEditorHost): boolean {
  const workspace = ctrl.packConfiguration.read();
  if (!workspace) return true;
  const host = ctrl.packs;
  if (!hasDatapackWorkspaceChanges(workspace, host.getPackConfiguration?.())) return true;
  ctrl.toast.show('请先应用启用集草案，再进入编辑模式。', 'info');
  return false;
}

const EXIT_EDITING_LAUNCHER_ENTRY: RuntimeEditorLauncherEntry = {
  id: 'close-editing',
  label: '退出编辑态',
  action: 'close-editing',
  order: 5,
};

function runtimeRecoverySessions(ctrl: RuntimeEditorHost): RuntimeDatapackEditorState[] {
  const current = ctrl.panelState.runtimeDatapackEditor;
  const sessions = new Map(ctrl.suspendedDrafts);
  if (current) sessions.set(current.draftSourceId, current);
  return [...sessions.values()];
}

export function runtimeEditorRecoveryItems(ctrl: RuntimeEditorHost): EditorRecoveryItem[] {
  if (ctrl.legacyAuthoringRetired) return [];
  const sessions = runtimeRecoverySessions(ctrl);
  const copies = ctrl.workbenchContentRuntime?.workingCopies;
  return sessions.length ? projectRuntimeEditorRecovery(createUIContext(ctrl.game), sessions, id => copies?.owns(id) ?? false) : [];
}

export function prepareRuntimeEditorRecovery(ctrl: RuntimeEditorHost, request: EditorResourceOpenRequest) {
  const item = runtimeEditorRecoveryItems(ctrl).find(({ node }) => request.sourceKey === node.sourceKey
    && request.resource.resourceKey === node.resource?.resourceKey && request.resource.kind === node.resource?.kind
    && request.resource.id === node.resource?.id);
  if (!item) return;
  const editor = runtimeRecoverySessions(ctrl).find(session => request.sourceKey === `runtime-draft:${session.draftSourceId}`);
  if (!editor) return;
  return { item, prepareSwitch: () => ctrl.panelState.runtimeDatapackEditor === editor || flushRuntimeEditorDraft(ctrl),
    open: () => openPreparedRuntimeEditorRecovery(ctrl, request, editor) };
}

export function openRuntimeEditorRecovery(ctrl: RuntimeEditorHost, request: EditorResourceOpenRequest): boolean {
  const recovery = prepareRuntimeEditorRecovery(ctrl, request);
  return Boolean(recovery?.prepareSwitch() && recovery.open());
}

function openPreparedRuntimeEditorRecovery(ctrl: RuntimeEditorHost, request: EditorResourceOpenRequest, editor: RuntimeDatapackEditorState): boolean {
  const previous = ctrl.panelState.runtimeDatapackEditor;
  if (editor.packRecordId && ctrl.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId)) {
    openLegacyDraftReview({modal:ctrl.modal}, snapshotRuntimeEditor(editor));
    return true;
  }
  if (previous && previous !== editor) {
    ctrl.suspendedDrafts.set(previous.draftSourceId, previous);
    ctrl.suspendedDrafts.delete(editor.draftSourceId);
  }
  const kind = iasKinds.find(table => iasDraftKinds[table] === request.resource.kind);
  // A temporary form can only be restored on its original legacy selection.
  if (kind && !editor.formDraft) {
    if (kind === 'spots') selectRuntimeEditorSpot(editor, request.resource.id);
    else selectRuntimeEditorDefinition(editor, kind, request.resource.id);
  }
  ctrl.panelState.runtimeDatapackEditor = editor;
  ctrl.runtimeEditorDraftRestored = true;
  ctrl.runtimeEditorSurface = editor.formDraft && (editor.selectedContentKind !== kind
    || (kind === 'spots' ? editor.selectedSpotId : editor.selectedDefinitionId) !== request.resource.id)
    ? (editor.selectedContentKind === 'spots' ? 'spot' : 'definition')
    : kind === 'spots' ? 'spot' : kind ? 'definition' : 'mod';
  ctrl.runtimeEditorPanelOpen = true;
  setRuntimeEditorNotice(editor, '草稿已恢复。原数据包当前未载入，载入原包后可以应用到游戏。');
  syncRuntimeEditorPanel(ctrl);
  return true;
}

function closeRuntimeEditingState(ctrl: RuntimeEditorHost): void {
  const packId = ctrl.panelState.runtimeDatapackEditor?.packRecordId;
  if (packId && ctrl.workbenchContentRuntime?.workingCopies.owns(packId)) ctrl.runtimeEditorPersistence.dispose();
  else ctrl.runtimeEditorPersistence.clear();
  ctrl.suspendedDrafts.clear();
  ctrl.panelState.runtimeDatapackEditor = undefined;
  ctrl.runtimeEditorDraftRestored = false;
  ctrl.runtimeEditorPanelOpen = false;
  clearSubDialogs();
  ctrl.render();
}

/** 页面隐藏 / 面板关闭 / 销毁前先把 DOM 中尚未点击保存的字段并入 formDraft。 */
export function flushRuntimeEditorDraft(ctrl: RuntimeEditorHost): boolean {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor) return true;
  if (editor.packRecordId && ctrl.workbenchContentRuntime?.workingCopies.owns(editor.packRecordId)) return true;
  const host = document.querySelector<HTMLElement>('[data-runtime-editor-panel-host]');
  if (host) {
    if (host.querySelector('[data-runtime-editor-mod-field]')) readRuntimeEditorModFields(ctrl, host);
    if (host.querySelector('[data-runtime-editor-spot-form]')) stashSpotForm(ctrl, host);
    else if (host.querySelector('[data-runtime-editor-definition-form]')) stashRuntimeDefinitionForm(ctrl, host);
  }
  const result = ctrl.runtimeEditorPersistence.flush(editor);
  if (!result.ok && result.message) setRuntimeEditorNotice(editor, result.message);
  return result.ok;
}

export async function downloadRuntimeEditorPack(ctrl: RuntimeEditorHost, scope: ParentNode = document): Promise<void> {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor) return;
  if (scope.querySelector('[data-runtime-editor-mod-field]')) readRuntimeEditorModFields(ctrl, scope);
  if (scope.querySelector('[data-runtime-editor-spot-form]') && !saveRuntimeSpotDraft(ctrl, scope, formNavigation(ctrl), false)) return;
  if (scope.querySelector('[data-runtime-editor-definition-form]') && !saveRuntimeDefinitionDraft(ctrl, scope, formNavigation(ctrl), false)) return;

  const result = compileRuntimeEditorPack(editor, runtimeAuthoringContext(ctrl));
  if (!result.ok) {
    setRuntimeEditorProblems(editor, result.diagnostics);
    setRuntimeEditorError(editor, result.diagnostics[0]?.message ?? '编辑态 Mod 无法导出。');
    syncRuntimeEditorPanel(ctrl);
    return;
  }
  try {
    ctrl.toast.show('正在准备数据包导出…', 'info');
    const bytes = await writeRuntimeEditorPack(result.archive);
    downloadBytes(bytes, result.archive.filename, 'application/zip');
    scheduleRuntimeEditorDraft(ctrl);
    const count = Object.values(result.archive.counts).reduce((total, value) => total + value, 0);
    ctrl.toast.show(`已导出 ${result.archive.filename}（${count} 条内容，${result.archive.manifest.dependencies.length} 个依赖）`, 'success');
  } catch (error) {
    setRuntimeEditorError(editor, `数据包导出失败：${error instanceof Error ? error.message : String(error)}`);
    syncRuntimeEditorPanel(ctrl);
  }
}

function hydrateLoadedRuntimeEditor(ctrl: RuntimeEditorHost): void {
  if (ctrl.panelState.runtimeDatapackEditor) return;
  const host = ctrl.packs;
  const draft = host.getRuntimeMod?.();
  const packId = draft?.targetPackRecordId;
  if (!draft || !packId || runtimePackId(host, draft.modName) !== packId) return;
  const editor = createRuntimeDatapackEditorState(ctrl.game.getView().currentAreaId ?? null, 'runtime-editor', packId);
  hydrateRuntimeEditor(editor, draft);
  ctrl.panelState.runtimeDatapackEditor = editor;
}

export function openRuntimeEditorPanel(ctrl: RuntimeEditorHost, surface: RuntimeEditorHost['runtimeEditorSurface'] = 'mod'): void {
  if (surface !== 'codex' && !requireDatapackConfigurationApplied(ctrl)) return;
  if (surface !== 'codex') hydrateLoadedRuntimeEditor(ctrl);
  ctrl.runtimeEditorSurface = surface;
  ctrl.runtimeEditorPanelOpen = true;
  syncRuntimeEditorPanel(ctrl);
}

/** 以包库记录为边界打开编辑器；编辑器不再凭空创建全局编辑态。 */
export function openRuntimeEditingPack(ctrl: RuntimeEditorHost, packRecordId: string): boolean {
  if (!requireDatapackConfigurationApplied(ctrl)) return false;
  const host = ctrl.packs;
  if (!host.openEditingPack || !host.getEditingPackDraft) {
    ctrl.toast.show('当前运行时不支持打开编辑态数据包。', 'error');
    return false;
  }
  const previousEditor = ctrl.panelState.runtimeDatapackEditor;
  if (previousEditor?.packRecordId === packRecordId) {
    if (runtimePackId(host, previousEditor.modName) !== packRecordId) {
      const opened = host.openEditingPack(packRecordId);
      if (!opened.ok) {
        ctrl.toast.show(opened.message, 'error');
        return false;
      }
    }
    ctrl.runtimeEditorDraftRestored = false;
    ctrl.runtimeEditorPanelOpen = true;
    ctrl.runtimeEditorSurface = 'mod';
    syncRuntimeEditorPanel(ctrl);
    return true;
  }
  if (previousEditor?.packRecordId) {
    flushRuntimeEditorDraft(ctrl);
    ctrl.suspendedDrafts.set(previousEditor.draftSourceId, structuredClone(previousEditor));
  }
  const opened = host.openEditingPack(packRecordId);
  if (!opened.ok) {
    ctrl.toast.show(opened.message, 'error');
    return false;
  }
  const draft = host.getEditingPackDraft(packRecordId);
  if (!draft) {
    ctrl.toast.show('编辑态数据包内容读取失败。', 'error');
    return false;
  }
  const cached = [...ctrl.suspendedDrafts.values()].reverse().find(draft => draft.packRecordId === packRecordId);
  const editor = cached
    ? structuredClone(cached)
    : createRuntimeDatapackEditorState(
      draft.areas?.[0]?.idName ?? ctrl.game.getView().currentAreaId ?? [...ctrl.game.registry.areas.keys()][0] ?? null,
      'runtime-editor',
      packRecordId,
    );
  if (cached) ctrl.suspendedDrafts.delete(cached.draftSourceId);
  else hydrateRuntimeEditor(editor, draft);
  editor.packRecordId = packRecordId;
  ctrl.panelState.runtimeDatapackEditor = editor;
  ctrl.runtimeEditorDraftRestored = false;
  ctrl.runtimeEditorPanelOpen = true;
  ctrl.runtimeEditorSurface = 'mod';
  syncRuntimeEditorPanel(ctrl);
  return true;
}

export function openRuntimeEditorLauncher(ctrl: RuntimeEditorHost): void {
  ctrl.runtimeEditorLauncherOpen = true;
  syncRuntimeEditorLauncher(ctrl);
}

function syncRuntimeEditorLauncherButton(ctrl: RuntimeEditorHost): void {
  document.querySelectorAll<HTMLElement>('#runtime-editor-launch').forEach(button => {
    button.setAttribute('aria-expanded', String(ctrl.runtimeEditorLauncherOpen));
    button.classList.toggle('is-active', ctrl.runtimeEditorLauncherOpen);
  });
}

export function syncRuntimeEditorLauncher(ctrl: RuntimeEditorHost): void {
  const existing = document.querySelector<HTMLElement>('[data-runtime-editor-launcher-host]');
  if (!ctrl.runtimeEditorLauncherOpen) {
    existing?.remove();
    syncRuntimeEditorLauncherButton(ctrl);
    return;
  }
  const host = existing ?? document.body.appendChild(Object.assign(document.createElement('div'), { className: 'runtime-editor-launcher-host' }));
  host.dataset.runtimeEditorLauncherHost = 'true';
  const entries = runtimeEditorLauncherEntries(
    ctrl.panelState.runtimeDatapackEditor?.enabled ? [EXIT_EDITING_LAUNCHER_ENTRY] : [],
  );
  const unavailableActions = new Set(entries.filter(entry => entry.isAvailable && !entry.isAvailable()).map(entry => entry.action));
  host.innerHTML = renderRuntimeEditorLauncher(createUIContext(ctrl.game), ctrl.runtimeEditorLauncherPos, entries, unavailableActions);
  bindRuntimeEditorLauncherActions(ctrl, host);
  syncRuntimeEditorLauncherButton(ctrl);
}

export function syncRuntimeEditorPanel(ctrl: RuntimeEditorHost): void {
  const existing = document.querySelector<HTMLElement>('[data-runtime-editor-panel-host]');
  if (!ctrl.runtimeEditorPanelOpen) {
    ctrl.codexReading.detach();
    existing?.remove();
    return;
  }
  const host = existing ?? document.body.appendChild(Object.assign(document.createElement('div'), { className: 'runtime-editor-panel-host' }));
  host.dataset.runtimeEditorPanelHost = 'true';
  const nextHost = document.createElement('div');
  const packId = ctrl.panelState.runtimeDatapackEditor?.packRecordId;
  nextHost.innerHTML = renderRuntimeEditorPanel(
    createUIContext(ctrl.game),
    ctrl.panelState,
    ctrl.runtimeEditorSurface,
    ctrl.codexReading.state,
    ctrl.codexReading.tab,
    Boolean(packId && ctrl.workbenchContentRuntime?.workingCopies.owns(packId)),
  );
  // The active tab belongs on its button; duplicating that key on the inspector wrapper makes DOM queries ambiguous.
  nextHost.querySelectorAll<HTMLElement>('.codex-inspector[data-codex-inspector-tab]')
    .forEach(inspector => inspector.removeAttribute('data-codex-inspector-tab'));
  const nextPanel = nextHost.querySelector<HTMLElement>('.runtime-editor-panel');
  const panel = host.querySelector<HTMLElement>('.runtime-editor-panel');
  const currentHeader = panel?.querySelector<HTMLElement>('[data-runtime-editor-panel-head]');
  const currentBody = panel?.querySelector<HTMLElement>('.runtime-editor-panel-body');
  const nextHeader = nextPanel?.querySelector<HTMLElement>('[data-runtime-editor-panel-head]');
  const nextBody = nextPanel?.querySelector<HTMLElement>('.runtime-editor-panel-body');
  if (panel && currentHeader && currentBody && nextPanel && nextHeader && nextBody) {
    panel.className = nextPanel.className;
    for (const attribute of [...panel.attributes]) {
      if (attribute.name !== 'class'
        && attribute.name !== 'data-runtime-editor-persistence-bound'
) panel.removeAttribute(attribute.name);
    }
    for (const attribute of [...nextPanel.attributes]) {
      if (attribute.name !== 'class') panel.setAttribute(attribute.name, attribute.value);
    }
    if (currentHeader.innerHTML !== nextHeader.innerHTML) {
      const focus = captureFocusWithin(currentHeader);
      ctrl.popovers.dismissBeforeRootMutation(currentHeader);
      currentHeader.innerHTML = nextHeader.innerHTML;
      restoreFocusWithin(currentHeader, focus);
    }
    if (currentBody.innerHTML !== nextBody.innerHTML) {
      const focus = captureFocusWithin(currentBody);
      const list = currentBody.querySelector<HTMLElement>('[data-runtime-editor-browser-entry-list]');
      const scrollTop = list?.scrollTop;
      ctrl.popovers.dismissBeforeRootMutation(currentBody);
      currentBody.innerHTML = nextBody.innerHTML;
      const nextList = currentBody.querySelector<HTMLElement>('[data-runtime-editor-browser-entry-list]');
      if (nextList && scrollTop !== undefined) nextList.scrollTop = scrollTop;
      restoreFocusWithin(currentBody, focus);
    }
  } else {
    // Initial mount or malformed host recovery; ordinary updates retain the shell above.
    host.innerHTML = nextHost.innerHTML;
  }
  const activePanel = host.querySelector<HTMLElement>('.runtime-editor-panel');
  if (activePanel) {
    if (ctrl.runtimeEditorSurface === 'codex') ctrl.codexReading.attach(activePanel,{
      read:()=>getRuntimeEditorCodexView(createUIContext(ctrl.game)),
      parts:(state,tab,view)=>renderRuntimeEditorCodexParts(createUIContext(ctrl.game),state,tab,view),
      definition:entry=>ctrl.game.runtimeContentBrowser.getDefinition({definitionKind:entry.definitionKind,fullId:entry.fullId==='<singleton>'?null:entry.fullId}),
      overlays:ctrl.popovers,feedback:(text,tone)=>ctrl.toast.show(text,tone),
      close:()=>{ctrl.runtimeEditorPanelOpen=false;ctrl.panelState.runtimeEditorPanelOpen=false;syncRuntimeEditorPanel(ctrl);ctrl.refreshWorkspace();},
      selectTool:surface=>{
        if(surface==='browser'&&!ctrl.panelState.runtimeDatapackEditor?.enabled)return;
        ctrl.runtimeEditorSurface=surface;if(surface!=='codex')openRuntimeEditorPanel(ctrl,surface);
      },
    });
    else {ctrl.codexReading.detach();bindRuntimeDatapackEditorActions(ctrl, activePanel);}
  }
  if (ctrl.runtimeEditorSurface !== 'codex') scheduleRuntimeEditorDraft(ctrl);
}

function runtimeEditorPanelFor(scope?: ParentNode): HTMLElement | null {
  if (scope instanceof HTMLElement) {
    if (scope.matches('.runtime-editor-panel')) return scope;
    const panel = scope.closest<HTMLElement>('.runtime-editor-panel');
    if (panel) return panel;
  }
  return document.querySelector<HTMLElement>('.runtime-editor-panel');
}

function syncRuntimeEditorBrowserFooter(ctrl: RuntimeEditorHost, panel: HTMLElement): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  const footer = panel.querySelector<HTMLElement>('.runtime-editor-content-browser__apply-bar');
  if (!editor || !footer) return;
  const pending = runtimeEditorPendingSpots(editor).length
    + runtimeEditorPendingDefinitions(editor, 'inits').length
    + runtimeEditorPendingDefinitions(editor, 'areas').length
    + runtimeEditorPendingDefinitions(editor, 'enhancements').length;
  const status = footer.querySelector<HTMLElement>('.runtime-editor-codex__search-hint');
  const apply = footer.querySelector<HTMLButtonElement>('[data-runtime-editor-apply]');
  if (status) status.textContent = pending === 0 ? 'Draft 与 Runtime 一致' : `${pending} 项待应用`;
  if (apply) apply.disabled = pending === 0;
}

function syncRuntimeEditorBrowserFilter(panel: HTMLElement): void {
  const editor = panel.querySelector<HTMLElement>('[data-runtime-editor-browser]');
  const list = editor?.querySelector<HTMLElement>('[data-runtime-editor-browser-entry-list]');
  const input = editor?.querySelector<HTMLInputElement>('[data-runtime-editor-browser-search]');
  if (!editor || !list) return;
  const query = input?.value.trim().toLocaleLowerCase() ?? '';
  const filter = panel.querySelector<HTMLElement>('[data-runtime-editor-filter].is-active')?.dataset.runtimeEditorFilter ?? 'all';
  let visible = 0;
  const rows = [...list.querySelectorAll<HTMLElement>('[data-runtime-editor-entry]')];
  for (const row of rows) {
    const state = row.dataset.entryState ?? 'unchanged';
    const matchesFilter = filter === 'pending'
      ? state === 'created' || state === 'modified' || state === 'error' || state === 'removed'
      : filter === 'applied' ? state === 'unchanged' : filter === 'removed' ? state === 'removed' : true;
    const matchesQuery = !query || (row.dataset.browserSearch ?? '').includes(query);
    row.hidden = !(matchesFilter && matchesQuery);
    if (!row.hidden) visible += 1;
  }
  const empty = list.querySelector<HTMLElement>('[data-runtime-editor-browser-empty]');
  if (empty) empty.hidden = visible > 0;
}

function syncRuntimeEditorBrowserEntries(ctrl: RuntimeEditorHost, scope?: ParentNode): void {
  const panel = runtimeEditorPanelFor(scope);
  const editor = ctrl.panelState.runtimeDatapackEditor;
  const oldPane = panel?.querySelector<HTMLElement>('.runtime-editor-content-browser__entries');
  if (!panel || !editor || ctrl.runtimeEditorSurface !== 'browser' || !oldPane) return;
  const scroll = oldPane.querySelector<HTMLElement>('[data-runtime-editor-browser-entry-list]');
  const scrollTop = scroll?.scrollTop ?? 0;
  const search = oldPane.querySelector<HTMLInputElement>('[data-runtime-editor-browser-search]')?.value ?? '';
  const freshHost = document.createElement('div');
  freshHost.innerHTML = renderRuntimeEditorBrowserEntries(createUIContext(ctrl.game), ctrl.panelState);
  const freshPane = freshHost.querySelector<HTMLElement>('.runtime-editor-content-browser__entries');
  if (!freshPane || !scroll) return;
  oldPane.querySelector('[data-runtime-editor-browser-count]')!.textContent = freshPane.querySelector('[data-runtime-editor-browser-count]')?.textContent ?? '0';
  panel.querySelectorAll<HTMLElement>('[data-runtime-editor-kind-tab]').forEach(button => {
    const kind = button.dataset.runtimeEditorKindTab as RuntimeEditorContentKind | undefined;
    if (!kind) return;
    const count = String(runtimeEditorDefinitions(editor, kind).length);
    const badge = button.querySelector('small');
    if (badge) badge.textContent = count;
    button.setAttribute('aria-label', `${kind === 'inits' ? 'Init' : kind === 'areas' ? 'Area' : kind === 'areaMaps' ? 'AreaMap' : kind === 'spots' ? 'Spot' : 'Enhancement'}，${count} 条草稿`);
  });
  const freshScroll = freshPane.querySelector<HTMLElement>('[data-runtime-editor-browser-entry-list]');
  if (freshScroll) scroll.innerHTML = freshScroll.innerHTML;
  const oldFilters = [...oldPane.querySelectorAll<HTMLElement>('[data-runtime-editor-filter]')];
  const newFilters = [...freshPane.querySelectorAll<HTMLElement>('[data-runtime-editor-filter]')];
  oldFilters.forEach((button, index) => {
    const replacement = newFilters[index];
    if (!replacement) return;
    button.textContent = replacement.textContent;
    button.classList.toggle('is-active', replacement.classList.contains('is-active'));
  });
  scroll.scrollTop = scrollTop;
  const input = oldPane.querySelector<HTMLInputElement>('[data-runtime-editor-browser-search]');
  if (input) input.value = search;
  bindRuntimeDatapackEditorActions(ctrl, scroll);
  syncRuntimeEditorBrowserFilter(panel);
  syncRuntimeEditorBrowserFooter(ctrl, panel);
}

function syncRuntimeEditorBrowserDetail(ctrl: RuntimeEditorHost, scope?: ParentNode): boolean {
  const panel = runtimeEditorPanelFor(scope);
  if (!panel || ctrl.runtimeEditorSurface !== 'browser') return false;
  const slot = panel.querySelector<HTMLElement>('[data-runtime-editor-browser-detail]');
  if (!slot) return false;
  slot.innerHTML = renderRuntimeEditorBrowserDetail(createUIContext(ctrl.game), ctrl.panelState);
  bindRuntimeDatapackEditorActions(ctrl, slot);
  const editor = ctrl.panelState.runtimeDatapackEditor;
  const selectedId = editor?.selectedContentKind === 'spots' ? editor.selectedSpotId : editor?.selectedDefinitionId;
  panel.querySelectorAll<HTMLElement>('[data-runtime-editor-entry]').forEach(row => {
    const selected = row.dataset.runtimeEditorEntry === selectedId;
    row.classList.toggle('is-selected', selected);
    const button = row.querySelector<HTMLElement>('.runtime-editor-codex__entry');
    button?.classList.toggle('is-selected', selected);
    button?.setAttribute('aria-selected', String(selected));
  });
  syncRuntimeEditorBrowserFooter(ctrl, panel);
  return true;
}

function launcherPosition(ctrl: RuntimeEditorHost, launcher: HTMLElement, x: number, y: number): { x: number; y: number } {
  const rect = launcher.getBoundingClientRect();
  const width = rect.width || 240;
  const height = rect.height || 220;
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1280;
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 720;
  const next = {
    x: Math.min(Math.max(8, x), Math.max(8, viewportWidth - width - 8)),
    y: Math.min(Math.max(8, y), Math.max(8, viewportHeight - height - 8)),
  };
  ctrl.runtimeEditorLauncherPos = next;
  launcher.style.left = `${next.x}px`;
  launcher.style.top = `${next.y}px`;
  launcher.style.right = 'auto';
  launcher.style.bottom = 'auto';
  return next;
}

function activateRuntimeEditorLauncherEntry(ctrl: RuntimeEditorHost, action: RuntimeEditorLauncherAction): void {
  ctrl.runtimeEditorLauncherOpen = false;
  syncRuntimeEditorLauncher(ctrl);
  if (action === 'close-editing') {
    closeRuntimeEditingState(ctrl);
    return;
  }
  const registered = runtimeEditorLauncherEntries().find(entry => entry.action === action);
  if (registered?.isAvailable && !registered.isAvailable()) return;
  if (registered?.onSelect) {
    registered.onSelect();
    return;
  }
  if (action === 'mod-info') {
    openRuntimeEditorPanel(ctrl, 'mod');
    return;
  }
  if (action === 'content-browser') {
    openRuntimeDatapackEditor(ctrl);
    return;
  }
  if (action === 'runtime-codex') {
    openRuntimeEditorPanel(ctrl, 'codex');
    return;
  }
  hydrateLoadedRuntimeEditor(ctrl);
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor?.enabled) {
    openRuntimeEditorPanel(ctrl);
    return;
  }
  if (!editor.packRecordId) {
    setRuntimeEditorError(editor, '请先从普通数据包复制一个编辑态数据包。');
    openRuntimeEditorPanel(ctrl);
    return;
  }
  if (!editor.modName || !editor.displayName) {
    setRuntimeEditorError(editor, '请先完成 Mod 信息，再创建内容。');
    openRuntimeEditorPanel(ctrl);
    return;
  }
  ctrl.modal.close();
  if (action === 'create-init') {
    prepareRuntimeEditorForNewDefinition(editor, 'inits');
    openRuntimeDefinitionEditor(ctrl, 'inits');
  } else if (action === 'create-area') {
    prepareRuntimeEditorForNewDefinition(editor, 'areas');
    openRuntimeDefinitionEditor(ctrl, 'areas');
  } else {
    const areaId = editor.selectedAreaId ?? ctrl.game.getView().currentAreaId ?? [...ctrl.game.registry.areas.keys()][0];
    if (!areaId) {
      setRuntimeEditorError(editor, '请先创建或选择一个 Area，再创建 Spot。');
      openRuntimeEditorPanel(ctrl);
      return;
    }
    prepareRuntimeEditorForNewSpot(editor, areaId);
    openRuntimeSpotEditor(ctrl);
  }
}

function bindRuntimeEditorLauncherActions(ctrl: RuntimeEditorHost, scope: ParentNode): void {
  scope.querySelector('[data-runtime-editor-launcher-close]')?.addEventListener('click', () => {
    ctrl.runtimeEditorLauncherOpen = false;
    syncRuntimeEditorLauncher(ctrl);
  });
  scope.querySelectorAll<HTMLElement>('[data-runtime-editor-launcher-entry]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.runtimeEditorLauncherEntry as RuntimeEditorLauncherAction | undefined;
      const entries = runtimeEditorLauncherEntries(
        ctrl.panelState.runtimeDatapackEditor?.enabled ? [EXIT_EDITING_LAUNCHER_ENTRY] : [],
      );
      if (action && entries.some(entry => entry.action === action)) activateRuntimeEditorLauncherEntry(ctrl, action);
    });
  });
  const launcher = scope.querySelector<HTMLElement>('[data-runtime-editor-launcher]');
  const handle = scope.querySelector<HTMLElement>('[data-runtime-editor-launcher-drag-handle]');
  if (!launcher || !handle) return;
  handle.addEventListener('pointerdown', event => {
    if ((event.target as Element).closest('button')) return;
    const pointer = event as PointerEvent;
    const rect = launcher.getBoundingClientRect();
    const offsetX = pointer.clientX - rect.left;
    const offsetY = pointer.clientY - rect.top;
    const move = (nextEvent: PointerEvent): void => {
      launcherPosition(ctrl, launcher, nextEvent.clientX - offsetX, nextEvent.clientY - offsetY);
    };
    const stop = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop, { once: true });
  });
}

function openRuntimeDatapackEditor(ctrl: RuntimeEditorHost): void {
  openRuntimeEditorPanel(ctrl, 'browser');
}

function openRuntimeSpotEditor(ctrl: RuntimeEditorHost): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  const spot = editor ? getSelectedRuntimeEditorSpot(editor) : null;
  const areaId = spot?.areaId ?? editor?.selectedAreaId;
  const area = areaId ? ctrl.game.registry.areas.get(areaId) : undefined;
  if (!editor?.enabled || !area) return;
  clearSubDialogs();
  const wasBrowser = ctrl.runtimeEditorSurface === 'browser';
  ctrl.runtimeEditorSurface = 'browser';
  ctrl.runtimeEditorPanelOpen = true;
  if (!wasBrowser || !syncRuntimeEditorBrowserDetail(ctrl)) syncRuntimeEditorPanel(ctrl);
}

function openLoadedRuntimeSpotEditor(ctrl: RuntimeEditorHost, runtimeSpotId?: string): void {
  const host = ctrl.packs;
  const runtimeMod = host.getRuntimeMod?.();
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!runtimeMod || !editor?.enabled || editor.packRecordId !== runtimeMod.targetPackRecordId
    || runtimePackId(host, runtimeMod.modName) !== editor.packRecordId) return;
  if (!editor.formDraft && editor.applied !== false) hydrateRuntimeEditor(editor, runtimeMod);
  const idName = runtimeSpotId?.split(':').pop();
  if (idName) selectRuntimeEditorSpot(editor, idName);
  openRuntimeSpotEditor(ctrl);
}

function openRuntimeSpotDeleteConfirm(ctrl: RuntimeEditorHost, runtimeSpotId?: string): void {
  const host = ctrl.packs;
  const runtimeMod = host.getRuntimeMod?.();
  const editor = ctrl.panelState.runtimeDatapackEditor;
  const idName = runtimeSpotId?.split(':').pop() ?? editor?.selectedSpotId ?? undefined;
  if (idName && editor && !editor.spots.some(spot => spot.idName === idName) && runtimeMod
    && editor.packRecordId === runtimeMod.targetPackRecordId && runtimePackId(host, runtimeMod.modName) === editor.packRecordId
    && !editor.formDraft && editor.applied !== false) hydrateRuntimeEditor(editor, runtimeMod);
  if (idName && editor) selectRuntimeEditorSpot(editor, idName);
  const spot = idName ? editor?.spots.find(item => item.idName === idName) : undefined;
  if (!spot) return;
  const runtimeLoaded = Boolean(runtimeMod?.spots.some(item => item.idName === spot.idName));
  const modal = ctrl.modal.open({
    appearance: 'editor',
    title: '删除临时 Spot',
    body: `<div class="runtime-editor-form"><p>即将删除「${escapeHtml(spot.name || spot.idName)}」。${runtimeLoaded ? '该 Spot 已经应用到 Runtime。' : '该 Spot 尚未应用到 Runtime。'}</p><p class="service-summary">保留：以后重新创建同 ID Spot 时恢复原状态。清理：同时移除当前状态与各 Init 快照中的对应记录。</p></div>`,
    footer: '<button type="button" class="modal-close toolbar-button">取消</button><button type="button" class="toolbar-button mini-action--danger" data-runtime-delete-clean>删除并清理 PlayerData</button><button type="button" class="toolbar-button mini-action--danger" data-runtime-delete-preserve>删除但保留 PlayerData</button>',
    width: 560,
    dismissable: false,
    onClose: clearSubDialogs,
  });
  if (modal) bindRuntimeDatapackEditorActions(ctrl, modal);
}

function openRuntimeDefinitionEditor(ctrl: RuntimeEditorHost, kind: RuntimeEditorContentKind): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor?.enabled) return;
  editor.selectedContentKind = kind;
  clearSubDialogs();
  const wasBrowser = ctrl.runtimeEditorSurface === 'browser';
  ctrl.runtimeEditorSurface = 'browser';
  ctrl.runtimeEditorPanelOpen = true;
  if (!wasBrowser || !syncRuntimeEditorBrowserDetail(ctrl)) syncRuntimeEditorPanel(ctrl);
}

function openRuntimeDefinitionDeleteConfirm(ctrl: RuntimeEditorHost, kind: RuntimeEditorContentKind, idName: string): void {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor) return;
  const definition = runtimeEditorDefinitions(editor, kind).find(item => item.idName === idName);
  if (!definition) return;
  const policy = getContentPolicy(kind);
  const label = kind === 'inits' ? 'Init' : kind === 'areas' ? 'Area' : kind === 'areaMaps' ? 'AreaMap' : 'Enhancement';
  const name = definition && 'name' in definition ? definition.name : idName;
  const applied = runtimeEditorAppliedDefinitions(editor, kind).some(item => item.idName === idName);
  const impact = kind === 'inits' ? renderRuntimeInitDeletionImpact(ctrl, idName) : '';
  const modal = ctrl.modal.open({
    appearance: 'editor',
    title: `删除临时 ${label}`,
    body: `<div class="runtime-editor-form"><p>即将删除「${escapeHtml(name || idName)}」。</p><p class="service-summary">${applied ? `该 ${label} 已应用到 Runtime；确认后会从 Draft 移除，点击“应用到运行时”才会真正移除。` : `该 ${label} 尚未应用到 Runtime，只会从当前 Draft 移除。`}</p>${impact}${policy?.unsupportedFieldHint ? `<p class="runtime-editor-hint">${escapeHtml(policy.unsupportedFieldHint)}</p>` : ''}</div>`,
    footer: '<button type="button" class="modal-close toolbar-button">取消</button><button type="button" class="primary-button primary-button--danger" data-runtime-definition-delete-confirm>确认删除</button>',
    width: 560,
    dismissable: false,
    onClose: clearSubDialogs,
  });
  if (modal) {
    modal.querySelector('[data-runtime-definition-delete-confirm]')?.addEventListener('click', () => {
      if (!removeRuntimeEditorDefinition(editor, kind, idName)) return;
      ctrl.modal.close();
      ctrl.toast.show(`已从 Draft 删除 ${label}：${idName}；请应用到运行时完成删除。`, 'success');
      openRuntimeDatapackEditor(ctrl);
    });
  }
}

function renderRuntimeInitDeletionImpact(ctrl: RuntimeEditorHost, idName: string): string {
  const editor = ctrl.panelState.runtimeDatapackEditor;
  if (!editor?.modName) return '';
  const initId = `${editor.modName}:init:${idName}`;
  const areas = [...ctrl.game.registry.areas.values()].filter(area => area.initId === initId);
  const spotIds = areas.flatMap(area => ctrl.game.registry.spotsOfArea(area.id));
  const view = ctrl.game.getView();
  const active = view.activeInit === initId;
  const areaText = areas.length > 0
    ? areas.map(area => `${area.name || area.id} (${area.id})`).join('、')
    : '无已注册 Area';
  const spotText = spotIds.length > 0 ? `${spotIds.length} 个 Spot` : '无已注册 Spot';
  const storyNames = [...ctrl.game.registry.stories.values()].filter(story => story.initId === initId).map(story => story.name || story.id);
  const activeText = active
    ? `当前 activeInit：${initId}；currentAreaId：${view.currentAreaId ?? '未设置'}。Apply 后会回到 Init 选择界面。`
    : '当前不是 activeInit；不会改变当前玩家位置。';
  return `<section class="runtime-editor-delete-impact" aria-label="删除影响"><h5>删除影响预览</h5><ul><li><span>所属 Area</span><strong>${escapeHtml(areaText)}</strong></li><li><span>关联 Spot</span><strong>${escapeHtml(spotText)}（不会级联删除）</strong></li>${storyNames.length ? `<li><span>所属 Story</span><strong>${escapeHtml(storyNames.join('、'))}</strong></li>` : ''}<li><span>当前定位</span><strong>${escapeHtml(activeText)}</strong></li><li><span>per-Init 快照</span><strong>保留，不自动清理</strong></li></ul><p class="runtime-editor-warning">若仍有 Area 或 Story 归属于该 Init，需先解除对应引用才能删除。</p></section>`;
}

export function bindRuntimeDatapackEditorActions(ctrl:RuntimeEditorHost,scope:ParentNode):void{
  const editor=()=>ctrl.panelState.runtimeDatapackEditor;
  const readModFields=()=>readRuntimeEditorModFields(ctrl,scope);
  const stashSpot=()=>stashSpotForm(ctrl,scope),stashDefinition=()=>stashRuntimeDefinitionForm(ctrl,scope);
  const openEditor=()=>openRuntimeDatapackEditor(ctrl),openSpot=()=>openRuntimeSpotEditor(ctrl);
  const openDefinition=(kind:RuntimeEditorContentKind)=>openRuntimeDefinitionEditor(ctrl,kind);
  const saveSpot=(reopen?:boolean)=>saveRuntimeSpotDraft(ctrl,scope,formNavigation(ctrl),reopen),saveDefinition=(reopen?:boolean)=>saveRuntimeDefinitionDraft(ctrl,scope,formNavigation(ctrl),reopen);
  const withStyles=(trigger:Element,open:()=>void)=>{ctrl.withRuntimeStyles(trigger,open);};
  const toast:import('../components/shared/toast').ToastService['show']=(...args)=>ctrl.toast.show(...args);
  bindRuntimeDraftCapture({editor,readModFields,stashSpot,stashDefinition,scheduleDraft:()=>scheduleRuntimeEditorDraft(ctrl),
    openReference:(label,field)=>openRuntimeStoryReference(ctrl,label,field),context:()=>createUIContext(ctrl.game)},scope);
  bindRuntimeChromeActions({editor,flushDraft:()=>flushRuntimeEditorDraft(ctrl),closePanel:()=>{ctrl.runtimeEditorPanelOpen=false;ctrl.panelState.runtimeEditorPanelOpen=false;},
    clearDialogs:clearSubDialogs,refreshPanel:()=>syncRuntimeEditorPanel(ctrl),refreshWorkspace:()=>ctrl.refreshWorkspace(),exportPack:()=>downloadRuntimeEditorPack(ctrl,scope),
    openPack:id=>ctrl.openPackRecordEditor(id),setSurface:value=>{ctrl.runtimeEditorSurface=value;},launcherOpen:()=>ctrl.runtimeEditorLauncherOpen,
    closeLauncher:()=>{ctrl.runtimeEditorLauncherOpen=false;},refreshLauncher:()=>syncRuntimeEditorLauncher(ctrl),
    openLauncher:()=>openRuntimeEditorLauncher(ctrl),withStyles,stashSpot,stashDefinition,openEditor,openSpot,openDefinition,closeEditing:()=>closeRuntimeEditingState(ctrl)},scope);
  bindRuntimeSubmitActions({editor,writeReady:value=>runtimeEditorWriteSourceReady(ctrl,applyPresentation(ctrl),value),readModFields,
    loadedNames:()=>ctrl.game.registry.loadedModNames,runtimeMod:()=>ctrl.packs.getRuntimeMod?.(),
    setMetadata:ctrl.commands.setRuntimeModMetadata?value=>ctrl.commands.setRuntimeModMetadata!(value):undefined,toast,
    openMod:()=>openRuntimeEditorPanel(ctrl,'mod'),refreshCreate:()=>syncRuntimeEditorCreateActions(ctrl),openEditor,saveSpot,saveDefinition},scope);
  bindRuntimeCollectionActions(ctrl,scope);
  const worldForm:WorldFormPort={
    editor,stashDefinition,initProblems:value=>runtimeEditorInitProblems(createUIContext(ctrl.game),value,value.formDraft??{}),
    openDefinition,registryArea:id=>ctrl.game.registry.areas.get(id),authoringAreas:id=>(ctrl.authoringProjectIndex()?.candidates('areas',id)??[]).map(area=>({
      duplicate:area.declaration.state==='duplicate',initId:(area.declaration.record.value as {initId?:unknown}|undefined)?.initId,
    })),
  };
  bindRuntimeInitAreaActions(worldForm,scope);
  bindRuntimeAreaTopologyActions(worldForm,scope);
  bindRuntimeRowActions({editor,saveSpot,saveDefinition,apply:(ids,source)=>applyRuntimeEditorDraft(ctrl,applyPresentation(ctrl),ids,source),
    openDefinition,confirmDefinitionDelete:(kind,id)=>openRuntimeDefinitionDeleteConfirm(ctrl,kind,id),toast,openEditor,
    surface:()=>ctrl.runtimeEditorSurface,browserPanel:()=>runtimeEditorPanelFor(scope),filterBrowser:syncRuntimeEditorBrowserFilter,openSpot,
    confirmSpotDelete:id=>openRuntimeSpotDeleteConfirm(ctrl,id),stashSpot,stashDefinition,
    currentArea:()=>ctrl.game.getView().currentAreaId??[...ctrl.game.registry.areas.keys()][0],withStyles,
    openLoadedSpot:id=>openLoadedRuntimeSpotEditor(ctrl,id),removeSpot:preserve=>removeRuntimeSpot(ctrl,applyPresentation(ctrl),preserve)},scope);
}

/** 编辑态常驻快捷入口：在当前游戏位置直接创建 Area。 */
export function syncRuntimeAreaCreateAction(ctrl: RuntimeEditorHost): void {
  syncRuntimeEditorPanel(ctrl);
}

export function syncRuntimeEditorCreateActions(ctrl: RuntimeEditorHost): void {
  ctrl.toast.removeAction('runtime-init-create');
  ctrl.toast.removeAction('runtime-area-create');
  ctrl.toast.removeAction('runtime-spot-create');
  syncRuntimeEditorLauncher(ctrl);
  syncRuntimeEditorPanel(ctrl);
}

/** 兼容旧调用点：编辑器入口统一由 body 级浮动工作区承载。 */
export function syncRuntimeInitCreateAction(ctrl: RuntimeEditorHost): void {
  syncRuntimeEditorPanel(ctrl);
}

function formNavigation(ctrl:RuntimeEditorHost):RuntimeEditorFormNavigation{
 return {openPanel:surface=>openRuntimeEditorPanel(ctrl,surface),openDefinition:kind=>openRuntimeDefinitionEditor(ctrl,kind),openSpot:()=>openRuntimeSpotEditor(ctrl),syncEntries:scope=>syncRuntimeEditorBrowserEntries(ctrl,scope),syncCreate:()=>syncRuntimeEditorCreateActions(ctrl)};
}
function applyPresentation(ctrl:RuntimeEditorHost):RuntimeEditorApplyPresentation{
 return {syncPanel:()=>syncRuntimeEditorPanel(ctrl),syncCreate:()=>syncRuntimeEditorCreateActions(ctrl),openSpot:()=>openRuntimeSpotEditor(ctrl),openMod:()=>openRuntimeDatapackEditor(ctrl),openPanel:surface=>openRuntimeEditorPanel(ctrl,surface)};
}
