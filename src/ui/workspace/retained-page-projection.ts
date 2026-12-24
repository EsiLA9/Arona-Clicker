import type { UIContext } from '../runtime/context-contracts';
import type { PanelState } from './panel-state';
import type { GamePageResolution, NextPagePart, NextPageRefresh } from './game-page-contracts';
import type { NextPageHost, NextGamePageScope } from './next-page-host';
import type { NextPlayScene } from './next-play-scene-contract';
import { compareNextPlayScenes, captureNextPlayScrolls, restoreNextPlayScrolls } from './next-play-scene';
import { gamePageKey, isNextPlayPage } from './game-page-policy';

/** A retained render uses the existing mounted scope. The application supplies
 * settled facts and specific lifecycle operations; no controller or second host. */
export interface PageProjectionPorts {
  readonly state:PanelState;
  resolvePage():GamePageResolution;
  matches(page:GamePageResolution):boolean;
  screenPending():boolean;
  modalOpen():boolean;
  alive():boolean;
  sceneFor(page:GamePageResolution,owner:string):NextPlayScene;
  scheduleRender():void;
  syncStory():void;
  refreshChat():void;
  captureChat(root:HTMLElement):void;
  releaseChat(root:HTMLElement):void;
  restoreChat(root:HTMLElement):void;
  observeChat(root:HTMLElement):void;
  closePortal(scope:NextGamePageScope):void;
  retirePreview():void;
  context():UIContext;
  preparePageState(page:GamePageResolution,reason?:NextPageRefresh['reason']):void;
  beforeRemove(node:HTMLElement):void;
  bindRegion(node:HTMLElement):void;
  reconcilePortal(scope:NextGamePageScope):void;
  publishTheme(ctx:UIContext,root:HTMLElement):void;
  recordMount():void;
  syncSurface():void;
  retainAnchors():void;
}

export function refreshMountedPage(host:NextPageHost,ports:PageProjectionPorts,ctx?:UIContext,parts?:readonly NextPagePart[],factsOnly=false,targetVariantId?:string,reason?:NextPageRefresh['reason']):boolean {
    const scope=host.scope,page=ports.resolvePage();
    if(page.renderer!=='next'||!scope?.root||!page.implementation.refresh||!ports.matches(page))return false;
    const play=isNextPlayPage(page);
    if(ports.screenPending()||play&&scope.nativeScenePending&&!scope.motion?.updating)return true;
    // A newer projection supersedes a still-uncommitted appearance-only frame.
    if(play&&scope.nativeAppearancePending&&!scope.motion?.updating)scope.motion?.cancel();
    try{
      if(play&&scope.scene&&scope.motion&&!scope.motion.updating&&!ports.modalOpen()){
        const previous=scope.scene;
        const target=ports.sceneFor(page,scope.ownerKey);
        const changes=compareNextPlayScenes(previous,target);
        const intent=scope.origin&&Date.now()<=scope.origin.expiresAt?scope.origin:undefined;
        const matched=intent&&(intent.kind==='travel'&&changes.areaChanged&&target.areaId===intent.areaId
          ||intent.kind==='scene'&&target.mode===intent.mode&&target.focusId===intent.focusId&&(!intent.selectedVariantId||intent.selectedVariantId===target.selectedVariantId));
        const contactsModeChange=changes.modeChanged&&(target.mode==='contacts'||previous.mode==='contacts');
        if(intent&&matched&&(changes.areaChanged||contactsModeChange)){
          scope.origin=undefined;
          scope.nativeScenePending=true;
          const liveRoot=scope.root;
          const alive=()=>ports.alive()&&host.isCurrent(scope,liveRoot);
          const valid=()=>alive()&&ports.matches(ports.resolvePage());
          const perform=()=>{
            if(!alive())return;
            scope.nativeScenePending=false;
            if(!valid()){if(ports.alive())ports.scheduleRender();return;}
            const latest=ports.resolvePage();
            if(latest.renderer!=='next'||!isNextPlayPage(latest))return;
            const actual=ports.sceneFor(latest,scope.ownerKey);
            // The captured old scene is still valid, but a newer target may
            // supersede the original navigation. Commit the latest once, without old animation.
            if(compareNextPlayScenes(target,actual).sceneChanged)scope.motion?.cancel();
            const dirty=scope.nativeChatDirty;
            scope.nativeChatDirty=false;
            try{
              const chatReplaced=actual.mode!=='area'&&(compareNextPlayScenes(previous,actual).chatChanged||previous.mode!==actual.mode||previous.areaId!==actual.areaId);
              if(dirty&&!chatReplaced)ports.syncStory();
              projectMountedPage(host,ports,scope,latest);
              if(dirty&&!chatReplaced&&actual.mode!=='area')ports.refreshChat();
            }catch(error){
              console.warn('Next Play retained refresh failed; rebuilding the current scene',error);
              host.retire();ports.scheduleRender();
            }
          };
          if(scope.motion.runWave(intent,perform,alive))return true;
          scope.nativeScenePending=false;
        }
      }
      return projectMountedPage(host,ports,scope,page,ctx,parts,factsOnly,targetVariantId,reason);
    }
    catch(error){
      if(!play)throw error;
      // A failed retained projection is no authority for the next scene. The
      // normal mount path consumes current game facts; never replay travel.
      console.warn('Next Play retained refresh failed; rebuilding the current scene',error);
      host.retire();ports.scheduleRender();
      return false;
    }
  }
function projectMountedPage(host:NextPageHost,ports:PageProjectionPorts,scope:NextGamePageScope,page:Extract<GamePageResolution,{renderer:'next'}>,ctx?:UIContext,parts?:readonly NextPagePart[],factsOnly=false,targetVariantId?:string,reason?:NextPageRefresh['reason']):boolean{
    const root=scope.root!,play=isNextPlayPage(page);
    const previous=scope.scene;
    const scene=play?ports.sceneFor(page,scope.ownerKey):undefined;
    const changes=scene?compareNextPlayScenes(previous,scene):undefined;
    const newChat=scene?.mode!=='area'&&!!(changes?.modeChanged||changes?.areaChanged||changes?.chatChanged);
    if(changes?.sceneChanged&&!scope.motion?.updating)scope.motion?.cancel();
    const intent=scope.origin&&Date.now()<=scope.origin.expiresAt?scope.origin:undefined;
    const matched=scene&&intent&&(intent.kind==='travel'&&changes?.areaChanged&&scene.areaId===intent.areaId
      ||intent.kind==='scene'&&scene.mode===intent.mode&&scene.focusId===intent.focusId&&(!intent.selectedVariantId||intent.selectedVariantId===scene.selectedVariantId));
    const origin=changes?.sceneChanged?(matched?intent:undefined):intent?.kind==='appearance'?intent:undefined;
    if(changes?.sceneChanged||!intent)scope.origin=undefined;
    if(changes?.sceneChanged&&previous){
      captureNextPlayScrolls(root,previous,scope.scrolls);
      if(previous.mode!=='area'&&(changes.modeChanged||changes.areaChanged||changes.chatChanged)){
        ports.captureChat(root);ports.releaseChat(root);
      }
      if(changes.areaChanged){
        ports.state.nextAreaEnhancementId=undefined;ports.state.nextAreaEnhancementFeedback=undefined;
        ports.closePortal(scope);
        ports.retirePreview();
        scope.recipe=undefined;scope.palette=undefined;scope.cache.clear();
        ctx=undefined;
      }
    }
    if(newChat)ports.syncStory();
    const context=ctx??ports.context();
    ports.preparePageState(page,reason);
    const model=page.implementation.refresh!(root,context,{
      state:ports.state,route:page.route,reason,parts:changes?.areaChanged||changes?.modeChanged||changes?.chatChanged||changes?.selectionChanged?undefined:changes?.focusChanged?['center','right']:parts,
      previousScene:previous,scene,includeChat:newChat,factsOnly:factsOnly&&!changes?.sceneChanged,targetVariantId:changes?.sceneChanged?undefined:targetVariantId,
      beforeRemove:node=>ports.beforeRemove(node),
      bindRegion:node=>ports.bindRegion(node),
    });
    if(scene){
      if(changes?.sceneChanged){
        restoreNextPlayScrolls(root,scene,scope.scrolls);
        if(newChat){
          ports.restoreChat(root);
          ports.observeChat(root);
        }
      }
      ports.reconcilePortal(scope);
      if(model){
        scope.sceneMotion=!!changes?.sceneChanged;
        try{scope.visual?.update(context,model,{replaceSources:!!(changes?.areaChanged||changes?.presentationChanged),immediate:changes?.sceneChanged,origin,factsOnly});scope.visualInitialized=true;}
        finally{scope.sceneMotion=false;}
      }
      if(!scope.motion?.updating&&origin&&previous&&!changes?.areaChanged&&(changes?.modeChanged||changes?.focusChanged||changes?.chatChanged||changes?.selectionChanged)){
        const detail=root.querySelector<HTMLElement>('.next-area-detail-body')??root.querySelector<HTMLElement>('.next-contact-profile')??root.querySelector<HTMLElement>('.next-area-chat-title');
        if(detail)scope.motion?.playLocal(detail);
      }
      scope.scene=scene;
      if(root.dataset.gamePageKey!==gamePageKey(page.route))root.dataset.gamePageKey=gamePageKey(page.route);
      if((!factsOnly&&(!model?.visualVariantId||scene.chatOwner===model.visualVariantId))||changes?.sceneChanged)ports.publishTheme(context,root);
    }
    if(!scene&&scope.visual){
      scope.visual.update(context,model||undefined,{factsOnly});
      scope.visualInitialized=true;
      if(!factsOnly)ports.publishTheme(context,root);
    }
    host.updatePage(page);
    ports.recordMount();
    if(changes?.sceneChanged)ports.syncSurface();
    ports.retainAnchors();
    return true;
  }
