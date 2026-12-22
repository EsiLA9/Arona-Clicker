import {syncEditorThemeControls} from './editor-theme-controls';
import type {UIController} from './controller';
import {createNextUIContext, type UIContext} from '../runtime/context';
import type {ThemeDisplayContext, ThemeInput} from '../../arona-clicker/services/presentation/next-theme-input';
import type {Recipe,Slot} from '../../engine/theme-next';
import {serialize} from '../../engine/theme-next/color';
import {checked} from '../../engine/theme-next/types';
import {compilePlan} from '../presentation/next-render-plan';
import {ConsumerThemeCache,collectNextConsumerPlans} from '../presentation/next-consumer-bindings';
import {NextPipeline, type ThemeWrite} from './next-pipeline';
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
    return receipt?{...receipt,diagnostics:this.diagnostics}:undefined;
  }
  private dead=false;
  private scheduled=false;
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
    const entries=new Map<HTMLElement,ThemeWrite>();
    const diag:LabSurfaceDiagnostic[]=[];
    function add(host:HTMLElement,id:string,instance:string,paint:boolean){
      const surface=id==='global'?{...next.canvas,key:{...next.canvas.key,instanceId:instance}}:next.resolveHost({viewId:next.input.display.viewId,hostId:id,instanceId:instance},next.canvas);
      entries.set(host,{host,plan:compilePlan(surface,{paint})});
      diag.push({id:id+':'+instance,label:id,ink:surface.ink});
    }
    add(doc.documentElement,'global','root',false);
    this.canvas=Array.from(doc.body.children).find(el=>el.id==='ui-background-layer') as HTMLElement|undefined;
    if(!this.canvas){this.canvas=doc.createElement('div');this.canvas.id='ui-background-layer';this.canvas.className='console-background';this.canvas.setAttribute('aria-hidden','true');this.ownsCanvas=true;}
    add(this.canvas,'global','canvas',true);
    for(const el of c.root.querySelectorAll<HTMLElement>('[data-workspace-column], [data-theme-float], .selector-shell, .selector-topbar, .selector-workspace, [data-selector-workbench], [data-init-select], [data-global-enh-select], [data-story-replay-id]')){
      const column=el.dataset.workspaceColumn,focus=el.dataset.initSelect??el.dataset.globalEnhSelect;
      if(focus){
        const focused=this.context({kind:el.hasAttribute('data-init-select')?'init':'global-enh',id:focus,resumed:true});
        const host=focused.next!.resolveHost({viewId:this.viewId,hostId:'selector.node',instanceId:focus},focused.next!.canvas);
        entries.set(el,{host:el,plan:compilePlan(host,{paint:false})});continue;
      }
      const hostId=column?({left:'leftPanel',center:'centerPanel',right:'rightPanel'}[column]??column):el.hasAttribute('data-theme-float')?'overlay':el.dataset.storyReplayId?'replay':'selector';
      add(el,hostId,column??(el.id||el.className||hostId),!!column);
    }
    const liveConsumers=collectNextConsumerPlans(c.root,ctx);
    for(const item of liveConsumers) entries.set(item.host,item);
    for(const modal of doc.querySelectorAll<HTMLElement>('.app-modal,.theme-lab')) {
      const panel=modal.querySelector('.modal-panel');
      if(modal!==c.themeTool.panel && !(panel && c.modal.owns(panel)))continue;
      const opener=c.modal.presentationOpener(modal);
      const owner=liveConsumers.find(item=>item.host===opener?.closest('[data-theme-host-id]'))?.surface??next.canvas;
      const portal=next.resolveHost({viewId:this.viewId,hostId:'overlay',instanceId:modal===c.themeTool.panel?'lab':'modal'},owner);
      entries.set(modal,{host:modal,plan:compilePlan(portal,{paint:false})});
      diag.push({id:portal.key.hostId+':'+portal.key.instanceId,label:portal.key.hostId,ink:portal.ink});
      for(const item of collectNextConsumerPlans(modal,ctx,portal))entries.set(item.host,item);
    }
    const rev=JSON.stringify([input.display,input.local?.revision,input.init?.revision,this.revision]);
    return {candidate:this.writer.prepare(rev,[...entries.values()]),raw,diagnostics:diag,primary:checked(serialize(next.root.roles.primary.value))};
  }
  refresh(){
    if(this.dead)throw Error('主题会话已关闭');
    this.cache.surfaces.beginFrame();
    const prepared=(()=>{try{return this.prepare();}finally{this.cache.surfaces.endFrame();}})();
    if(!this.writer.commit(prepared.candidate))return false;
    const doc=this.ctrl.root.ownerDocument;
    if(this.canvas && !this.canvas.isConnected)doc.body.prepend(this.canvas);
    if(!doc.documentElement.hasAttribute('data-theme-next')) doc.documentElement.setAttribute('data-theme-next','');
    this.diagnostics=prepared.diagnostics;
    this.ctrl.themeSource=[prepared.raw.sourceKind,prepared.raw.sourceId].filter(Boolean).join(' · ');
    this.ctrl.themeTool.publish(true,this.ctrl.themeSource,prepared.primary,prepared.raw,prepared.diagnostics);
    syncEditorThemeControls(this.ctrl);
    this.active=true;this.listen();this.observer?.takeRecords();return true;
  }
  setRecipe(value?:Recipe,palette?:readonly Slot[]){
    const previous=[this.recipe,this.palette] as const;this.recipe=value;this.palette=palette;this.revision++;
    try{this.refresh();} catch(e){[this.recipe,this.palette]=previous;throw e;}
  }
  private listen(){
    if(this.observer || typeof MutationObserver==='undefined')return;
    const ctrl=this.ctrl,doc=ctrl.root.ownerDocument;
    const request=()=>{
      if(!this.active||this.scheduled)return;this.scheduled=true;
      queueMicrotask(()=>{this.scheduled=false;if(this.active&&!this.dead&&ctrl.nextTheme)this.refresh()});
    };
    this.observer=new MutationObserver(mutations=>{
      if(mutations.some(m=>{
        const t=m.target instanceof Element?m.target:m.target.parentElement;
        if(!t||t.closest('.theme-lab,[data-next-decoration]'))return false;
        if(!ctrl.root.contains(t)&&!ctrl.modal.owns(t)&&t!==doc.body)return false;
        if(m.type==='attributes')return true;
        return [...m.addedNodes,...m.removedNodes].some(n=>n instanceof Element&&!n.matches('[data-next-decoration]'));
      }))request();
    });
    this.observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','data-theme-state','aria-pressed','data-selector-theme-key']});
    this.events=new AbortController();const opts={signal:this.events.signal,capture:true};
    for(const e of ['pointerover','pointerout','focusin'])doc.addEventListener(e,(event)=>{
      if(!(event.target instanceof Element)||( !ctrl.root.contains(event.target)&&!ctrl.modal.owns(event.target)))return;
      const selector='[data-theme-host-id],[data-init-select],[data-global-enh-select]';
      const field=event.target.closest(selector), related=(event as MouseEvent).relatedTarget;
      if(field && (!(related instanceof Element)||field!==related.closest(selector)))request();
    },opts);
  }
  handToLegacy(write:()=>void){
    const recover=this.writer.suspend(), doc=this.ctrl.root.ownerDocument;
    this.active=false;this.observer?.disconnect();this.observer=undefined;this.events?.abort();this.events=undefined;
    doc.documentElement.removeAttribute('data-theme-next');
    try{write();}catch(error){
      if(recover()){
        doc.documentElement.setAttribute('data-theme-next','');this.active=true;this.listen();
      }
      throw error;
    }
    this.cache.clear();this.palette=undefined;this.recipe=undefined;this.diagnostics=[];
    this.ownsCanvas=false;this.canvas=undefined;
  }
  stop(){
    this.active=false;this.observer?.disconnect();this.observer=undefined;this.events?.abort();this.events=undefined;
    this.writer.reset();this.diagnostics=[];this.cache.clear();this.recipe=undefined;this.palette=undefined;
    this.ctrl.root.ownerDocument.documentElement.removeAttribute('data-theme-next');
    if(this.ownsCanvas)this.canvas?.remove();this.ownsCanvas=false;this.canvas=undefined;
  }
  dispose(){if(this.dead)return;if(this.active)this.stop();this.dead=true;this.writer.dispose();}
}
