import type { UIContext, MapFlowReader, PresentationHostStateResult } from './context-contracts';
export type { UIContext, MapFlowReader, PresentationHostStateResult } from './context-contracts';
import { formatNumber, escapeHtml, formatTime } from '../presentation/view-format';
export { formatNumber, escapeHtml } from '../presentation/view-format';
import { makeConsumerTheme, type ThemeConsumerInput, type ConsumerThemeCache } from '../presentation/next-consumer-bindings';
import type { Recipe } from '../../engine/theme-next/types';
import { characterFacts } from '../presentation/character-facts';
import type { GameView } from '../../arona-clicker/contracts/runtime/view';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import { displayName } from '../../engine/core/display-name';
import type { BackgroundDecorationView, BackgroundView, BackgroundInk, PresentationView } from '../presentation/view-contracts';
import { backgroundInkService } from '../presentation/background-color';
import { DEFAULT_PANEL_OPACITY } from '../presentation/presentation-config';
import type { PresentationHostState, PresentationTextColorMode } from '../../engine/types/theme';
import { resolveThemeBackgroundCascade, themeBaseColorForState, themeBaseLayerForState } from '../presentation/theme-cascade-service';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';

function mergeDecoration(base: BackgroundDecorationView | undefined, overlay: BackgroundDecorationView | undefined): BackgroundDecorationView | undefined {
  if (!base && !overlay) return undefined;
  return { ...base, ...overlay };
}

const emptyPresentation: PresentationView = {
  region: () => ({ layers: [], components: [] }),
  host: () => ({ layers: [], opacity: DEFAULT_PANEL_OPACITY, layerOrder: [] }),
  hasHost: () => false,
  shapeForHost: () => undefined,
  shapeParametersForHost: () => ({}),
  panelOpacity: () => DEFAULT_PANEL_OPACITY,
  asset: () => undefined,
  motion: () => undefined,
  stateAppearance: () => undefined,
};

function commonUIContext(game:GameReadModel,background:BackgroundView|undefined,presentation:PresentationView|undefined,
  selectorThemePolicy?:UIContext['selectorThemePolicy'],mapFlow?:MapFlowReader,viewOverride?:Partial<GameView>):
  Omit<UIContext,'backgroundForHost'|'presentationHostState'|'textColorModeForHost'|'hoverTextColorModeForHost'> {
  return {
    game,
    authoringProjectIndex: (game as typeof game & { authoringProjectIndex?: AuthoringProjectIndex }).authoringProjectIndex,
    world: game.world,
    view: { ...game.getView(), ...viewOverride },
    saveExists: Boolean((game as { hasSavedCheckpoint?: boolean }).hasSavedCheckpoint),
    formatNumber,
    escapeHtml,
    formatTime,
    nameOf: (type, id) => type === 'character' || type === 'variant'
      ? characterFacts(game, { kind: type, id }, 'scene')?.name ?? displayName(game.registry, type, id)
      : displayName(game.registry, type, id),
    background: background ?? { layers: [] },
    presentation: presentation ?? emptyPresentation,
    selectorThemePolicy,
    mapFlow,
    entityPresentation: game.entityPresentation,
  };
}

export function createUIContext(
  game: GameReadModel,
  background?: BackgroundView,
  presentation?: PresentationView,
  selectorThemePolicy?: UIContext['selectorThemePolicy'],
  mapFlow?: MapFlowReader,
  viewOverride?: Partial<GameView>,
): UIContext {
  const presentationView = presentation ?? emptyPresentation;
  const resolveHostId = (hostId: string): string | undefined => {
    let candidate = hostId;
    while (candidate) {
      if (presentationView.hasHost(candidate)) return candidate;
      const separator = candidate.lastIndexOf('.');
      candidate = separator >= 0 ? candidate.slice(0, separator) : '';
    }
    return undefined;
  };
  /**
   * 宿主自有背景图层的合成代表色（以主题面板基底作透明层底色）。
   * 仅当宿主自身声明了背景图层时返回非 null；无自有背景的宿主靠 CSS 语义色绘制，
   * （如 chat-bubble 用 --theme-node-npc-bubble），此时返回 null 让调用方维持 auto，
   * 继续沿用各语义节点的 --ink-on-*，避免用页面底色误判。
   */
  const hostInk = (hostId: string, state: PresentationHostState): BackgroundInk | null => {
    const host = presentationView.host(hostId);
    const stateLayers = host.states?.get(state)?.layers ?? [];
    const hostLayers = stateLayers.length
      ? (() => {
          const overlayIds = new Set(stateLayers.map(layer => layer.id).filter((id): id is string => Boolean(id)));
          const base = host.layers.length
            ? host.layers
            : stateLayers.some(layer => layer.kind === 'empty')
              ? []
                : [themeBaseLayerForState(state)];
          return [...base.filter(layer => !layer.id || !overlayIds.has(layer.id)), ...stateLayers];
        })()
      : host.layers;
    if (hostLayers.length === 0) return null;
    return backgroundInkService.ink(hostLayers, {
      lookup: background?.themeVars,
      // 宿主半透明图层叠在主题面板基底上，而不是页面背景图上。
      base: themeBaseColorForState(state, background?.themeVars),
    });
  };
  const resolveTextColorMode = (hostId: string, state: PresentationHostState, vars=background?.themeVars): Pick<PresentationHostStateResult, 'textColorMode' | 'source' | 'protection'> => {
    // auto 的语义：宿主自带背景图层时按「多图层合成色」判定深浅，否则维持语义色。
    const concrete = (mode: PresentationTextColorMode, source: PresentationHostStateResult['source']): Pick<PresentationHostStateResult, 'textColorMode' | 'source' | 'protection'> => {
      if (mode !== 'auto') return { textColorMode: mode, source };
      const ink = hostInk(hostId, state);
      return ink ? { textColorMode: ink.textColorMode, source } : { textColorMode: 'auto', source };
    };
    let candidate = hostId;
    let first = true;
    while (candidate) {
      const resolvedHostId = resolveHostId(candidate);
      if (!resolvedHostId) break;
      const host = presentationView.host(resolvedHostId);
      // A concrete state always wins over the host default, including an
      // explicit `auto`. Only after the exact state is absent do we inherit
      // the host's default-state configuration.
      const stateMode = state === 'default' ? undefined : host.states?.get(state)?.textColorMode;
      if (stateMode !== undefined) return concrete(stateMode, first ? 'state' : 'parent');
      const defaultMode = host.states?.get('default')?.textColorMode ?? host.textColorMode;
      if (defaultMode !== undefined) return concrete(defaultMode, first ? 'default' : 'parent');
      const separator = resolvedHostId.lastIndexOf('.');
      candidate = separator >= 0 ? resolvedHostId.slice(0, separator) : '';
      first = false;
    }
    return concrete('auto', 'auto');
  };
  const context: UIContext = {
    ...commonUIContext(game,background,presentation,selectorThemePolicy,mapFlow,viewOverride),
    backgroundForHost: (hostId, inheritGlobal = false, state: PresentationHostState = 'default') => {
      const globalLayers = (background ?? { layers: [] }).layers;
      const resolvedHostId = resolveHostId(hostId);
      const host = resolvedHostId ? presentationView.host(resolvedHostId) : presentationView.host(hostId);
      const localHost = presentationView.host(hostId);
      const parentState = resolvedHostId && resolvedHostId !== hostId
        ? host.states?.get(state)
        : undefined;
      const localState = localHost.states?.get(state);
      const localStateView = localState && (localState.layers.length > 0 || localState.decoration !== undefined)
        ? localState
        : undefined;
      const parentStateView = parentState && (parentState.layers.length > 0 || parentState.decoration !== undefined)
        ? parentState
        : undefined;
      const decoration = mergeDecoration(host.decoration, localStateView?.decoration ?? parentStateView?.decoration);
      const geometry = presentationView.shapeParametersForHost(hostId);
      const layers = resolveThemeBackgroundCascade({
        hostLayers: localHost.layers,
        stateLayers: localStateView?.layers,
        globalLayers,
        state,
        inheritGlobal,
      });
      return { layers, ...geometry, decoration, ...(background?.next ? {next:true} : {}) };
    },
    presentationHostState: (hostId, state: PresentationHostState = 'default', vars) => ({
      background: context.backgroundForHost(hostId, false, state),
      ink: hostInk(hostId, state),
      ...resolveTextColorMode(hostId, state, vars),
    }),
    textColorModeForHost: (hostId, state: PresentationHostState = 'default') => resolveTextColorMode(hostId, state).textColorMode,
    hoverTextColorModeForHost: hostId => resolveTextColorMode(hostId, 'active').textColorMode,
  };
  return context;
}


/** Next never consumes a BackgroundView or PresentationView from Legacy. The
 * empty compatibility values preserve neutral template shape while all paint,
 * geometry and foreground calls route to the new surface graph. */
export function createNextUIContext(game:GameReadModel,input:ThemeConsumerInput,
  selectorThemePolicy?:UIContext['selectorThemePolicy'],mapFlow?:MapFlowReader,
  viewOverride?:Partial<GameView>,recipe?:Recipe,cache?:ConsumerThemeCache):UIContext {
  const ctx:UIContext={
    ...commonUIContext(game,{next:true,layers:[]},undefined,selectorThemePolicy,mapFlow,viewOverride),
    backgroundForHost:()=>({next:true,layers:[]}),
    presentationHostState:()=>({background:{next:true,layers:[]},ink:null,textColorMode:'auto',source:'auto'}),
    textColorModeForHost:()=> 'auto',hoverTextColorModeForHost:()=> 'auto'
  };
  ctx.next=makeConsumerTheme(ctx,input,recipe,cache);
  const geometry=(hostId:string)=>ctx.next!.geometryOf(hostId);
  ctx.backgroundForHost=hostId=>({next:true,layers:[],...geometry(hostId)});
  ctx.presentationHostState=(hostId)=>({background:ctx.backgroundForHost(hostId),ink:null,textColorMode:'auto',source:'auto'});
  ctx.textColorModeForHost=()=> 'auto';
  ctx.hoverTextColorModeForHost=()=> 'auto';
  return ctx;
}
