import type {GameEvent} from '../../engine/types/events';
import {ConsumerThemeCache} from '../presentation/next-consumer-bindings';
import type {Recipe,Slot} from '../../engine/theme-next';
import {NextPlayMotion} from './next-play-motion';
import type { NextPlayScene } from './next-play-scene-contract';
import {NextAreaVisualRuntime} from './next-area-visual';
import type {NextVisualColorOwner} from './game-page-theme';
import { isNextPlayPage } from './game-page-policy';
import type { GamePageResolution, GamePageRenderer, OwnPageResource } from './game-page-contracts';
import type { PanelState } from './panel-state';
import { captureNavigationProjection, type NavigationProjection } from './workspace-navigation';
import type { UIContext } from '../runtime/context-contracts';
import {takeNextScrollTop,restoreNextScrollTop} from './next-scroll';
import { captureNextPlayScrolls, restoreNextPlayScrolls, nextPlayScrollKey } from './next-play-scene';
import { bindNextGameHud } from '../components/shared/next-game-hud';
import {sameWorkspaceRoute} from './workspace-router';
import type { SelectorMountIdentity } from '../navigation/selector-contracts';
import {bindOverlayScrollbars} from '../interaction/overlay-scrollbar';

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
export class NextGamePagePreparationError extends Error {
  constructor(cause:unknown){super('新页面无法打开：'+String(cause));}
}

interface WorkspaceMountPorts {
  currentOwner():string;
  useChatOwner(owner:string):void;
  sceneFor(page:GamePageResolution,owner:string):NextPlayScene;
  paintPortal(scope:NextGamePageScope,context:UIContext):void;
  modalOpen():boolean;
  alive():boolean;
  currentPage():boolean;
  bindPage(scope:NextGamePageScope,root:HTMLElement,page:Extract<GamePageResolution,{renderer:'next'}>,own:OwnPageResource):void;
}
interface WorkspacePreparePorts {
  handoffEditorTheme():void;
  closeModal():void;
  clearEditorPaint(document:Document):void;
}
type MountedRecord=
  |{kind:'workspace';page:GamePageResolution;scope?:NextGamePageScope}
  |{kind:'selector';identity:SelectorMountIdentity;root:HTMLElement};
export class NextPageHost{
  private mounted?:MountedRecord;
  private mountedNavigation?:NavigationProjection;
  private recovering=false;
  private playResume?:{scene:NextPlayScene;scrolls:Map<string,number>};
  get resume(){return this.playResume;}
  discardResume():void{this.playResume=undefined;}
  rememberNavigation(state:PanelState):void{
    this.mountedNavigation=captureNavigationProjection(state);
  }
  restoreNavigation(state:PanelState):boolean{
    if(!this.mountedNavigation)return false;
    Object.assign(state,this.mountedNavigation);return true;
  }
  failPreparation(error:unknown,state:PanelState,abort:()=>boolean|void,syncMountedSurface:()=>void):never{
    if(abort()===true||this.restoreNavigation(state))syncMountedSurface();
    throw new NextGamePagePreparationError(error);
  }
  /** Bind failure may follow DOM replacement: restore prior accepted navigation,
   * remount it through the same renderer. Never mount a different UI. */
  recoverFailedMount(error:unknown,page:GamePageResolution,state:PanelState,abort:()=>boolean|void,recover:()=>void):never{
    if(page.renderer!=='next'||this.recovering)throw error;
    if(abort()!==true)this.restoreNavigation(state);
    this.recovering=true;
    try{recover();}catch(recovery){throw new NextGamePagePreparationError(String(error)+'；原页面恢复失败：'+String(recovery));}
    finally{this.recovering=false;}
    throw new NextGamePagePreparationError(error);
  }
  get page(){return this.mounted?.kind==='workspace'?this.mounted.page:undefined;}
  get scope(){return this.mounted?.kind==='workspace'?this.mounted.scope:undefined;}
  get selector(){return this.mounted?.kind==='selector'?this.mounted.identity:undefined;}
  refreshesFact(type:GameEvent['type'],parent:HTMLElement):boolean{
    const page=this.page,root=this.scope?.root;
    return page?.renderer==='next'&&!!root&&parent.contains(root)&&Boolean(page.implementation.refreshFacts?.includes(type));
  }
  tickRefresh(parent:HTMLElement){
    const page=this.page,root=this.scope?.root;
    if(page?.renderer!=='next'||!root||!parent.contains(root))return undefined;
    const refresh=page.implementation.tickRefresh;
    return typeof refresh==='function'?refresh(page.route):refresh;
  }
  get renderer():GamePageRenderer{return this.selector?'next':this.page?.renderer??'unmounted';}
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
  /** Handoff only after markup/paint and any staged workbench verification succeeded. */
  prepareWorkspaceMount(root:HTMLElement,renderer:GamePageRenderer,next:NextGamePageScope|undefined,ports:WorkspacePreparePorts):void{
    const leavingSelector=!!this.selector;
    ports.handoffEditorTheme();
    const entering=renderer==='next'&&this.renderer!=='next';
    this.prepare(next);
    if(entering||leavingSelector)ports.closeModal();
    if(entering)ports.clearEditorPaint(root.ownerDocument);
  }
  /** This is the only mounted page lifetime: no second root or disposer owner. */
  commitWorkspaceMount(page:GamePageResolution,scope:NextGamePageScope|undefined,root:HTMLElement|undefined,ports:WorkspaceMountPorts):void{
    this.mount(page,scope,root,own=>{
      const owner=scope?.ownerKey??ports.currentOwner();
      ports.useChatOwner(owner);
      if(this.playResume&&this.playResume.scene.owner!==owner)this.discardResume();
      if(!scope||!root)return;
      own(bindNextGameHud(root));
      if(isNextPlayPage(page)){
        scope.scene=ports.sceneFor(page,scope.ownerKey);
        const resume=this.playResume;
        this.discardResume();
        if(resume&&resume.scene.owner===scope.scene.owner){
          for(const [key,value] of resume.scrolls)scope.scrolls.set(key,value);
        }
        restoreNextPlayScrolls(root,scope.scene,scope.scrolls);
      }
      const training=page.renderer==='next'&&page.route.kind==='character'&&root.hasAttribute('data-next-training-page');
      if(training){
        const capture=(event:MouseEvent)=>{
          scope.origin=undefined;
          const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-equip-equipment],button[data-unequip-equipment]'):null;
          if(!button||button.disabled||event.detail===0)return;
          scope.origin={kind:'appearance',x:event.clientX,y:event.clientY,expiresAt:Date.now()+1500};
        };
        root.addEventListener('click',capture,true);
        own(()=>root.removeEventListener('click',capture,true));
      }
      if(isNextPlayPage(page)||training){
        scope.motion=new NextPlayMotion(root);
        scope.visual=new NextAreaVisualRuntime(root,{
          paintPortal:ctx=>ports.paintPortal(scope,ctx),
          flushPendingPresentation:()=>{
            if(scope.nativeAppearancePending&&!scope.motion?.updating)scope.motion?.cancel();
          },
          deferCommit:(change,apply)=>{
            const motion=scope.motion,origin=change.origin;
            if(!motion||motion.updating||scope.sceneMotion||scope.nativeScenePending||!change.parts.some(part=>part==='page-color'||training&&part.startsWith('color:variant:')))return false;
            if(!origin||scope.origin!==origin||ports.modalOpen()){
              motion.cancel();return false;
            }
            scope.origin=undefined;
            scope.nativeAppearancePending=true;
            const alive=()=>ports.alive()&&this.isCurrent(scope,root);
            const valid=()=>alive()&&ports.currentPage();
            const accepted=motion.runWave(origin,()=>{
              if(!alive())return;
              scope.nativeAppearancePending=false;
              if(valid())apply();
            },alive);
            if(!accepted)scope.nativeAppearancePending=false;
            return accepted;
          },
        });
      }else if(page.renderer==='next'&&page.implementation.visualModel){
        scope.visual=new NextAreaVisualRuntime(root,{paintPortal:ctx=>ports.paintPortal(scope,ctx)});
      }
      if(page.renderer==='next'){
        ports.bindPage(scope,root,page,own);
        // Map has its own page lifetime, but the Area rail follows the physical location.
        if(page.route.kind==='area-map'&&this.playResume){
          const {scene,scrolls}=this.playResume;
          const rail=root.querySelector<HTMLElement>('[data-next-area-left-scroll]');
          if(rail&&root.querySelector<HTMLElement>('[data-next-map-current]')?.dataset.nextMapCurrent===scene.areaId){
            const key=nextPlayScrollKey(scene,'next-area-left');
            restoreNextScrollTop(rail,scrolls.get(key)??0);
            own(()=>scrolls.set(key,takeNextScrollTop(rail)));
          }
        }
        const scrollbars=bindOverlayScrollbars(root,true);
        own(()=>scrollbars.dispose());
      }
    });
  }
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
    try{
      bind();
      const scrollbars=bindOverlayScrollbars(root,true);
      this.disposers.push(()=>scrollbars.dispose());
    }catch(error){this.detach('failed');throw error;}
  }
  private detach(mode:ReleaseMode):void{
    const old=this.mounted,s=this.scope;this.mounted=undefined;
    if(!old)return;
    const safely=(fn:()=>void)=>{try{fn();}catch(error){console.warn('Next 页面释放资源失败',error);}};
    if(s)safely(()=>{
      if(s.root&&s.scene&&mode!=='failed'){
        captureNextPlayScrolls(s.root,s.scene,s.scrolls);
        if(mode==='leave')this.playResume={scene:s.scene,scrolls:new Map(s.scrolls)};
      }
      this.hooks.beforeDetach(s,mode);
    });
    for(const dispose of this.disposers.splice(0).reverse())safely(dispose);
    if(!s){
      if(old.kind==='selector')safely(()=>this.hooks.retirePreview());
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
