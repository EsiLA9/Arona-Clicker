import {ConsumerThemeCache} from '../presentation/next-consumer-bindings';
import type {Recipe,Slot} from '../../engine/theme-next';
import type {NextPlayMotion} from './next-play-motion';
import type { NextPlayScene } from './next-play-scene-contract';
import type {NextAreaVisualRuntime} from './next-area-visual';
import type {NextVisualColorOwner} from './game-page-theme';
import { isNextPlayPage } from './game-page-policy';
import type { GamePageResolution } from './game-page-contracts';
import {sameWorkspaceRoute} from './workspace-router';
import type { SelectorMountIdentity } from '../navigation/selector-contracts';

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
type MountedRecord=
  |{kind:'workspace';page:GamePageResolution;scope?:NextGamePageScope}
  |{kind:'selector';identity:SelectorMountIdentity;root:HTMLElement};
export class NextPageHost{
  private mounted?:MountedRecord;
  get page(){return this.mounted?.kind==='workspace'?this.mounted.page:undefined;}
  get scope(){return this.mounted?.kind==='workspace'?this.mounted.scope:undefined;}
  get selector(){return this.mounted?.kind==='selector'?this.mounted.identity:undefined;}
  get renderer(){return this.selector?.renderer??this.page?.renderer??'legacy';}
  updatePage(page:GamePageResolution):void{if(this.mounted?.kind==='workspace')this.mounted.page=page;}
  private disposers:Array<()=>void>=[];
  constructor(private readonly hooks:ReleaseHooks){}
  matches(page:GamePageResolution,owner:string,parent:HTMLElement):boolean{
    const old=this.page,s=this.scope,root=s?.root;
    return page.renderer==='next'&&old?.renderer==='next'&&old.implementation===page.implementation&&s?.ownerKey===owner&&!!root&&parent.contains(root)
      &&(isNextPlayPage(page)&&isNextPlayPage(old)||sameWorkspaceRoute(old.route,page.route));
  }
  forPage(page:GamePageResolution,owner:string,parent:HTMLElement):NextGamePageScope|undefined{
    if(page.renderer!=='next')return;
    return this.matches(page,owner,parent)?this.scope:{ownerKey:owner,cache:new ConsumerThemeCache(),scrolls:new Map()};
  }
  isCurrent(scope:NextGamePageScope,root:HTMLElement|undefined):boolean{
    return this.scope===scope&&scope.root===root&&!!root?.isConnected;
  }
  prepare(next?:NextGamePageScope):void{this.detach(next&&next===this.scope?'remount':'leave');}
  retire():void{this.detach('leave');}
  mount(page:GamePageResolution,scope:NextGamePageScope|undefined,root:HTMLElement|undefined,bind:(own:(dispose:()=>void)=>void)=>void):void{
    this.mounted={kind:'workspace',page,scope};
    if(scope)scope.root=root;
    try{bind(dispose=>this.disposers.push(dispose));}
    catch(error){this.detach('failed');throw error;}
  }
  mountSelector(identity:SelectorMountIdentity,root:HTMLElement,release:()=>void,bind:()=>void):void{
    this.mounted={kind:'selector',identity,root};
    this.disposers.push(release);
    try{bind();}catch(error){this.detach('failed');throw error;}
  }
  private detach(mode:ReleaseMode):void{
    const old=this.mounted,s=this.scope;this.mounted=undefined;
    if(!old)return;
    const safely=(fn:()=>void)=>{try{fn();}catch(error){console.warn('Next 页面释放资源失败',error);}};
    if(s)safely(()=>this.hooks.beforeDetach(s,mode));
    for(const dispose of this.disposers.splice(0).reverse())safely(dispose);
    if(!s){
      if(old.kind==='selector'&&old.identity.renderer==='next')safely(()=>this.hooks.retirePreview());
      return;
    }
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
