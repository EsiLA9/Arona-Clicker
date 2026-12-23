import {syncEditorThemeControls} from './editor-theme-controls';
import type {UIController} from './controller';
import {createNextUIContext, type UIContext} from '../runtime/context';
import type {ThemeDisplayContext, ThemeInput} from '../../arona-clicker/services/presentation/next-theme-input';
import type {Recipe,Slot} from '../../engine/theme-next';
import {serialize} from '../../engine/theme-next/color';
import {checked} from '../../engine/theme-next/types';
import {compileSelectorNodePlan} from '../presentation/next-selector-plan';
import {ConsumerThemeCache,collectNextConsumerPlans,type ConsumerBinding,type ThemePlacement} from '../presentation/next-consumer-bindings';
import {NextPipeline} from './next-pipeline';
import {evaluateControlPatch,nativeStateOnly} from '../presentation/next-control-refresh';
import {withRecipePalette, type LabSurfaceDiagnostic} from './theme-lab-draft';
import {isReplayPresentationActive} from '../workspace/foreground-interaction';

type Selector={kind:'init'|'global-enh';id?:string;resumed?:boolean;variant?:string};
type ContextArgs=[selector?:UIContext['selectorThemePolicy'],map?:UIContext['mapFlow'],override?:Parameters<typeof createNextUIContext>[4]];
const selectorNow=(c:UIController):Selector=>({kind:c.selectorPage.currentKind,id:c.selectorPage.selectedNode?.entityId??c.selectorPage.selectedInitId??undefined,
  resumed:!c.selectorPage.previewedInitId && Boolean(c.game.state.activeInit)});
let sessionNumber=0;
export class NextThemeSession {
  readonly writer=new NextPipeline();
  private readonly cache=new ConsumerThemeCache();
  readonly viewId='ui:'+ ++sessionNumber;
  private recipe?:Recipe;
  private palette?:readonly Slot[];
  private observer?:MutationObserver;
  private active=false;
  private diagnostics:readonly LabSurfaceDiagnostic[]=[];
  receipt(host:HTMLElement){
    const receipt=this.writer.receipt(host);
    const binding=this.bindings.get(host);
    return receipt?{...receipt,control:binding?.node,sourceChains:binding?{colors:binding.colorSources,policies:binding.policySources}:undefined,ownership:binding?.surface.ownership,samples:binding?.surface.samples,currentState:binding?.state(),committedState:binding?.surface.state,stateDriver:binding?(nativeStateOnly(binding)?'native-css':'theme'):undefined,diagnostics:this.diagnostics}:undefined;
  }
  private dead=false;
  private scheduled=false;
  private generation=0;
  private bindings=new Map<Element,ConsumerBinding>();
  private readonly hover=new Map<ConsumerBinding,boolean>();
  private sources=new Map<string,Set<ConsumerBinding>>();
  private hoverFrame?:number;
  readonly work={scheduled:0,full:0,visited:0,solved:0,reused:0,committed:0};
  lastWork?:{reason:string;visited:number;solved:number;reused:number;submitted:number};
  private canvas?:HTMLElement;
  private ownsCanvas=false;
  private events?:AbortController;
  private revision=0;
  constructor(private readonly ctrl:UIController){}
  raw(selector?:Selector, forceGame=false):ThemeInput {
    const c=this.ctrl,p=c.panelState,g=c.game,e=!forceGame && !selector?c.activeEditorTheme():undefined;
    const replay=!selector && isReplayPresentationActive(p)?p.storyReplay:undefined;
    const w=p.workspace, mode=selector?'selector':e?'editor':replay?'replay':'game';
    const areaId=replay?.context?.type==='area'?replay.context.areaId:g.state.currentAreaId??undefined;
    const characterId=replay?.context?.type==='chara'?replay.context.characterId:w?.type==='contacts'?w.conversationVariantId??undefined:undefined;
    const resume=selector?.id && selector.kind==='init' ? (g.state.activeInit===selector.id?g.state.currentAreaId:g.state.initSnapshots?.[selector.id]?.currentAreaId) : undefined;
    const display:ThemeDisplayContext={viewId:this.viewId,mode,initId:g.state.activeInit??undefined,areaId:selector?undefined:areaId,characterId,
      owner:replay?.replayId??p.conversationVariantId??null,selectorKind:selector?.kind,focusId:selector?.id,variant:selector?.variant,
      includeResumedArea:selector?.resumed,resumedAreaId:resume??undefined,contentRevision:String(c.host.packs.getRunningPackRevision?.()??0),
      sessionRevision:e?e.revision:0};
    return g.colorSystem.selectThemeInput(display,{customThemeAvailable:g.state.activeTheme?.kind!=='custom'||g.userThemeService.capability().active,
      override:e?{sourceKind:'editor',sourceId:'editor:'+e.selection,theme:e.rawTheme(),group:e.rawPreviewGroup(),...e.rawOptions()}:undefined});
  }
  context(selector?:Selector,...options:ContextArgs) {
    const raw=this.raw(selector);
    return createNextUIContext(this.ctrl.game,withRecipePalette(raw,this.palette),...options,this.recipe,this.cache);
  }
  selectorContext(...options:ContextArgs){return this.context(selectorNow(this.ctrl),...options);}
  readScene(forceGame=false){
    const c=this.ctrl; return this.raw(c.root.querySelector('.selector-shell') && !c.activeEditorTheme() ? selectorNow(c):undefined,forceGame);
  }
  private prepare(){
    const c=this.ctrl,doc=c.root.ownerDocument, raw=this.readScene(), input=withRecipePalette(raw,this.palette);
    const ctx=createNextUIContext(c.game,input,undefined,undefined,undefined,this.recipe,this.cache), next=ctx.next!;
    ctx.previewThemeInput=c.storyEditor.state.preview?.projection?.themeInput;
    const diag:LabSurfaceDiagnostic[]=[];
    this.canvas=Array.from(doc.body.children).find(el=>el.id==='ui-background-layer') as HTMLElement|undefined;
    if(!this.canvas){this.canvas=doc.createElement('div');this.canvas.id='ui-background-layer';this.canvas.className='console-background';this.canvas.setAttribute('aria-hidden','true');this.ownsCanvas=true;}
    const placements:ThemePlacement[]=[
      {host:doc.documentElement,hostId:'global',instanceId:'root',kind:'root',paint:false,independent:true},
      {host:this.canvas,hostId:'global',instanceId:'canvas',kind:'root',paint:true,logicalParent:doc.documentElement}
    ];
    // Concise trusted adapters for legacy markup; ordinary controls all enter the
    // same registration and resolution path. A column slot is not another surface.
    for(const el of c.root.querySelectorAll<HTMLElement>('[data-theme-float],.selector-shell,.selector-topbar,.selector-workspace,[data-selector-workbench],[data-init-select],[data-global-enh-select],[data-next-control-renderer="selector-node"],[data-story-replay-id]')){
      const focus=el.dataset.initSelect??el.dataset.globalEnhSelect??(el.dataset.nextControlRenderer==='selector-node'?el.dataset.nodeId?.replace(/^(?:init|global-enh):/,''):undefined);
      if(focus){
        const focused=this.context({kind:el.hasAttribute('data-init-select')||el.dataset.selectorNodeKind==='init'?'init':'global-enh',id:focus,resumed:true});
        placements.push({host:el,hostId:'selector.node',instanceId:el.dataset.nextInstance??((el.dataset.selectorNodeKind??'node')+':'+focus),
          renderer:'selector-node',kind:'selector-node',paint:false,independent:true,theme:focused.next});
      }else{
        if(el.hasAttribute('data-theme-host-id')||el.hasAttribute('data-next-host-id'))continue;
        const hostId=el.hasAttribute('data-theme-float')?'overlay':el.dataset.storyReplayId?'replay':'selector';
        placements.push({host:el,hostId,instanceId:el.id||el.dataset.storyReplayId||el.className||hostId,paint:false,group:el.matches('[data-theme-float],.selector-shell,[data-story-replay-id]')});
      }
    }
    for(const modal of doc.querySelectorAll<HTMLElement>('.app-modal,.theme-lab')){
      const panel=modal.querySelector<HTMLElement>('.modal-panel');
      if(modal!==c.themeTool.panel&&!(panel&&c.modal.owns(panel)))continue;
      const lab=modal===c.themeTool.panel;
      placements.push({host:modal,hostId:'overlay',instanceId:lab?'lab':'modal',kind:'portal',paint:false,
        group:true,independent:lab,opener:lab?undefined:c.modal.presentationOpener(modal),backing:this.canvas,scrim:!lab});
      if(!lab&&panel&&!panel.matches('[data-theme-host-id],[data-next-host-id]'))
        placements.push({host:panel,hostId:'modal.panel',instanceId:'modal-panel',paint:true,logicalParent:modal,backing:modal});
    }
    const live=collectNextConsumerPlans(c.root,ctx,undefined,{placements,root:doc.documentElement,canvas:this.canvas,selectorPlan:compileSelectorNodePlan});
    const bindings=new Map<Element,ConsumerBinding>(live.map(item=>[item.host,item]));
    // The full per-control trace is available by receipt; the lab list stays concise.
    for(const item of live)if(item.node.kind==='root'||item.node.kind==='portal'||!item.node.themeParent||item.node.groupRoot===item.node.key)diag.push({id:item.node.key.hostId+':'+item.node.key.instanceId,label:item.node.key.hostId,ink:item.surface.ink});
    const rev=JSON.stringify([input.display,input.local?.revision,input.init?.revision,this.revision]);
    return {bindings,candidate:this.writer.prepare(rev,live),raw,diagnostics:diag,primary:checked(serialize(next.root.roles.primary.value))};
  }
  private checkpoint(){
    const {ctrl,canvas,ownsCanvas,diagnostics,active}=this;
    const source=ctrl.themeSource, restoreTool=ctrl.themeTool.checkpoint();
    const root=ctrl.root.ownerDocument.documentElement;
    const flag=root.getAttribute('data-theme-next');
    return ()=>{
      if(!active)this.unlisten();
      if(this.canvas!==canvas&&this.ownsCanvas)this.canvas?.remove();
      this.canvas=canvas;this.ownsCanvas=ownsCanvas;this.diagnostics=diagnostics;
      ctrl.themeSource=source;
      if(flag===null)root.removeAttribute('data-theme-next');
      else root.setAttribute('data-theme-next',flag);
      this.active=active;
      if(active)this.listen();
      restoreTool();
    };
  }
  refresh(){
    if(this.dead)throw Error('主题会话已关闭');
    const restore=this.checkpoint(),cachePoint=this.cache.surfaces.checkpoint(),before={...this.cache.surfaces.counts};
    try{
      this.cache.surfaces.beginFrame();
      const prepared=(()=>{try{return this.prepare();}finally{this.cache.surfaces.endFrame();}})();
      const committed=this.writer.commit(prepared.candidate,()=>{
        const doc=this.ctrl.root.ownerDocument;
        if(this.canvas && !this.canvas.isConnected)doc.body.prepend(this.canvas);
        if(!doc.documentElement.hasAttribute('data-theme-next'))doc.documentElement.setAttribute('data-theme-next','');
        this.diagnostics=prepared.diagnostics;
        this.ctrl.themeSource=[prepared.raw.sourceKind,prepared.raw.sourceId].filter(Boolean).join(' · ');
        this.ctrl.themeTool.publish(true,this.ctrl.themeSource,prepared.primary,prepared.raw,prepared.diagnostics);
        this.active=true;this.listen();
        syncEditorThemeControls(this.ctrl);
      });
      if(!committed)throw Error('主题候选已失效');
      const submitted=[...prepared.bindings.values()].filter(item=>this.bindings.get(item.host)?.plan.fingerprint!==item.plan.fingerprint).length;
      this.bindings=prepared.bindings;
      const sources=new Map<string,Set<ConsumerBinding>>();
      for(const item of this.bindings.values())for(const source of [...item.colorSources,...item.policySources]){
        let users=sources.get(source.id);if(!users)sources.set(source.id,users=new Set());
        users.add(item);
      }
      this.sources=sources;
      this.work.full++;
      const visited=prepared.candidate.plans.size,solved=this.cache.surfaces.counts.solves-before.solves,reused=this.cache.surfaces.counts.reuses-before.reuses;
      this.work.visited+=visited;this.work.solved+=solved;this.work.reused+=reused;this.work.committed+=submitted;
      this.lastWork={reason:'structure-or-declaration',visited,solved,reused,submitted};
      this.hover.clear();cachePoint.commit();
      return true;
    }catch(error){cachePoint.restore();restore();throw error;}
    finally{this.observer?.takeRecords();}
  }
  setRecipe(value?:Recipe,palette?:readonly Slot[]){
    const previous=[this.recipe,this.palette,this.revision] as const;this.recipe=value;this.palette=palette;this.revision++;
    try{this.refresh();} catch(e){[this.recipe,this.palette,this.revision]=previous;throw e;}
  }
  private refreshHover(){
    const requests=new Map(this.hover);this.hover.clear();
    const cachePoint=this.cache.surfaces.checkpoint(),before={...this.cache.surfaces.counts};
    try{
      const patch=evaluateControlPatch(requests);
      if(!patch.plans.size){this.work.visited+=patch.visited;this.lastWork={reason:'unchanged-state',visited:patch.visited,solved:0,reused:0,submitted:0};cachePoint.commit();return;}
      const writes=[...patch.plans].map(([item,plan])=>({host:item.host,plan}));
      if(!this.writer.patch(writes)){cachePoint.restore();this.refresh();return;}
      for(const [item,surface] of patch.surfaces)item.surface=surface;
      for(const [item,plan] of patch.plans)item.plan=plan;
      const solved=this.cache.surfaces.counts.solves-before.solves,reused=this.cache.surfaces.counts.reuses-before.reuses;
      this.work.visited+=patch.visited;this.work.solved+=solved;this.work.reused+=reused;this.work.committed+=writes.length;
      this.lastWork={reason:'control-state-or-anchor',visited:patch.visited,solved,reused,submitted:writes.length};cachePoint.commit();
    }catch(error){cachePoint.restore();throw error;}
    finally{this.observer?.takeRecords();}
  }
  private queueControlState(item:ConsumerBinding,force=false){
    if(force)this.hover.set(item,true);
    else if(!nativeStateOnly(item)&&item.state()!==item.surface.state&&!this.hover.has(item))this.hover.set(item,false);
  }
  private scheduleControlPatch(){
    if(!this.hover.size||this.hoverFrame!==undefined||this.scheduled)return;
    const doc=this.ctrl.root.ownerDocument,generation=this.generation;
    this.work.scheduled++;
    this.hoverFrame=doc.defaultView!.requestAnimationFrame(()=>{
      this.hoverFrame=undefined;
      if(generation===this.generation&&this.active&&!this.dead&&this.ctrl.nextTheme&&!this.scheduled)this.refreshHover();
    });
  }
  private unlisten(){
    this.hover.clear();
    if(this.hoverFrame!==undefined)this.ctrl.root.ownerDocument.defaultView?.cancelAnimationFrame(this.hoverFrame);
    this.hoverFrame=undefined;
    this.active=false;this.scheduled=false;this.generation++;
    this.observer?.disconnect();this.observer=undefined;
    this.events?.abort();this.events=undefined;
  }
  private listen(){
    if(this.observer || typeof MutationObserver==='undefined')return;
    const ctrl=this.ctrl,doc=ctrl.root.ownerDocument;
    const request=()=>{
      if(!this.active||this.scheduled)return;this.scheduled=true;
      this.work.scheduled++;
      const generation=this.generation;
      queueMicrotask(()=>{
        if(generation!==this.generation)return;
        this.scheduled=false;
        if(this.active&&!this.dead&&ctrl.nextTheme)this.refresh();
      });
    };
    const stateAttrs=new Set(['disabled','data-theme-state','aria-pressed','data-selector-node-state']);
    const structuralAttrs=['data-selector-theme-key','data-theme-host-id','data-next-host-id','data-next-instance','data-next-theme-kind','data-next-theme-id','data-next-control-group','data-next-control-renderer','data-next-background-pic','data-next-background-opacity','data-next-background-provider','data-next-control-reentry','data-column-instance','data-theme-scope'];
    const registered='[data-theme-host-id],[data-next-host-id],[data-column-instance],.app-modal,.theme-lab,[data-theme-float]';
    this.observer=new MutationObserver(mutations=>{
      let structure=false;
      for(const m of mutations){
        const t=m.target instanceof Element?m.target:m.target.parentElement;
        if(!t||t.closest('.theme-lab,[data-next-decoration]'))continue;
        if(!ctrl.root.contains(t)&&!ctrl.modal.owns(t)&&t!==doc.body)continue;
        if(m.type==='attributes'){
          const item=this.bindings.get(t);
          if(item&&stateAttrs.has(m.attributeName!)){this.queueControlState(item,m.attributeName==='data-selector-node-state');continue;}
          if(structuralAttrs.includes(m.attributeName!))structure=true;
          continue;
        }
        const elements=[...m.addedNodes,...m.removedNodes].filter((n):n is Element=>n instanceof Element&&!n.matches('[data-next-decoration]'));
        if(elements.some(e=>e.matches(registered)||e.querySelector(registered))){structure=true;continue;}
        // Replacement of an ink anchor still needs a writer pass even when
        // the solved surface and all color values are unchanged.
        if(elements.some(e=>e.matches('[data-next-ink]')||e.querySelector('[data-next-ink]'))){
          for(let node:Element|null=t;node;node=node.parentElement){
            const item=this.bindings.get(node);if(item){this.hover.set(item,true);break;}
          }
        }
      }
      if(structure)request();else this.scheduleControlPatch();
    });
    this.observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:[...stateAttrs,...structuralAttrs]});
    this.events=new AbortController();const opts={signal:this.events.signal,capture:true};
    for(const e of ['pointerover','pointerout'])doc.addEventListener(e,event=>{
      // A CSS :hover change only affects the two ancestor chains up to
      // their common ancestor. Structural mutations still request a full pass.
      const related=(event as MouseEvent).relatedTarget;
      for(let el=event.target instanceof Element?event.target:null;el;el=el.parentElement){
        if(related instanceof Node&&el.contains(related))break;
        const item=this.bindings.get(el);
        if(item)this.queueControlState(item);
      }
      this.scheduleControlPatch();
    },opts);
  }
  handToLegacy(write:()=>void){
    const restore=this.checkpoint(),doc=this.ctrl.root.ownerDocument;
    this.unlisten();
    let recover:ReturnType<NextPipeline['suspend']>;
    try{recover=this.writer.suspend();}catch(error){restore();throw error;}
    // Legacy replaces live background nodes. Undo its synchronous writes before
    // remounting the exact previously committed plans on their original hosts.
    const journal=new MutationObserver(()=>{});
    journal.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeOldValue:true,characterData:true,characterDataOldValue:true});
    try{
      doc.documentElement.removeAttribute('data-theme-next');
      write();
    }catch(error){
      const records=journal.takeRecords();journal.disconnect();
      for(const r of records.reverse()){
        if(r.type==='attributes'){
          const el=r.target as Element;
          if(r.oldValue===null)el.removeAttribute(r.attributeName!);
          else el.setAttribute(r.attributeName!,r.oldValue);
        }else if(r.type==='characterData')r.target.nodeValue=r.oldValue;
        else{
          for(const n of r.addedNodes)if(n.parentNode===r.target)r.target.removeChild(n);
          for(const n of r.removedNodes)r.target.insertBefore(n,r.nextSibling);
        }
      }
      try{recover();}finally{restore();}
      throw error;
    }finally{journal.disconnect();}
    this.bindings.clear();this.sources.clear();this.cache.clear();this.palette=undefined;this.recipe=undefined;this.diagnostics=[];
    this.ownsCanvas=false;this.canvas=undefined;
  }
  stop(){
    const restore=this.checkpoint();this.unlisten();
    try{this.writer.reset();}catch(error){restore();throw error;}
    this.diagnostics=[];this.bindings.clear();this.sources.clear();this.cache.clear();this.recipe=undefined;this.palette=undefined;
    this.ctrl.root.ownerDocument.documentElement.removeAttribute('data-theme-next');
    if(this.ownsCanvas)this.canvas?.remove();this.ownsCanvas=false;this.canvas=undefined;
  }
  dispose(){if(this.dead)return;if(this.active)this.stop();this.writer.dispose();this.dead=true;}
}
