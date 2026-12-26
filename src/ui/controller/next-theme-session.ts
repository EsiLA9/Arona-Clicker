import type {ModalCandidate} from '../interaction/modal';
import {syncWorkspaceSlotIntent} from '../components/shared/workspace-frame';
import type {GameReadModel} from '../../arona-clicker/contracts/runtime/runtime';
import type {ThemeSelection} from '../../arona-clicker/contracts/presentation/theme-input';
import type {ThemeConsumerInput} from '../presentation/next-consumer-bindings';
import type {currentStoryPresentation} from '../workspace/story-presentation-session';
import {createNextUIContext, type UIContext} from '../runtime/context';
import type {ThemeDisplayContext, ThemeInput} from '../../arona-clicker/contracts/presentation/theme-input';
import type {Recipe,Slot} from '../../engine/theme-next';
import {serialize} from '../../engine/theme-next/color';
import {checked} from '../../engine/theme-next/types';
import {compileSelectorNodePlan} from '../presentation/next-selector-plan';
import {ControlIndex} from '../presentation/next-control-index';
import {ConsumerThemeCache,collectNextConsumerPlans,markedHosts,markedPlacement,type ConsumerBinding,type ThemePlacement} from '../presentation/next-consumer-bindings';
import {nextEditorColors,editorColorMode} from '../presentation/next-editor-colors';
import {createRenderPlan} from '../presentation/next-render-plan';
import {NextPipeline,type ThemeWrite} from './next-pipeline';
import {evaluateControlPatch,nativeStateOnly} from '../presentation/next-control-refresh';
import {withRecipePalette, type LabSurfaceDiagnostic} from './theme-lab-draft';

export type ThemeSelector={kind:'init'|'global-enh';id?:string;resumed?:boolean;variant?:string;sceneOnly?:boolean};
type ContextArgs=[selector?:UIContext['selectorThemePolicy'],override?:Parameters<typeof createNextUIContext>[3]];

/** Theme session owns paint, caches, revision and observers; host supplies current facts and portal ownership. */
export interface NextThemeSessionHost {
  readonly root: HTMLElement;
  readonly game: GameReadModel;
  currentScene(includeReplay:boolean): {owner:string|null; contactVariantId?:string|null; replay?:ReturnType<typeof currentStoryPresentation>};
  editorInput(): {revision:number; override:NonNullable<ThemeSelection['override']>}|undefined;
  selector(): ThemeSelector;
  isSelectorMounted():boolean;
  hasEditorTheme():boolean;
  nextActive():boolean;
  contentRevision():number|string|undefined;
  previewInput():ThemeConsumerInput|undefined;
  syncEditorControls():void;
  readonly modal:{
    owns(target:Node):boolean;
    presentationOpener(target:Node):HTMLElement|null|undefined;
    closeIfOriginLost():boolean|void;
  };
  readonly tool:{
    panel():HTMLElement|undefined;
    checkpoint():()=>void;
    publish(next:boolean,source:string,primary:string,input:ThemeInput,diagnostics:readonly LabSurfaceDiagnostic[]):void;
  };
  getSource():string;
  setSource(source:string):void;
  reportError(message:string):void;
}
const editorPreviewSelector='[data-editor-key="preview-stage"]';
const adapters='[data-theme-float],.selector-shell,.selector-topbar,.selector-workspace,[data-selector-workbench],[data-init-select],[data-global-enh-select],[data-ui-host-intent="selector-node"],[data-story-replay-id]';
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
    const b=this.bindings.get(host);
    if(!b||!this.active)return;
    const receipt=this.writer.receipt(host),state=b.state();
    return {...this.writer.stamp,...receipt,plan:receipt?.plan,hasOutput:!!receipt,control:b.node,
      effectivePlan:b.nativePlans?.[state]??receipt?.plan,currentSamples:b.nativeSurfaces?.[state]?.samples??b.samples,
      sourceChains:{colors:b.colorSources,policies:b.policySources},ownership:b.ownership,samples:b.samples,
      currentState:state,committedState:b.committedState,stateDriver:(b.nativePlans||b.node.capabilities.nativeState==='fixed-css'&&b.ownership.mode==='own'&&nativeStateOnly(b))?'native-css':b.stateDriven?'theme':'none',
      intent:b.placement.intent??b.host.dataset.uiHostIntent??'structure',parts:b.parts.map(part=>({kind:part.kind,target:part.target.id||part.target.localName})),
      unconsumedVisual:b.unconsumedVisual,contentInk:b.plan?.contentInk,fixedInkRisk:b.fixedInkRisk(),diagnostics:this.diagnostics};
  }
  private dead=false;
  private scheduled=false;
  private generation=0;
  private index=new ControlIndex();
  private get bindings(){return this.index.byElement;}
  private stamp='';
  private committedRaw?:ThemeInput;
  private previewRevision='';
  private committedRecipe=-1;
  private changed=new Set<HTMLElement>();
  private entityChanges=new Set<string>();
  private specialRoots=new Set<HTMLElement>();
  private anchorChanges=new Set<HTMLElement>();
  private resourceChanges=new Set<string>();
  private acceptRecords?:(records:MutationRecord[],notify:boolean)=>void;
  private structuralScan=0;
  private resourceStop?:()=>void;
  private readonly hover=new Map<ConsumerBinding,boolean>();
  private hoverFrame?:number;
  readonly work={scheduled:0,full:0,local:0,scanned:0,registered:0,sourceHits:0,visited:0,solved:0,reused:0,committed:0,writerCalls:0};
  lastWork?:{reason:string;visited:number;solved:number;reused:number;submitted:number};
  private canvas?:HTMLElement;
  private ownsCanvas=false;
  private events?:AbortController;
  private revision=0;
  constructor(private readonly host:NextThemeSessionHost){}
  raw(selector?:ThemeSelector, forceGame=false):ThemeInput {
    const c=this.host,g=c.game,e=!forceGame && !selector?c.editorInput():undefined;
    const scene=c.currentScene(!selector),active=scene.replay;
    const replay=active&&active.kind!=='unavailable'?active:undefined;
    const mode=selector?'selector':e?'editor':replay?'replay':'game';
    const areaId=replay?.context?.type==='area'?replay.context.areaId:g.state.currentAreaId??undefined;
    const characterId=replay?.context?.type==='chara'?replay.context.characterId:scene.contactVariantId??undefined;
    const resume=selector?.id && selector.kind==='init' ? (g.state.activeInit===selector.id?g.state.currentAreaId:g.state.initSnapshots?.[selector.id]?.currentAreaId) : undefined;
    const display:ThemeDisplayContext={viewId:this.viewId,mode,initId:g.state.activeInit??undefined,areaId:selector?undefined:areaId,characterId,
      owner:replay?.replayId??scene.owner??null,selectorKind:selector?.kind,focusId:selector?.id,variant:selector?.variant,
      includeResumedArea:selector?.resumed,resumedAreaId:resume??undefined,contentRevision:String(c.contentRevision()??0),
      sessionRevision:e?e.revision:0};
    return g.colorSystem.selectThemeInput(display,{sceneOnly:selector?.sceneOnly,customThemeAvailable:g.state.activeTheme?.kind!=='custom'||g.userThemeService.capability().active,
      override:e?.override});
  }
  context(selector?:ThemeSelector,...options:ContextArgs) {
    const raw=this.raw(selector);
    return createNextUIContext(this.host.game,withRecipePalette(raw,this.palette),...options,this.recipe,this.cache);
  }
  selectorContext(...options:ContextArgs){return this.context(this.host.selector(),...options);}
  readScene(forceGame=false){
    const c=this.host;
    return this.raw(c.isSelectorMounted() && !c.hasEditorTheme() ? c.selector():undefined,forceGame);
  }
  private portalPlacements(modal:HTMLElement,opener:HTMLElement|null|undefined,lab:boolean):ThemePlacement[]{
    const panel=modal.querySelector<HTMLElement>('.modal-panel'),template=modal.dataset.modalTemplate==='spot-gacha'?'spot-gacha':undefined;
    const rows:ThemePlacement[]=[{host:modal,hostId:'overlay',instanceId:lab?'lab':'modal',kind:'portal',group:true,
      independent:lab,opener,backing:this.canvas,scrim:!lab,template,intent:lab?'structure':template?'spot-gacha-overlay':'overlay',physicalParent:modal.ownerDocument.body}];
    if(panel&&template){
      rows.push({host:panel,hostId:'modal',instanceId:'spot-gacha-panel',intent:'spot-gacha-panel',template,logicalParent:modal,backing:modal});
      for(const button of panel.querySelectorAll<HTMLElement>('.modal-close,[data-gacha-scope-switch] [data-scope],[data-scope-panel] [data-gacha]'))rows.push({
        host:button,hostId:'modal.button',kind:'button',intent:'spot-gacha-button',template,instanceId:['gacha',button.closest<HTMLElement>('[data-scope-panel]')?.dataset.scopePanel,button.dataset.scope??button.dataset.gacha??'close',button.dataset.gachaCount].join(':'),logicalParent:panel,backing:panel});
    }else if(!lab&&panel&&!panel.matches(markedHosts))rows.push({host:panel,hostId:'modal.panel',instanceId:'modal-panel',intent:'panel',logicalParent:modal,backing:modal});
    return rows;
  }
  private adapter(el:HTMLElement):ThemePlacement|undefined{
      const focus=el.dataset.initSelect??el.dataset.globalEnhSelect??(el.dataset.uiHostIntent==='selector-node'?el.dataset.nodeId?.replace(/^(?:init|global-enh):/,''):undefined);
      if(focus){
        const focused=this.context({kind:el.hasAttribute('data-init-select')||el.dataset.selectorNodeKind==='init'?'init':'global-enh',id:focus,resumed:true});
        return {host:el,hostId:'selector.node',instanceId:el.dataset.nextInstance??((el.dataset.selectorNodeKind??'node')+':'+focus),
          renderer:'selector-node',kind:'selector-node',intent:'selector-node',independent:true,theme:focused.next};
      }else{
        if(el.hasAttribute('data-theme-host-id')||el.hasAttribute('data-next-host-id'))return;
        const hostId=el.hasAttribute('data-theme-float')?'overlay':el.dataset.storyReplayId?'replay':'selector';
        return {host:el,hostId,instanceId:el.id||el.dataset.storyReplayId||el.className||hostId,intent:el.hasAttribute('data-selector-workbench')?'selector-workbench':el.hasAttribute('data-theme-float')?'theme-float':'structure',group:el.matches('[data-theme-float],.selector-shell,[data-story-replay-id]')};
      }
  }
  private prepare(staged?:ModalCandidate,raw=this.readScene()){
    const c=this.host,doc=c.root.ownerDocument, input=withRecipePalette(raw,this.palette);
    const ctx=createNextUIContext(c.game,input,undefined,undefined,this.recipe,this.cache), next=ctx.next!;
    ctx.previewThemeInput=c.previewInput();
    const diag:LabSurfaceDiagnostic[]=[];
    const editor=raw.display.mode==='editor';
    this.canvas=Array.from(doc.body.children).find(el=>el.id==='ui-background-layer') as HTMLElement|undefined;
    if(!this.canvas){this.canvas=doc.createElement('div');this.canvas.id='ui-background-layer';this.canvas.className='console-background';this.canvas.setAttribute('aria-hidden','true');this.ownsCanvas=true;}
    const placements:ThemePlacement[]=[
      {host:doc.documentElement,hostId:'global',instanceId:'root',kind:'root',intent:'scope',independent:true},
      {host:this.canvas,hostId:'global',instanceId:'canvas',kind:'root',intent:'canvas',logicalParent:doc.documentElement}
    ];
    // Concise trusted adapters for legacy markup; ordinary controls all enter the
    // same registration and resolution path. A column slot is not another surface.
    if(editor){
      // Only the actual play-preview surface uses authored shape/layer paint.
      // The workbench, form, ribbon and directory remain fixed native CSS.
      for(const stage of c.root.querySelectorAll<HTMLElement>(editorPreviewSelector)){
        placements.push(markedPlacement(stage));
        for(const part of stage.querySelectorAll<HTMLElement>(markedHosts))if(!part.closest('[data-next-decoration]'))placements.push(markedPlacement(part));
      }
    }else for(const el of c.root.querySelectorAll<HTMLElement>(adapters)){const p=this.adapter(el);if(p)placements.push(p);}
    const modals=[...doc.querySelectorAll<HTMLElement>('.app-modal,.theme-lab')].filter(node=>node!==staged?.previous);
    if(staged)modals.push(staged.root);
    for(const modal of modals){
      const panel=modal.querySelector<HTMLElement>('.modal-panel');
      if(modal!==staged?.root&&modal!==c.tool.panel()&&!(panel&&c.modal.owns(panel)))continue;
      const lab=modal===c.tool.panel();
      if(!editor||lab)placements.push(...this.portalPlacements(modal,lab?undefined:modal===staged?.root?staged.opener():c.modal.presentationOpener(modal),lab));
    }
    const live=collectNextConsumerPlans(c.root,ctx,undefined,{placements,root:doc.documentElement,canvas:this.canvas,exact:editor,selectorPlan:compileSelectorNodePlan});
    if(editor){
      const scope=live.find(b=>b.host===doc.documentElement);
      if(!scope)throw Error('编辑器主题作用域缺失');
      scope.plan=createRenderPlan(scope.node.key,'',{kind:'scope'},nextEditorColors(next.root),{},{},{},[]);
    }
    const bindings=new Map<Element,ConsumerBinding>(live.map(item=>[item.host,item]));
    // The full per-control trace is available by receipt; the lab list stays concise.
    for(const item of live)if(item.surface&&(item.node.kind==='root'||item.node.kind==='portal'||!item.node.themeParent||item.node.groupRoot===item.node.key))diag.push({id:item.node.key.hostId+':'+item.node.key.instanceId,label:item.node.key.hostId,ink:item.surface.ink});
    const rev=JSON.stringify([input.display,input.local?.revision,input.init?.revision,this.revision]);
    return {bindings,candidate:this.writer.prepare(rev,live.flatMap((b):ThemeWrite[]=>b.plan?[{host:b.host,plan:b.plan}]:[])),raw,editorColorMode:editor?editorColorMode(next.root):undefined,diagnostics:diag,primary:checked(serialize(next.root.roles.primary.value))};
  }
  private checkpoint(){
    const {host:ctrl,canvas,ownsCanvas,diagnostics,active}=this;
    const source=ctrl.getSource(), restoreTool=ctrl.tool.checkpoint();
    const root=ctrl.root.ownerDocument.documentElement;
    const flag=root.getAttribute('data-theme-next');
    const editorFlag=root.getAttribute('data-editor-next-colors');
    return ()=>{
      if(!active)this.unlisten();
      if(this.canvas!==canvas&&this.ownsCanvas)this.canvas?.remove();
      this.canvas=canvas;this.ownsCanvas=ownsCanvas;this.diagnostics=diagnostics;
      ctrl.setSource(source);
      if(flag===null)root.removeAttribute('data-theme-next');
      else root.setAttribute('data-theme-next',flag);
      if(editorFlag===null)root.removeAttribute('data-editor-next-colors');else root.setAttribute('data-editor-next-colors',editorFlag);
      this.active=active;
      if(active)this.listen();
      restoreTool();
    };
  }
  mountPortal(candidate:ModalCandidate){
    if(candidate.template && candidate.root.dataset.modalTemplate!==candidate.template)throw Error('portal-template-mismatch');
    return this.refresh(candidate);
  }
  private sceneStamp(raw:ThemeInput){
    const p=this.host.previewInput();
    return {preview:JSON.stringify([p?.display,p?.local?.revision,p?.init?.revision]),value:JSON.stringify([raw.display,raw.sourceKind,raw.sourceId,raw.local?.revision,raw.init?.revision,this.revision])};
  }
  private changedSurfaces(old:ThemeInput,raw:ThemeInput):Set<string>|undefined{
    const signature=(v:ThemeInput)=>{
      const chroma=(s:ThemeInput['local'])=>s&&[s.id,s.palette,s.roles,s.groupId];
      return JSON.stringify([{...v.display,sessionRevision:0},v.sourceKind,v.sourceId,chroma(v.local),chroma(v.init),[...v.groups]]);
    };
    if(this.committedRecipe!==this.revision||signature(old)!==signature(raw))return;
    // The compiled author document retains its real revision for diagnostics. A revision bump
    // alone is not a visual edit to every sibling declaration in that document.
    const paintInput=(v:unknown)=>JSON.stringify(v,(key,value)=>key==='revision'?undefined:value);
    const ids=new Set<string>();
    for(const k of ['local','init'] as const){
      const prev=new Map(old[k]?.surfaces.map(s=>[s.hostId,s])),after=new Map(raw[k]?.surfaces.map(s=>[s.hostId,s]));
      for(const hostId of new Set([...prev.keys(),...after.keys()]))if(paintInput(prev.get(hostId))!==paintInput(after.get(hostId)))ids.add(hostId);
    }
    return ids;
  }
  private local(raw:ThemeInput,stamp:{value:string;preview:string},changed:Set<string>,staged?:ModalCandidate){
    const c=this.host,doc=c.root.ownerDocument,ctx=createNextUIContext(c.game,withRecipePalette(raw,this.palette),undefined,undefined,this.recipe,this.cache);
    ctx.previewThemeInput=c.previewInput();
    const add=new Map<HTMLElement,ThemePlacement>(),gone=new Set<HTMLElement>(),forced=new Set(this.anchorChanges);
    const seed=(b?:ConsumerBinding)=>{if(b)add.set(b.host,b.placement);};
    for(const id of changed){
      for(const b of this.index.hosts.get(id)??[])seed(b);
    }
    if(stamp.preview!==this.previewRevision){
      const walk=(b:ConsumerBinding)=>{seed(b);for(const child of b.children)walk(child);};
      for(const b of this.index.hosts.get('preview')??[])walk(b);
    }
    for(const key of this.entityChanges)for(const b of this.index.entities.get(key)??[]){seed(b);for(const member of this.index.entityMembers.get(b.host)??[])seed(member);}
    for(const pic of this.resourceChanges)for(const b of this.index.resources.get(pic)??[])seed(b);
    for(const [b,force] of this.hover){if(this.bindings.get(b.host)===b){seed(b);if(force)forced.add(b.host);}}
    for(const h of forced)seed(this.bindings.get(h));
    for(const h of this.changed){
      const old=this.bindings.get(h);
      if(!h.isConnected||(!c.root.contains(h)&&!c.modal.owns(h))){if(old)gone.add(h);continue;}
      const p=h.matches(adapters)?this.adapter(h):undefined;
      if(p)add.set(h,p);else if(h.matches(markedHosts))add.set(h,old?.placement.template?old.placement:markedPlacement(h));else if(old)gone.add(h);
    }
    const removeTree=(host:HTMLElement)=>{const root=this.bindings.get(host);if(!root)return;
      const walk=(b:ConsumerBinding)=>{if(gone.has(b.host)&&!host.contains(b.host))return;gone.add(b.host);for(const child of b.children)if(host.contains(child.host))walk(child);};walk(root);};
    for(const h of this.specialRoots){
      if(!h.isConnected){removeTree(h);continue;}
      if(h.matches('.app-modal,.theme-lab')){
        const lab=h===c.tool.panel(),panel=h.querySelector('.modal-panel');if(!lab&&(!panel||!c.modal.owns(panel)))continue;
        for(const p of this.portalPlacements(h,lab?undefined:c.modal.presentationOpener(h),lab)){gone.delete(p.host);add.set(p.host,p);}
      }
    }
    if(staged){
      if(staged.previous)removeTree(staged.previous);
      for(const p of this.portalPlacements(staged.root,staged.opener(),false)){gone.delete(p.host);add.set(p.host,p);}
      for(const h of staged.root.querySelectorAll<HTMLElement>(markedHosts))if(!add.has(h))add.set(h,markedPlacement(h));
    }
    // A synchronous re-render may replace the original button without replacing the open modal.
    if(this.changed.size&&!staged){for(const portal of this.index.hosts.get('overlay')??[])if(portal.placement.opener!==undefined&&portal.host.isConnected){
      const next=c.modal.presentationOpener(portal.host);if(next!==portal.placement.opener)add.set(portal.host,{...portal.placement,opener:next});
    }}
    const point=this.cache.surfaces.checkpoint(),before={...this.cache.surfaces.counts};
    try{
      for(const h of gone){const b=this.bindings.get(h);if(b)this.cache.surfaces.forget(b.node.key);}
      const batch=this.index.prepare(add,gone,forced,(ps,external)=>{
        for(const h of [doc.documentElement,this.canvas])if(h&&!ps.some(p=>p.host===h)){const p=this.bindings.get(h)?.placement;if(p)ps.push(p);}
        return collectNextConsumerPlans(c.root,ctx,undefined,{root:doc.documentElement,canvas:this.canvas,placements:ps,exact:true,hasExternalDependents:external,reuseParts:h=>!add.has(h)&&!forced.has(h)&&!gone.has(h)?this.bindings.get(h)?.parts:undefined,selectorPlan:compileSelectorNodePlan});
      });
      const release=new Set<HTMLElement>(batch.removedOutputs);
      for(const h of gone)if(this.writer.receipt(h))release.add(h);
      const dirtyDiag=(b:ConsumerBinding)=>b.node.kind==='root'||b.node.kind==='portal'||!b.node.themeParent||b.node.groupRoot===b.node.key;
      const dropped=new Set([...gone].map(h=>this.bindings.get(h)).filter(b=>b!==undefined).map(b=>b.node.key.hostId+':'+b.node.key.instanceId));
      let nextDiag=this.diagnostics;
      if(batch.rows.some(dirtyDiag)||gone.size){
        const ids=new Set([...dropped,...batch.rows.map(b=>b.node.key.hostId+':'+b.node.key.instanceId)]);
        nextDiag=[...this.diagnostics.filter(d=>!ids.has(d.id)),...batch.rows.flatMap(b=>b.surface&&dirtyDiag(b)?[{id:b.node.key.hostId+':'+b.node.key.instanceId,label:b.node.key.hostId,ink:b.surface.ink}]:[])];
      }
      if(staged||batch.writes.length||release.size||nextDiag!==this.diagnostics||stamp.value!==this.stamp){
        const restoreTool=c.tool.checkpoint();
        try{if(!this.writer.replace(stamp.value,batch.writes,release,()=>{
          c.tool.publish(true,c.getSource(),checked(serialize(ctx.next!.root.roles.primary.value)),raw,nextDiag);
          staged?.publish();
        }))throw Error('主题局部候选已失效');}catch(error){restoreTool();throw error;}
      }
      batch.apply();point.commit();this.diagnostics=nextDiag;
      this.committedRaw=raw;this.stamp=stamp.value;this.previewRevision=stamp.preview;
      this.work.local++;this.work.sourceHits+=batch.sourceHits+add.size;this.work.scanned+=this.structuralScan;this.work.registered+=batch.visits;this.work.visited+=batch.visits;
      const solved=this.cache.surfaces.counts.solves-before.solves,reused=this.cache.surfaces.counts.reuses-before.reuses;
      this.work.solved+=solved;this.work.reused+=reused;this.work.writerCalls+=batch.writes.length+release.size;this.work.committed+=batch.writes.length+release.size;
      this.lastWork={reason:this.resourceChanges.size?'resource':this.changed.size?'remount':this.anchorChanges.size?'anchors':'declaration',visited:batch.visits,solved,reused,submitted:batch.writes.length+release.size};
      this.resetDirty();return true;
    }catch(error){point.restore();throw error;}
  }
  invalidateEntity(key:string){if(this.active)this.entityChanges.add(key.replace(/^variant:/,'character:'));}
  private resetDirty(){this.specialRoots.clear();this.entityChanges.clear();this.changed.clear();this.anchorChanges.clear();this.resourceChanges.clear();this.structuralScan=0;this.hover.clear();}
  refresh(staged?:ModalCandidate){
    if(this.dead)throw Error('主题会话已关闭');
    if(!staged)this.host.modal.closeIfOriginLost?.();
    const records=this.observer?.takeRecords();if(records?.length)this.acceptRecords?.(records,false);
    const raw=this.readScene(),stamp=this.sceneStamp(raw);
    if(this.active&&this.committedRaw){
      if(!staged&&!this.entityChanges.size&&!this.specialRoots.size&&this.stamp===stamp.value&&this.previewRevision===stamp.preview&&!this.changed.size&&!this.resourceChanges.size&&!this.anchorChanges.size&&!this.hover.size){
        this.lastWork={reason:'unchanged-input',visited:0,solved:0,reused:0,submitted:0};return true;
      }
      const changed=raw.display.mode==='editor'?undefined:this.changedSurfaces(this.committedRaw,raw);if(changed)return this.local(raw,stamp,changed,staged);
    }
    const restore=this.checkpoint(),cachePoint=this.cache.surfaces.checkpoint(),before={...this.cache.surfaces.counts};
    try{
      this.cache.surfaces.beginFrame();
      const prepared=(()=>{try{return this.prepare(staged,raw);}finally{this.cache.surfaces.endFrame();}})();
      const committed=this.writer.commit(prepared.candidate,()=>{
        const doc=this.host.root.ownerDocument;
        if(this.canvas && !this.canvas.isConnected)doc.body.prepend(this.canvas);
        if(!doc.documentElement.hasAttribute('data-theme-next'))doc.documentElement.setAttribute('data-theme-next','');
        if(prepared.editorColorMode)doc.documentElement.setAttribute('data-editor-next-colors',prepared.editorColorMode);
        else doc.documentElement.removeAttribute('data-editor-next-colors');
        this.diagnostics=prepared.diagnostics;
        this.host.setSource([prepared.raw.sourceKind,prepared.raw.sourceId].filter(Boolean).join(' · '));
        this.host.tool.publish(true,this.host.getSource(),prepared.primary,prepared.raw,prepared.diagnostics);
        this.active=true;this.listen();
        this.host.syncEditorControls();
        staged?.publish();
      });
      if(!committed)throw Error('主题候选已失效');
      const submitted=[...prepared.bindings.values()].filter(item=>this.bindings.get(item.host)?.plan?.fingerprint!==item.plan?.fingerprint).length;
      this.index=new ControlIndex(prepared.bindings.values());this.committedRaw=raw;this.stamp=stamp.value;this.previewRevision=stamp.preview;this.committedRecipe=this.revision;
      this.work.scanned+=prepared.bindings.size+this.structuralScan;this.work.registered+=prepared.bindings.size;this.work.writerCalls+=prepared.candidate.plans.size;
      this.resetDirty();
      this.work.full++;
      const visited=prepared.bindings.size,solved=this.cache.surfaces.counts.solves-before.solves,reused=this.cache.surfaces.counts.reuses-before.reuses;
      this.work.visited+=visited;this.work.solved+=solved;this.work.reused+=reused;this.work.committed+=submitted;
      this.lastWork={reason:'structure-or-declaration',visited,solved,reused,submitted};
      this.hover.clear();cachePoint.commit();
      return true;
    }catch(error){cachePoint.restore();restore();throw error;}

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
      const writes=[...patch.plans].map(([item,plan])=>({host:item.host,plan}));
      if(writes.length&&!this.writer.patch(writes)){cachePoint.restore();this.refresh();return;}
      for(const [item,state] of patch.committedStates)item.committedState=state;
      for(const [item,samples] of patch.samples)item.samples=samples;
      for(const [item,surface] of patch.surfaces)item.surface=surface;
      for(const [item,plan] of patch.plans){item.plan=plan;this.anchorChanges.delete(item.host);}
      this.work.writerCalls+=writes.length;
      const solved=this.cache.surfaces.counts.solves-before.solves,reused=this.cache.surfaces.counts.reuses-before.reuses;
      this.work.visited+=patch.visited;this.work.solved+=solved;this.work.reused+=reused;this.work.committed+=writes.length;
      this.lastWork={reason:writes.length?'control-state-or-anchor':'unchanged-state',visited:patch.visited,solved,reused,submitted:writes.length};cachePoint.commit();
    }catch(error){cachePoint.restore();throw error;}

  }
  private queueControlState(item:ConsumerBinding,force=false){
    if(force)this.hover.set(item,true);
    else if(item.stateDriven&&!nativeStateOnly(item)&&item.state()!==item.committedState&&!this.hover.has(item))this.hover.set(item,false);
  }
  private scheduleControlPatch(){
    if(!this.hover.size||this.hoverFrame!==undefined||this.scheduled)return;
    const doc=this.host.root.ownerDocument,generation=this.generation;
    this.work.scheduled++;
    this.hoverFrame=doc.defaultView!.requestAnimationFrame(()=>{
      this.hoverFrame=undefined;
      if(generation===this.generation&&this.active&&!this.dead&&this.host.nextActive()&&!this.scheduled)this.refreshHover();
    });
  }
  private unlisten(){
    this.hover.clear();
    if(this.hoverFrame!==undefined)this.host.root.ownerDocument.defaultView?.cancelAnimationFrame(this.hoverFrame);
    this.hoverFrame=undefined;
    this.active=false;this.scheduled=false;this.generation++;this.acceptRecords=undefined;this.resourceStop?.();this.resourceStop=undefined;this.resetDirty();
    this.observer?.disconnect();this.observer=undefined;
    this.events?.abort();this.events=undefined;
  }
  private listen(){
    if(this.observer || typeof MutationObserver==='undefined')return;
    const ctrl=this.host,doc=ctrl.root.ownerDocument;
    const request=()=>{
      if(!this.active||this.scheduled)return;this.scheduled=true;
      this.work.scheduled++;
      const generation=this.generation;
      queueMicrotask(()=>{
        if(generation!==this.generation)return;
        this.scheduled=false;
        if(this.active&&!this.dead&&ctrl.nextActive())try{this.refresh();}catch(error){ctrl.reportError(String(error).replace(/[<>]/g,''));}
      });
    };
    const stateAttrs=new Set(['disabled','data-theme-state','aria-pressed','data-selector-node-state']);
    const structuralAttrs=['data-selector-theme-key','data-theme-host-id','data-next-host-id','data-next-instance','data-next-theme-kind','data-next-theme-id','data-next-control-group','data-next-background-pic','data-next-background-opacity','data-next-background-provider','data-next-control-reentry','data-column-instance','data-theme-scope','data-ui-host-intent','data-ui-host-backing','data-ui-host-fallback','data-ui-host-fixed-parts','data-ui-host-fixed-ink','data-workspace-surface','data-next-ink'];
    const registered=markedHosts+',.app-modal,.theme-lab,'+adapters;
    const invalidatePart=(start:Element)=>{
      // Rebind actual targets in registration, not just pigment on stale DOM references.
      for(let n:Element|null=start;n;n=n.parentElement){
        const b=this.bindings.get(n);
        if(!b)continue;
        this.anchorChanges.add(b.host);
        if(b.node.capabilities.parts.length||b.node.renderer!=='standard')break;
      }
    };
    const invalidateBoundary=(el:Element)=>{
      invalidatePart(el);if(el.parentElement)invalidatePart(el.parentElement);
      // ControlIndex reconnects descendants only if this boundary actually changes.
    };
    const syncColumn=(slot:Element)=>{
      const outer=syncWorkspaceSlotIntent(slot);if(outer){invalidateBoundary(outer);this.changed.add(outer);}
    };
    this.acceptRecords=(mutations,notify)=>{
      let structure=false;
      for(const m of mutations){
        const t=m.target instanceof Element?m.target:m.target.parentElement;
        if(!t||t.closest('.theme-lab,[data-next-decoration]'))continue;
        if(!ctrl.root.contains(t)&&!ctrl.modal.owns(t)&&t!==doc.body)continue;
        // Native editor controls inherit the shared scope; mutations of the
        // directory, ribbon, document fields and their state are not paint requests.
        if(ctrl.hasEditorTheme()&&!t.closest(editorPreviewSelector)){
          if(m.type==='childList'&&[...m.addedNodes,...m.removedNodes].some(n=>n instanceof Element&&(n.matches(editorPreviewSelector)||n.querySelector(editorPreviewSelector)))){
            this.specialRoots.add(ctrl.root);structure=true;
          }
          continue;
        }
        if(m.type==='attributes'){
          const item=this.bindings.get(t);
          if(item&&stateAttrs.has(m.attributeName!)){this.queueControlState(item,m.attributeName==='data-selector-node-state');continue;}
          if(m.attributeName==='data-next-ink'){invalidatePart(t);structure=true;continue;}
          if(m.attributeName==='data-workspace-surface'){syncColumn(t);structure=true;continue;}
          if(m.attributeName==='data-ui-host-intent'||m.attributeName==='data-ui-host-backing'||m.attributeName==='data-ui-host-fixed-parts'||m.attributeName==='data-ui-host-fixed-ink'){
            invalidateBoundary(t);
          }
          if(structuralAttrs.includes(m.attributeName!)){structure=true;this.changed.add(t as HTMLElement);if(t.matches('.theme-lab,.app-modal'))this.specialRoots.add(t as HTMLElement);}
          continue;
        }
        const elements=[...m.addedNodes,...m.removedNodes].filter((n):n is Element=>n instanceof Element&&!n.matches('[data-next-decoration]'));
        for(const el of m.addedNodes)if(el instanceof Element){
          if(el.matches('.workspace-column__slot[data-workspace-surface]')){syncColumn(el);structure=true;}
          else if(t.closest('[data-column-instance]')&&el.matches('.presentation-host-content')){
            const slot=el.querySelector(':scope > .workspace-column__slot[data-workspace-surface]');if(slot){syncColumn(slot);structure=true;}
          }
        }
        for(const element of elements){
          const hosts=[...(element.matches(registered)?[element]:[]),...element.querySelectorAll(registered)] as HTMLElement[];
          this.structuralScan+=hosts.length;
          for(const h of hosts){
            if(h.matches('.app-modal,.theme-lab')){this.specialRoots.add(h);structure=true;continue;}
            this.changed.add(h);structure=true;
          }
        }
        // Replacement of an ink anchor still needs a writer pass even when
        // the solved surface and all color values are unchanged.
        if(elements.some(e=>e.matches('[data-next-ink]')||e.querySelector('[data-next-ink]'))){
          invalidatePart(t);structure=true;
        }
      }
      if(notify){if(structure)request();else this.scheduleControlPatch();}
    };
    this.observer=new MutationObserver(mutations=>this.acceptRecords?.(mutations,true));
    this.resourceStop=ctrl.game?.pics?.onChanged?.(pics=>{for(const id of pics)if(this.index.resources.has(id))this.resourceChanges.add(id);if(this.resourceChanges.size)request();});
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
    const restore=this.checkpoint(),doc=this.host.root.ownerDocument;
    this.unlisten();
    let recover:ReturnType<NextPipeline['suspend']>;
    try{recover=this.writer.suspend();}catch(error){restore();throw error;}
    // Legacy replaces live background nodes. Undo its synchronous writes before
    // remounting the exact previously committed plans on their original hosts.
    const journal=new MutationObserver(()=>{});
    journal.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeOldValue:true,characterData:true,characterDataOldValue:true});
    try{
      doc.documentElement.removeAttribute('data-theme-next');doc.documentElement.removeAttribute('data-editor-next-colors');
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
    this.index=new ControlIndex();this.committedRaw=undefined;this.cache.clear();this.palette=undefined;this.recipe=undefined;this.diagnostics=[];
    this.ownsCanvas=false;this.canvas=undefined;
  }
  stop(){
    const restore=this.checkpoint();this.unlisten();
    try{this.writer.reset();}catch(error){restore();throw error;}
    this.diagnostics=[];this.index=new ControlIndex();this.committedRaw=undefined;this.cache.clear();this.recipe=undefined;this.palette=undefined;
    this.host.root.ownerDocument.documentElement.removeAttribute('data-theme-next');
    this.host.root.ownerDocument.documentElement.removeAttribute('data-editor-next-colors');
    if(this.ownsCanvas)this.canvas?.remove();this.ownsCanvas=false;this.canvas=undefined;
  }
  dispose(){if(this.dead)return;if(this.active)this.stop();this.writer.dispose();this.dead=true;}
}
