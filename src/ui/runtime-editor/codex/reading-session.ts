import { createCodexShellState, getSelectedCodexEntry, reduceCodexShellState } from './state';
import type { CodexShellAction } from './state';
import type { CodexEntryView, CodexPane, CodexShellState, CodexInspectorTab as InspectorTab, RuntimeContentBrowserShellView } from './model';
import { patchCodexPane, type CodexOverlayBoundary } from './dom-updates';

export interface CodexPanelPorts {
  read(): RuntimeContentBrowserShellView;
  parts(state:CodexShellState,tab:InspectorTab,view?:RuntimeContentBrowserShellView):{state:CodexShellState;navigationPane:string;entriesPane:string;detailPane:string};
  definition(selected:CodexEntryView):{readonly raw:unknown}|undefined|null;
  overlays:CodexOverlayBoundary;
  feedback(message:string,tone:'info'|'success'|'error'):void;
  close():void;
  selectTool(tool:'mod'|'browser'|'codex'|'definition'|'spot'):void;
}

const panelOwners=new WeakMap<HTMLElement,CodexReadingSession>();

/** Reading survives a closed panel. Its input lease lasts only as long as the same mounted root. */
export class CodexReadingSession {
  state=createCodexShellState();
  tab:InspectorTab='overview';
  private mount?:{root:HTMLElement;events:AbortController};
  attach(root:HTMLElement,ports:CodexPanelPorts):void {
    if(this.mount?.root===root)return;
    this.detach();
    panelOwners.get(root)?.detach();
    panelOwners.set(root,this);
    const events=new AbortController();
    this.mount={root,events};
    bindCodexPanel(this,ports,root,events.signal);
  }
  detach():void {
    const mount=this.mount;if(!mount)return;
    this.mount=undefined;mount.events.abort();
    if(panelOwners.get(mount.root)===this)panelOwners.delete(mount.root);
  }
}

function bindCodexPanel(session:CodexReadingSession,ports:CodexPanelPorts,scope:HTMLElement,signal:AbortSignal):void {
  const view=ports.read;
  const reduce = (action: CodexShellAction, patch: { readonly navigation?: boolean; readonly entries?: boolean; readonly detail?: boolean } = {}): void => {
    const previous = session.state;
    const reading = {
      inspectorTab: session.tab,
      listScrollTop: scope.querySelector<HTMLElement>('.runtime-editor-codex__entries-wrap')?.scrollTop ?? 0,
      detailScrollTop: scope.querySelector<HTMLElement>('.runtime-editor-codex__detail-body')?.scrollTop ?? 0,
    };
    const projection=view();
    const next = reduceCodexShellState(projection, { ...previous, reading }, action);
    const restoring = action.type === 'go-back' || action.type === 'go-forward';
    session.state = next;
    if (restoring) session.tab = next.reading?.inspectorTab ?? 'overview';
    const entryChanged = previous.selectedEntryKey !== next.selectedEntryKey;
    refreshRuntimeEditorCodexPanel(session, ports, scope, { ...patch, ...(restoring ? { entries: true } : {}), resetDetail: entryChanged }, projection);
    if (entryChanged || restoring) {
      const detail = scope.querySelector<HTMLElement>('.runtime-editor-codex__detail-body');
      const list = scope.querySelector<HTMLElement>('.runtime-editor-codex__entries-wrap');
      if (detail) detail.scrollTop = restoring ? next.reading?.detailScrollTop ?? 0 : 0;
      if (restoring && list) list.scrollTop = next.reading?.listScrollTop ?? 0;
    }
  };
  scope.addEventListener('input', event => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.matches('[data-codex-query]')) return;
    if (!(event instanceof InputEvent) || !event.isComposing) reduce({ type: 'set-query', query: target.value });
  }, {signal});
  scope.addEventListener('compositionend', event => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.matches('[data-codex-query]')) reduce({ type: 'set-query', query: target.value });
  }, {signal});
  scope.addEventListener('keydown', event => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const inspector = target.closest<HTMLElement>('[data-codex-inspector]');
    const inspectorTab = target.closest<HTMLButtonElement>('button[data-codex-inspector-tab]')
      ?? (target === inspector
        ? inspector?.querySelector<HTMLButtonElement>('button[data-codex-inspector-tab][aria-selected="true"]') ?? null
        : null);
    if (inspector && inspectorTab) {
      const tabs = [...inspector.querySelectorAll<HTMLButtonElement>('button[data-codex-inspector-tab]')];
      const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const tabIndex = tabs.indexOf(inspectorTab);
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : offset ? (tabIndex + offset + tabs.length) % tabs.length : -1;
      if (index < 0 || !tabs[index]) return;
      event.preventDefault();
      const nextTab = tabs[index];
      const nextTabId = nextTab.dataset.codexInspectorTab;
      nextTab.click();
      if (nextTabId) scope.querySelector<HTMLButtonElement>(`button[data-codex-inspector-tab="${nextTabId}"]`)?.focus();
      return;
    }
    if (!target.matches('[role="tab"]')) return;
    const tabs = [...(target.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])];
    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : offset ? (tabs.indexOf(target) + offset + tabs.length) % tabs.length : -1;
    if (index < 0 || !tabs[index]) return;
    event.preventDefault();
    tabs[index].click();
    tabs[index].focus();
  }, {signal});
  scope.addEventListener('toggle', event => {
    const target = event.target;
    if (!(target instanceof HTMLDetailsElement) || !target.matches('[data-codex-kind-filter]')) return;
    session.state = { ...session.state, kindFilterOpen: target.open };
    target.querySelector<HTMLElement>('.runtime-editor-codex__kind-filter-summary')
      ?.setAttribute('aria-expanded', String(target.open));
  }, {capture:true,signal});
  scope.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const close = target.closest<HTMLElement>('[data-runtime-editor-panel-close]');
    if (close) {ports.close();return;}
    const surfaceButton=target.closest<HTMLElement>('[data-runtime-editor-surface]');
    if(surfaceButton){const surface=surfaceButton.dataset.runtimeEditorSurface;
      if(surface==='browser'||surface==='mod'||surface==='codex'||surface==='definition'||surface==='spot')ports.selectTool(surface);
      return;
    }
    const categoryButton = target.closest<HTMLElement>('[data-codex-category]');
    if (categoryButton) {
      reduce({ type: 'select-category', category: categoryButton.dataset.codexCategory || null });
      return;
    }
    const navigationModeButton = target.closest<HTMLElement>('[data-codex-navigation-mode]');
    if (navigationModeButton) {
      const mode = navigationModeButton.dataset.codexNavigationMode;
      if (mode === 'categories' || mode === 'scopes') {
        reduce({ type: 'select-navigation-mode', mode }, { navigation: true, entries: false, detail: false });
      }
      return;
    }
    if (target.closest('[data-codex-locate]')) {
      reduce({ type: 'locate-entry' });
      scope.querySelector<HTMLElement>('[data-codex-entry].is-selected')?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    const modButton = target.closest<HTMLElement>('[data-codex-mod]');
    if (modButton) {
      reduce({ type: 'select-mod', modId: modButton.dataset.codexMod || null });
      return;
    }
    const kindButton = target.closest<HTMLElement>('[data-codex-kind]');
    if (kindButton) {
      reduce({ type: 'select-kind', definitionKind: kindButton.dataset.codexKind || null });
      return;
    }
    const entryButton = target.closest<HTMLElement>('[data-codex-entry]');
    if (entryButton) {
      reduce(
        { type: 'select-entry', entryKey: entryButton.dataset.codexEntry ?? null },
        { entries: false },
      );
      return;
    }
    const referenceButton = target.closest<HTMLButtonElement>('button[data-codex-reference-target]');
    if (referenceButton) {
      const entryKey = referenceButton.dataset.codexReferenceTarget;
      if (entryKey) {
        reduce({ type: 'open-entry', entryKey, locationHint: referenceButton.dataset.codexReferenceLocation }, { entries: false });
        const hint = referenceButton.dataset.codexReferenceLocation;
        if (hint) [...scope.querySelectorAll<HTMLElement>('[data-codex-reference-path], [data-codex-field-path]')]
          .find(node => node.dataset.codexReferencePath === hint || node.dataset.codexFieldPath === hint)?.scrollIntoView?.({ block: 'nearest' });
      }
      return;
    }
    const navigationButton = target.closest<HTMLButtonElement>('[data-codex-navigation]');
    if (navigationButton && !navigationButton.disabled) {
      const direction = navigationButton.dataset.codexNavigation;
      if (direction === 'back') reduce({ type: 'go-back' }, { entries: false });
      if (direction === 'forward') reduce({ type: 'go-forward' }, { entries: false });
      return;
    }
    if (target.closest('[data-codex-copy-id]')) {
      void copyRuntimeCodexId(session,ports);
      return;
    }
    if (target.closest('[data-codex-copy-raw]')) {
      void copyRuntimeCodexRaw(session,ports);
      return;
    }
    const mobileButton = target.closest<HTMLElement>('button[data-codex-mobile-pane]');
    if (mobileButton) {
      const pane = mobileButton.dataset.codexMobilePane as CodexPane | undefined;
      if (pane === 'mods' || pane === 'entries' || pane === 'detail') reduce({ type: 'select-pane', pane }, { entries: false, detail: false });
      return;
    }
    const inspectorButton = target.closest<HTMLElement>('button[data-codex-inspector-tab]');
    if (inspectorButton) {
      const tab = inspectorButton.dataset.codexInspectorTab as InspectorTab | undefined;
      if (tab === 'overview' || tab === 'relations' || tab === 'raw') {
        session.tab = tab;
        refreshRuntimeEditorCodexPanel(session, ports, scope, { entries: false, detail: true, detailContentOnly: true });
        scope.querySelector<HTMLElement>(`button[data-codex-inspector-tab="${tab}"]`)?.focus();
      }
    }
  }, {signal});
}

function refreshRuntimeEditorCodexPanel(
  session:CodexReadingSession, ports:CodexPanelPorts,
  scope: HTMLElement,
  patch: { readonly navigation?: boolean; readonly entries?: boolean; readonly detail?: boolean; readonly detailContentOnly?: boolean; readonly resetDetail?: boolean } = {},
  projection?:RuntimeContentBrowserShellView,
): void {
  const codex = scope.querySelector<HTMLElement>('[data-runtime-editor-codex]');
  if (!codex) return;
  const parts=ports.parts(session.state,session.tab,projection);
  session.state = parts.state;
  if (patch.navigation !== false && (patch.entries !== false || patch.navigation === true)) {
    patchCodexPane(codex, 'mods', parts.navigationPane, ports.overlays);
  }
  if (patch.entries !== false) {
    patchCodexPane(codex, 'entries', parts.entriesPane, ports.overlays);
  } else {
    syncRuntimeCodexEntrySelection(codex, parts.state.selectedEntryKey);
  }
  if (patch.detail !== false) {
    patchCodexPane(codex, 'detail', parts.detailPane, ports.overlays, patch.resetDetail);
  }
  codex.dataset.codexMobilePane = parts.state.mobilePane;
  codex.querySelectorAll<HTMLButtonElement>('button[data-codex-mobile-pane]').forEach(button => {
    const active = button.dataset.codexMobilePane === parts.state.mobilePane;
    button.classList.toggle('is-active', active);
    if (!button.className) button.removeAttribute('class');
    button.setAttribute('aria-selected', String(active));
  });
}

function syncRuntimeCodexEntrySelection(scope: HTMLElement, selectedEntryKey: string | null): void {
  const selectedButton = scope.querySelector<HTMLElement>('[data-codex-entry].is-selected');
  if (selectedButton && selectedButton.dataset.codexEntry !== selectedEntryKey) {
    selectedButton.classList.remove('is-selected');
    selectedButton.setAttribute('aria-selected', 'false');
  }

  if (!selectedEntryKey) return;
  const nextButton = [...scope.querySelectorAll<HTMLElement>('[data-codex-entry]')]
    .find(button => button.dataset.codexEntry === selectedEntryKey);
  if (!nextButton) return;
  nextButton.classList.add('is-selected');
  nextButton.setAttribute('aria-selected', 'true');
}

async function copyRuntimeCodexId(session:CodexReadingSession,ports:CodexPanelPorts): Promise<void> {
  const selected = getSelectedCodexEntry(ports.read(), session.state);
  if (!selected) return;
  if (!navigator.clipboard?.writeText) {
    ports.feedback('当前环境不支持复制，请选中 ID 文本复制', 'info');
    return;
  }
  try {
    await navigator.clipboard.writeText(selected.fullId);
    ports.feedback('ID 已复制', 'success');
  } catch {
    ports.feedback('复制失败，请选中 ID 文本复制', 'info');
  }
}

async function copyRuntimeCodexRaw(session:CodexReadingSession,ports:CodexPanelPorts): Promise<void> {
  const runtimeView = ports.read();
  const selected = getSelectedCodexEntry(runtimeView, session.state);
  if (!selected) {
    ports.feedback('当前没有选中的 Def', 'info');
    return;
  }

  const detail=ports.definition(selected);
  if (!detail) {
    ports.feedback('当前 Def 已不在 Runtime 有效视图中', 'error');
    return;
  }

  let rawJson: string;
  try {
    rawJson = JSON.stringify(detail.raw, null, 2);
  } catch {
    ports.feedback('原始数据无法序列化', 'error');
    return;
  }

  const writeText = typeof navigator !== 'undefined' ? navigator.clipboard?.writeText : undefined;
  if (!writeText) {
    ports.feedback('当前环境不支持复制原始数据', 'info');
    return;
  }

  try {
    await writeText.call(navigator.clipboard, rawJson);
    ports.feedback('原始 JSON 已复制', 'success');
  } catch {
    ports.feedback('复制失败，请检查剪贴板权限', 'error');
  }
}
