import {ConsumerThemeCache} from '../presentation/next-consumer-bindings';
import type {Recipe,Slot} from '../../engine/theme-next';
import type {NextPlayMotion} from './next-play-motion';
import type {NextPlayScene} from './next-play-scene';
import type {NextAreaVisualRuntime} from './next-area-visual';
import type {NextVisualColorOwner} from './game-page-theme';
import {isNextPlayPage,type GamePageResolution} from './game-page-renderers';
import {sameWorkspaceRoute} from './workspace-router';

/** A trusted pointer intent only survives until its actual target commits.
 * It may cross the controller's batched refresh; it never drives a command. */
type NextMotionIntent={x:number;y:number;expiresAt:number;kind:'travel'|'scene'|'appearance';
  areaId?:string;mode?:'chat'|'area'|'contacts';focusId?:string;selectedVariantId?:string};
export interface NextGamePageScope {
  readonly cache:ConsumerThemeCache;
  readonly ownerKey:string;
  readonly scrolls:Map<string,number>;
  scene?:NextPlayScene;
  visual?:NextAreaVisualRuntime;
  motion?:NextPlayMotion;
  sceneMotion?:boolean;
  nativeScenePending?:boolean;
  nativeChatDirty?:boolean;
  nativeAppearancePending?:boolean;
  visualInitialized?:boolean;
  origin?:NextMotionIntent;
  portalOwner?:NextVisualColorOwner;
  portalOpener?:HTMLElement;
  recipe?:Recipe;
  palette?:readonly Slot[];
  root?:HTMLElement;
  portal?:HTMLElement;
}

type ReleaseMode='remount'|'leave'|'failed';
interface ReleaseHooks{
  beforeDetach(scope:NextGamePageScope,mode:ReleaseMode):void;
  closePortal(scope:NextGamePageScope):void;
  retirePreview():void;
}

/**
 * Detached preparation never mutates this host. A retained projection keeps the same DOM;
 * remount reuses the owner/preview and positions only. Every binding belongs to one root.
 * Leaving the implementation/owner clears the whole scope; a failed candidate never saves positions.
 */
export class NextPageHost{
  page?:GamePageResolution;
  scope?:NextGamePageScope;
  private disposers:Array<()=>void>=[];
  constructor(private readonly hooks:ReleaseHooks){}
  matches(page:GamePageResolution,owner:string,parent:HTMLElement,area:string|null|undefined):boolean{
    const old=this.page,s=this.scope,root=s?.root;
    return page.renderer==='next'&&old?.renderer==='next'&&old.implementation===page.implementation&&s?.ownerKey===owner&&!!root&&parent.contains(root)
      &&(isNextPlayPage(page)&&isNextPlayPage(old)||sameWorkspaceRoute(old.route,page.route)&&(!root.hasAttribute('data-next-area-page')||root.dataset.nextAreaId===area));
  }
  forPage(page:GamePageResolution,owner:string,parent:HTMLElement,area:string|null|undefined):NextGamePageScope|undefined{
    if(page.renderer!=='next')return;
    return this.matches(page,owner,parent,area)?this.scope:{ownerKey:owner,cache:new ConsumerThemeCache(),scrolls:new Map()};
  }
  isCurrent(scope:NextGamePageScope,root:HTMLElement|undefined):boolean{
    return this.scope===scope&&scope.root===root&&!!root?.isConnected;
  }
  prepare(next?:NextGamePageScope):void{this.detach(next&&next===this.scope?'remount':'leave');}
  retire():void{this.detach('leave');}
  mount(page:GamePageResolution,scope:NextGamePageScope|undefined,root:HTMLElement|undefined,bind:(own:(dispose:()=>void)=>void)=>void):void{
    this.page=page;this.scope=scope;
    if(scope)scope.root=root;
    try{bind(dispose=>this.disposers.push(dispose));}
    catch(error){this.detach('failed');throw error;}
  }
  private detach(mode:ReleaseMode):void{
    const s=this.scope;this.scope=undefined;this.page=undefined;
    if(!s)return;
    const safely=(fn:()=>void)=>{try{fn();}catch(error){console.warn('Next 页面释放资源失败',error);}};
    safely(()=>this.hooks.beforeDetach(s,mode));
    for(const dispose of this.disposers.splice(0).reverse())safely(dispose);
    safely(()=>this.hooks.closePortal(s));
    safely(()=>s.motion?.dispose());s.motion=undefined;
    safely(()=>s.visual?.dispose());s.visual=undefined;
    s.scene=undefined;s.sceneMotion=false;s.nativeScenePending=false;s.nativeAppearancePending=false;
    s.nativeChatDirty=false;s.visualInitialized=false;s.root=undefined;s.origin=undefined;
    if(mode!=='remount'){
      safely(()=>this.hooks.retirePreview());
      s.scrolls.clear();s.cache.clear();s.recipe=undefined;s.palette=undefined;
    }
  }
}
