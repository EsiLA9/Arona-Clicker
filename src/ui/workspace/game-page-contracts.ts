import type { UIContext } from '../runtime/context-contracts';
import type { PanelState } from './panel-state';
import type { WorkspaceRoute, WorkspaceServicePage } from './workspace-router';
import type { NextPageVisualModel } from '../presentation/next-visual-contracts';
import type { NextPlayScene } from './next-play-scene-contract';

/** The player choice is independent of mounted page capability and theme lifetime. */
export type GamePagePreference = 'legacy' | 'next';
export type OwnPageResource = (dispose:()=>void)=>void;
type PageMount = (root:HTMLElement,own:OwnPageResource)=>()=>void;

/** A mounting table, not a command/query service locator. The assembly side closes
 * over each consumer's own capabilities and the exact mounted scope. */
export interface NextPageBindings {
  area:PageMount;
  areaMap:PageMount;
  gacha:PageMount;
  shop:PageMount;
  inventory:PageMount;
  settings:PageMount;
  records:PageMount;
  datapack:PageMount;
  saves:PageMount;
  story:PageMount;
}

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
  /** A mixed legacy route can opt in for the states its real implementation covers. */
  supports?(state:PanelState,route:WorkspaceRoute):boolean;
  /** Only retained pages opt into refresh; the rest use the normal mount flow. */
  refresh?(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void|NextPageVisualModel;
  /** Pages with real managed image slots share the same mounted paint lifetime. */
  visualModel?(ctx:UIContext,state:PanelState):NextPageVisualModel;
  /** Bind local UI intents once, independent of managed image support. */
  bind?(root:HTMLElement,bindings:NextPageBindings,own:OwnPageResource):()=>void;
  /** Shared Play implementations can retain their mounted owner across route changes. */
  playPage?:boolean;
}
export type GamePageRegistry = Readonly<Partial<Record<GamePageKey, NextGamePage>>>;
export type GamePageResolution =
  | { renderer: 'legacy'; preference: GamePagePreference; route: WorkspaceRoute }
  | { renderer: 'next'; preference: 'next'; route: WorkspaceRoute; implementation: NextGamePage };
