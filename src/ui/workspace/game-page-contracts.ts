import type {GameEvent} from '../../engine/types/events';
import type { UIContext } from '../runtime/context-contracts';
import type { PanelState } from './panel-state';
import type { WorkspaceRoute, WorkspaceServicePage } from './workspace-router';
import type { NextPageVisualModel } from '../presentation/next-visual-contracts';
import type { NextPlayScene } from './next-play-scene-contract';

/** Mounted surface identity. Editor and pre-game selector preparation are not alternative game renderers. */
export type GamePageRenderer = 'next' | 'editor' | 'lobby' | 'unmounted';
export type OwnPageResource = (dispose:()=>void)=>void;
export type PageMount = (root:HTMLElement,own:OwnPageResource)=>()=>void;
/** Only the requested local owner is supplied to a page mount. */
export type NextPageOwnerKey = 'area'|'area-map'|'gacha'|'shop'|'service:inventory'|'service:settings'|'service:records'|'service:datapack'|'service:saves'|'story';

export type GamePageKey = Exclude<WorkspaceRoute['kind'], 'service'> | `service:${WorkspaceServicePage}`;
export type NextPagePart = 'left' | 'center' | 'right';
export interface NextPageRefresh {
  state:PanelState;
  route:WorkspaceRoute;
  parts?:readonly NextPagePart[];
  /** A live local control changed only browsing state, not game facts. */
  reason?:'local-selection'|'local-detail';
  factsOnly?:boolean;
  /** Known character fact or presentation notification, not a scene change. */
  targetVariantId?:string;
  previousScene?:NextPlayScene;
  scene?:NextPlayScene;
  includeChat?:boolean;
  beforeRemove(node:HTMLElement):void;
  bindRegion(node:HTMLElement):void;
}
export interface NextGamePage {
  render(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string;
  /** Reject a stale route/session rather than displaying unrelated content. */
  supports?(state:PanelState,route:WorkspaceRoute):boolean;
  /** Only retained pages opt into refresh; the rest use the normal mount flow. */
  refresh?(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void|NextPageVisualModel;
  /** Pages with real managed image slots share the same mounted paint lifetime. */
  visualModel?(ctx:UIContext,state:PanelState):NextPageVisualModel;
  /** This declaration names exactly one mounted owner, or no owner for read-only content. */
  owner?:NextPageOwnerKey;
  /** Optional special mounting behavior receives only its own local binder. */
  bind?(root:HTMLElement,mount:PageMount,own:OwnPageResource):()=>void;
  /** Static invalidation needs of this implementation; absent means no page refresh. */
  readonly refreshFacts?:readonly GameEvent['type'][];
  readonly tickRefresh?:'all'|((route:WorkspaceRoute)=>readonly NextPagePart[]|undefined);
  /** Shared Play implementations can retain their mounted owner across route changes. */
  playPage?:boolean;
}
export type GamePageRegistry = Readonly<Partial<Record<GamePageKey, NextGamePage>>>;
export type GamePageResolution =
  | { renderer: 'editor' | 'lobby'; route: WorkspaceRoute }
  | { renderer: 'next'; route: WorkspaceRoute; implementation: NextGamePage };
