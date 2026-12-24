import type { StoryEditorController } from '../story-editor/controller';
import type { EditorWorkbench } from '../workspace/editor-workbench';
import type { SurfaceStyleLoader } from '../utilities/surface-styles';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import { parseStoryExplorerSource } from '../story-editor/pack-source';
import type { StoryEditorTarget } from '../story-editor/model';
import type { WorldEntityRef } from '../runtime-editor/world-browser';
import { worldBrowseProviderKey, type WorldBrowseInstanceState } from '../runtime-editor/world-browser-provider';

export type DevNavigationRequest =
  | { page: 'game' }
  | { page: 'tab'; id: string }
  | { page: 'story-editor'; target?: StoryEditorTarget; source?: string }
  | { page: 'world-editor'; target?: WorldEntityRef; source?: string };

export interface DevNavigationSnapshot {
  instanceId?: string;
  url?: string;
  status: 'ready' | 'navigating';
  route: WorkspaceRoute;
  resource?: { provider: 'story' | 'world'; kind: 'story' | 'entry' | 'init' | 'area' | 'spot'; id: string; source?: string };
  layout?: { mode: string; view: string; ribbon: string; leftWidth: number; rightWidth: number };
}

export type DevNavigationResult =
  | { ok: true; current: DevNavigationSnapshot }
  | { ok: false; code: 'superseded' | 'invalid-request' | 'unsupported-layout-override' | 'invalid-target' | 'style-load-failed' | 'gate-blocked' | 'navigation-incomplete'; message: string; current: DevNavigationSnapshot };

export interface DevNavigationApi {
  instances(): Array<{ id: string; active: boolean; provider: string; title: string; recent: number | null; url: string }>;
  ready(): Promise<DevNavigationSnapshot>;
  current(): DevNavigationSnapshot;
  navigate(request: unknown): Promise<DevNavigationResult>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRequest(value: unknown): DevNavigationRequest | undefined {
  if (!isRecord(value) || typeof value.page !== 'string') return undefined;
  if ('mode' in value || 'view' in value) return undefined;
  if (value.page === 'tab' && typeof value.id === 'string' && value.id) return { page: 'tab', id: value.id };
  if (value.page === 'game') return value.target === undefined && value.source === undefined ? { page: 'game' } : undefined;
  if (value.page === 'story-editor') {
    if (value.target === undefined) return value.source === undefined ? { page: value.page } : undefined;
    if (value.source !== undefined && (typeof value.source !== 'string' || !parseStoryExplorerSource(value.source))) return undefined;
    if (!isRecord(value.target) || (value.target.kind !== 'story' && value.target.kind !== 'entry') || typeof value.target.id !== 'string' || !value.target.id) return undefined;
    return { page: value.page, source: value.source as string | undefined, target: { kind: value.target.kind, id: value.target.id } };
  }
  if (value.page === 'world-editor') {
    if (value.target === undefined) return value.source === undefined ? { page: value.page } : undefined;
    if (value.source !== undefined && (typeof value.source !== 'string' || value.source !== '' && (!value.source.startsWith('pack:') || value.source.length <= 5))) return undefined;
    if (!isRecord(value.target) || (value.target.kind !== 'init' && value.target.kind !== 'area' && value.target.kind !== 'spot') || typeof value.target.id !== 'string' || !value.target.id) return undefined;
    return { page: value.page, source: value.source as string | undefined, target: { kind: value.target.kind, id: value.target.id } };
  }
  return undefined;
}

/** Turn /game query parameters into the same input accepted by the script API. */
export function devNavigationRequestFromSearch(search: string): unknown | undefined {
  const params = new URLSearchParams(search);
  const pages = params.getAll('devPage');
  if (pages.length === 0) return undefined;
  if (pages.length !== 1 || !pages[0]) return { page: '__invalid__' };
  const page = pages[0];
  const kinds = params.getAll('kind');
  const ids = params.getAll('id');
  const sources = params.getAll('source');
  if (kinds.length > 1 || ids.length > 1 || sources.length > 1) return { page: '__invalid__' };
  const kind = kinds[0];
  const id = ids[0];
  const source = sources[0];
  if (page === 'game') {
    if (kind !== undefined || id !== undefined || source !== undefined) return { page: '__invalid__' };
    return { page, ...(params.has('mode') ? { mode: params.get('mode') } : {}), ...(params.has('view') ? { view: params.get('view') } : {}) };
  }
  if (page === 'story-editor' || page === 'world-editor') {
    if ((kind === undefined) !== (id === undefined) || source !== undefined && kind === undefined) return { page: '__invalid__' };
    const target = kind === undefined ? undefined : { kind, id };
    return { page, target, source, ...(params.has('mode') ? { mode: params.get('mode') } : {}), ...(params.has('view') ? { view: params.get('view') } : {}) };
  }
  return { page };
}

// Hashes are development commands. Keep the query (including devConsole) intact.
const encode = (value: string) => encodeURIComponent(value).replace(/%3A/g, ':');
function debugUrl(kind: string, id: string, source?: string) {
  // A full /game URL redirects and would destroy the very instance being addressed.
  if (kind === 'tab') return '#tab/' + encode(id);
  const url = new URL(window.location.href);
  if (url.pathname === '/src/ui/index.html') url.pathname = '/game';
  for (const key of ['devPage','kind','id','source']) url.searchParams.delete(key);
  url.hash = kind + '/' + encode(id) + (source ? '?source=' + encode(source) : '');
  return url.href;
}

export function devNavigationRequestFromHash(hash: string): unknown | undefined {
  if (hash === '#game') return { page: 'game' };
  const match = /^#(story|entry|init|area|spot|tab)\/([^?]*)(?:\?(.*))?$/.exec(hash);
  if (!match) return undefined;
  const [, kind, segment, query] = match;
  const invalid = { page: '__invalid__' };
  if (!segment || segment.includes('/') || /%(?![a-f\d]{2})/i.test(segment + (query ?? ''))) return invalid;
  let id: string;
  try { id = decodeURIComponent(segment); } catch { return invalid; }
  if (kind === 'tab') return query === undefined ? { page: 'tab', id } : invalid;
  const params = new URLSearchParams(query);
  if ([...params.keys()].some(key => key !== 'source') || params.getAll('source').length > 1) return invalid;
  const story = kind === 'story' || kind === 'entry';
  const source = params.get('source') ?? (story ? '' : undefined);
  return { page: story ? 'story-editor' : 'world-editor', target: { kind, id }, source };
}

function numericStyle(shell: HTMLElement, property: string): number {
  const value = getComputedStyle(shell).getPropertyValue(property) || shell.style.getPropertyValue(property);
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export interface DevNavigationPort {
  root:HTMLElement;
  route():WorkspaceRoute;
  workbenchOpen():boolean;
  browseInstances:Pick<EditorWorkbench['browseInstances'],'active'|'snapshot'|'captureTransition'>;
  storyEditor:Pick<StoryEditorController,'state'|'canNavigateToTarget'|'navigateToTarget'>;
  prepareWorkbenchNavigation():()=>boolean;
  loadSurfaceStyles?:SurfaceStyleLoader;
  activateEditorBrowseInstance(id:string):boolean;
  goToGame():void;
  openStoryEditor():void;
  openWorldBrowser():void;
  canNavigateToWorldEntity(ref:WorldEntityRef,source?:string):boolean;
  navigateToWorldEntity(ref:WorldEntityRef,source?:string):boolean;
}
export function createDevNavigation(controller: DevNavigationPort): DevNavigationApi {
  let sequence = 0;
  let pending: number | undefined;

  const current = (): DevNavigationSnapshot => {
    const route = controller.route();
    const shell = controller.root.querySelector<HTMLElement>('[data-editor-workspace]');
    const snapshot: DevNavigationSnapshot = { status: pending === undefined ? 'ready' : 'navigating', route };
    if (shell) {
      snapshot.layout = {
        mode: shell.dataset.editorWorkspaceMode ?? '',
        view: shell.dataset.editorWorkspaceView ?? '',
        ribbon: shell.querySelector<HTMLElement>('[data-editor-workspace-header]')?.dataset.editorWorkspaceRibbon ?? '',
        leftWidth: numericStyle(shell, '--editor-track-left'),
        rightWidth: numericStyle(shell, '--editor-track-right'),
      };
    }
    const active = controller.workbenchOpen() ? controller.browseInstances.active : undefined;
    if (active) snapshot.instanceId = active.id;
    if (active?.providerKey === 'story') {
      const target = controller.storyEditor.state.target;
      if (target) snapshot.resource = { provider: 'story', ...target, source: controller.storyEditor.state.sourceSelection ?? '' };
    } else if (active?.providerKey === worldBrowseProviderKey) {
      const { target, packRecordId, sourceKey } = (active.state as WorldBrowseInstanceState).provider;
      if (target) snapshot.resource = { provider: 'world', ...target,
        source: packRecordId ? `pack:${packRecordId}` : sourceKey?.startsWith('pack:') ? sourceKey : '' };
    }
    const resource = snapshot.resource;
    if (resource) snapshot.url = debugUrl(resource.kind, resource.id, resource.source);
    else if (active) snapshot.url = debugUrl('tab', active.id);
    return snapshot;
  };
  const ready = async (): Promise<DevNavigationSnapshot> => current();

  const navigate = async (input: unknown): Promise<DevNavigationResult> => {
    const reject = (code: Extract<DevNavigationResult, { ok: false }>['code'], message: string): DevNavigationResult =>
      ({ ok: false, code, message, current: current() });
    if (isRecord(input) && ('mode' in input || 'view' in input)) {
      return reject('unsupported-layout-override', 'URL Mode/View overrides are deferred; use the Editor Layout controls.');
    }
    const request = parseRequest(typeof input === 'string' && input.includes('#')
      ? devNavigationRequestFromHash(input.slice(input.indexOf('#'))) : input);
    if (!request) return reject('invalid-request', 'The development navigation request is invalid.');

    const id = ++sequence;
    pending = id;
    const ownsIntent = controller.prepareWorkbenchNavigation();
    const ownsRequest = () => pending === id && ownsIntent();
    const finish = () => { if (pending === id) pending = undefined; };
    const fail = (code: Extract<DevNavigationResult, { ok: false }>['code'], message: string) => {
      finish();
      return reject(code, message);
    };
    const superseded = () => fail('superseded', 'A newer workspace navigation replaced this request.');
    try {
      const surface = request.page === 'story-editor' ? 'story' : request.page === 'world-editor' ? 'world-editor' : undefined;
      try {
        if (surface) await controller.loadSurfaceStyles?.(surface);
      } catch {
        return ownsRequest() ? fail('style-load-failed', `Could not load the ${surface} editor styles.`) : superseded();
      }
      if (!ownsRequest()) return superseded();

      if (request.page === 'tab') {
        if (!controller.workbenchOpen() || !controller.browseInstances.snapshot().instances.some(row => row.id === request.id)) {
          return fail('invalid-target', '该浏览实例已关闭或不属于当前页面。');
        }
        if (!controller.activateEditorBrowseInstance(request.id)) return fail('gate-blocked', '当前工作台不能切换实例。');
      } else if (request.page === 'game') {
        controller.goToGame();
      } else if (request.page === 'story-editor') {
        if (!request.target) controller.openStoryEditor();
        else {
          if (!controller.storyEditor.canNavigateToTarget(request.target, request.source)) {
            return fail('invalid-target', 'The requested Story or Entry is not available in that source.');
          }
          if (!controller.storyEditor.navigateToTarget(request.target, request.source)) {
            return fail('navigation-incomplete', 'The requested Story or Entry could not be opened and located.');
          }
        }
      } else if (!request.target) controller.openWorldBrowser();
      else {
        if (!controller.canNavigateToWorldEntity(request.target, request.source)) {
          return fail('invalid-target', 'The requested World entity is not available in that source.');
        }
        if (!controller.navigateToWorldEntity(request.target, request.source)) {
          return fail('navigation-incomplete', 'The requested World entity could not be opened and located.');
        }
      }

      finish();
      const after = current();
      if (request.page === 'tab') {
        if (after.instanceId !== request.id) return fail('navigation-incomplete', '没有激活指定实例。');
      } else if (request.page !== 'game' && request.target) {
        const provider = request.page === 'story-editor' ? 'story' : 'world';
        // A published World definition can still report the pack owning the running definition.
        // An explicit empty source is validated as a runtime-only route before dispatch.
        const runtimeWorld = request.page === 'world-editor' && request.source === ''
          && (controller.browseInstances.active?.state as WorldBrowseInstanceState | undefined)?.provider?.workingRevision === undefined;
        if (after.resource?.provider !== provider || after.resource.kind !== request.target.kind
          || after.resource.id !== request.target.id || request.source !== undefined && !runtimeWorld && after.resource.source !== request.source) {
          return fail('navigation-incomplete', 'The resolved active document does not match the requested target and source.');
        }
      } else if (after.route.kind !== request.page || request.page !== 'game' && !controller.workbenchOpen()) {
        return fail('gate-blocked', 'The current workspace refused to switch.');
      }
      return { ok: true, current: after };
    } catch (error) {
      return fail('navigation-incomplete', error instanceof Error ? error.message : String(error));
    }
  };

  const instances = () => {
    const { instances, activity } = controller.browseInstances.captureTransition();
    return instances.map(row => ({
      id: row.id, active: activity.activeId === row.id, provider: row.providerKey, title: row.presentation.title,
      recent: activity.recency.indexOf(row.id) + 1 || null, url: debugUrl('tab', row.id),
    }));
  };
  return { ready, current, navigate, instances };
}
