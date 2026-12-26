import { openUserThemeEditor as openUserThemeEditorImpl } from "../controller/user-theme-dialog";
import { syncEditorThemeControls } from "../controller/editor-theme-controls";
import { resolveAppRoute } from "../workspace/app-route";
import { type NextGamePageScope } from "../workspace/next-page-host";
import { currentStoryPresentation } from "../workspace/story-presentation-session";
import { NextThemeSession, type NextThemeSessionHost } from "../controller/next-theme-session";
import type { Recipe, Slot } from "../../engine/theme-next";
import { ThemeTool } from "../controller/theme-lab";
import { withRecipePalette } from "../controller/theme-lab-draft";
import { gamePageKey } from "../workspace/game-page-policy";
import { readGamePagePreference, rememberGamePagePreference } from "../workspace/game-page-preference";
import { NextPagePortals, applyMountedPageAppearance } from "../workspace/next-page-appearance";
import { css } from "../../engine/theme-next/color";
import { createNextUIContext, createUIContext } from "../runtime/context";
import { type ThemeProjectionHost, refreshPresentationHostElements, applyTheme as applyThemeImpl, createLegacyUIContext, createThemedUIContext, publishLegacyTheme, restoreThemeFloat as restoreThemeFloatImpl, syncRuntimeTheme as syncRuntimeThemeImpl, uiTheme } from "../controller/controller-theme";
import { type ThemeActionHost } from "../controller/controller-actions-theme";
import { isReplayPresentationActive } from "../workspace/foreground-interaction";
import { getSpotReveal } from "../components/tooltip/tooltip";

import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { PanelState } from './panel-state';
import type { NextPageHost } from './next-page-host';
import type { SelectorPage } from '../navigation/selector-page';
import type { GamePageResolution,GamePagePreference } from './game-page-contracts';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import type { UserThemeDialogHost } from '../controller/user-theme-dialog';
import type { UIContext } from '../runtime/context';
const editorColorKey='acprogram.editor-color-pipeline.v1';
function readEditorColorPreference(){try{return localStorage.getItem(editorColorKey)!=='legacy';}catch{return true;}}
function rememberEditorColorPreference(next:boolean){try{localStorage.setItem(editorColorKey,next?'next':'legacy');}catch{/* session preference remains usable */}}

interface AppearancePort{
  root:HTMLElement;game:RuntimeUiReadModel;panelState:PanelState;pageHost:NextPageHost;
  selectorPage:Pick<SelectorPage,'currentTheme'|'currentNextContext'|'requestThemeRecipe'|'currentKind'|'selectedNode'|'previewedInitId'|'repaintTheme'|'refreshTopbarPresentation'>;
  commands:ThemeProjectionHost['commands']&ThemeActionHost['commands']&UserThemeDialogHost['commands'];
  modal:ModalManager;toast:ToastService;activeEditorTheme():EditorWorkspaceTheme|undefined;
  previewProjection():ReturnType<ThemeProjectionHost['previewProjection']>;contentRevision():number|undefined;
  alive():boolean;packInteractionBlocked():boolean;motionPending():boolean;cancelMotion():void;beforeClassic():void;
  resolvePage(preference?:GamePagePreference):GamePageResolution;renderApp():void;render():void;scheduleRender():void;
  renderInitSelect():void;renderGlobalEnhancementSelect():void;
  withThemeStyles(trigger:Element,open:()=>void):void;countTheme():void;ownsAction(element:Element):boolean;
}

/** Owns player/editor color preference, current contextual appearance, floating palette, theme editor and scoped portal paint. */
export class AppearanceRuntime{
  constructor(private readonly port:AppearancePort){}
  private get game(){return this.port.game;}
  private get root(){return this.port.root;}
  private get panelState(){return this.port.panelState;}
  private get pageHost(){return this.port.pageHost;}
  private get selectorPage(){return this.port.selectorPage;}
  private get commands(){return this.port.commands;}
  private get modal(){return this.port.modal;}
  private get toast(){return this.port.toast;}
  private get mountedSelector(){return this.pageHost.selector;}
  private get gamePageRenderer(){return this.pageHost.renderer;}
  private activeEditorTheme(){return this.port.activeEditorTheme();}
  toggleThemeFloat(open?:false):void{this.themeFloatOpen=open??!this.themeFloatOpen;this.restoreThemeFloat();if(this.mountedSelector)this.selectorPage.refreshTopbarPresentation();else refreshPresentationHostElements(this.themeProjectionHost(),['header.button']);}
themeFloatOpen = false;

themeFloatPos: { x: number; y: number } | null = null;

serviceThemeOverride: ReturnType<SelectorPage['currentTheme']> = undefined;

 createPanelUIContext(page?:GamePageResolution, editorNext=this.nextTheme, nextScope?:NextGamePageScope) {
    const displayRoute=page?.route??this.port.resolvePage().route;
    const displaysStory=displayRoute.kind==='game'||displayRoute.kind==='area'||displayRoute.kind==='contacts'||displayRoute.kind==='story';
    const context = isReplayPresentationActive(this.panelState) && displaysStory ? (page?.renderer==='next'?currentStoryPresentation(this.game,this.panelState).context:this.panelState.storyReplay?.context) : undefined;
    const area = context?.type === 'area' ? this.game.registry.areas.get(context.areaId) : undefined;
    const view=area ? { currentAreaId: area.id, activeInit: area.initId } : undefined;
    if(page?.renderer==='next')return this.createNextGamePageContext(undefined,view,nextScope);
    if(page && !editorNext)return createLegacyUIContext(this.themeProjectionHost(),undefined,view);
    if(page && editorNext)return this.themeSession.context(undefined,undefined,view);
    return createThemedUIContext(this.themeProjectionHost(),undefined,view);
  }

 restoreThemeFloat(): void {
    restoreThemeFloatImpl(this.themeProjectionHost());
  }

 applyTheme(syncRuntime = true): void {
    this.port.countTheme();
    applyThemeImpl(this.themeProjectionHost(), syncRuntime);
  }

 syncRuntimeTheme(forceLegacy=false): void {
    syncRuntimeThemeImpl(this.themeProjectionHost(),forceLegacy);
  }

themeActionHost():ThemeActionHost {
    return {
      root:this.root,ownsAction:element=>this.port.ownsAction(element),
      commands:{
        activateTheme:group=>this.commands.activateTheme(group),
        activateCustomTheme:id=>this.commands.activateCustomTheme(id),
        setEntityThemeSlot:(key,slot)=>this.commands.setEntityThemeSlot(key,slot),
      },
      toast:{show:(text,level)=>this.toast.show(text,level)},
      openLab:()=>this.openThemeLab(),
      requestUserTheme:trigger=>this.port.withThemeStyles(trigger,()=>this.openUserThemeEditor()),
      applyEditorTheme:intent=>this.activeEditorTheme()?.applyEditorTheme(intent),
      refreshTheme:()=>this.refreshTheme(),
      clearServiceTheme:()=>{this.serviceThemeOverride=undefined;},
      scheduleRender:()=>this.port.scheduleRender(),
    };
  }

openUserThemeEditor():void {
    const owner=this;
    openUserThemeEditorImpl({
      root:this.root,
      modal:{open:options=>this.modal.open(options),close:()=>this.modal.close(),owns:node=>this.modal.owns(node),
        include:(panel,surface)=>this.modal.include(panel,surface),isTop:(panel,event)=>this.modal.isTop(panel,event)},
      commands:{applyUserTheme:(id,draft)=>this.commands.applyUserTheme(id,draft),beginUserThemeEdit:palette=>this.commands.beginUserThemeEdit(palette),
        discardUserThemeEdit:id=>this.commands.discardUserThemeEdit(id),setUserThemePreview:draft=>this.commands.setUserThemePreview(draft)},
      toast:{show:(text,level)=>this.toast.show(text,level)},activeEditorTheme:()=>this.activeEditorTheme(),
      context:()=>this.nextTheme?createThemedUIContext(this.themeProjectionHost()):createUIContext(this.game),
      themedContext:()=>createThemedUIContext(this.themeProjectionHost()),nextPageContext:()=>this.createNextGamePageContext(),
      get nextTheme(){return owner.nextTheme;},get gamePageRenderer(){return owner.gamePageRenderer;},
      get themeFloatOpen(){return owner.themeFloatOpen;},retainThemeFloat:()=>{this.themeFloatOpen=true;},
      legacyTheme:()=>uiTheme(this.themeProjectionHost()),selectorBaseTheme:()=>this.game.colorSystem.selectorBaseTheme(),
      clearServiceTheme:()=>{this.serviceThemeOverride=undefined;},capability:()=>this.game.userThemeService.capability(),
      pics:this.game.pics,refreshHosts:ids=>refreshPresentationHostElements(this.themeProjectionHost(),ids),
      refreshTheme:()=>this.refreshTheme(),render:()=>this.port.render(),
    });
  }

gamePagePreference:GamePagePreference=readGamePagePreference();

 editorNextPreference=readEditorColorPreference();

get preferredNextTheme():boolean{return this.activeEditorTheme()?this.editorNextPreference:this.gamePagePreference==='next';}

createNextGamePageContext(selector?:UIContext['selectorThemePolicy'],view?:Parameters<typeof createUIContext>[4],scope=this.pageHost.scope):UIContext{
    if(!scope&&this.mountedSelector?.renderer==='next')return this.selectorPage.currentNextContext();
    const route=resolveAppRoute(this.panelState);
    const displaysStory=route.kind==='game'||route.kind==='area'||route.kind==='contacts'||route.kind==='story';
    const session=displaysStory&&this.panelState.storyReplay?currentStoryPresentation(this.game,this.panelState):undefined;
    const scene=session?.context?.type==='area'&&!this.panelState.storyReplay?.completed?this.game.registry.areas.get(session.context.areaId):undefined;
    const display=scene?{currentAreaId:scene.id,activeInit:scene.initId}:undefined;
    return createNextUIContext(this.game,withRecipePalette(this.themeSession.raw(undefined,true),scope?.palette),selector,view??display,scope?.recipe,scope?.cache);
  }

 reflectGamePageMode():void{
    if(this.root.dataset.gamePageRenderer!==this.gamePageRenderer)this.root.dataset.gamePageRenderer=this.gamePageRenderer;
    if(this.root.dataset.gamePagePreference!==this.gamePagePreference)this.root.dataset.gamePagePreference=this.gamePagePreference;
    const editor=Boolean(this.activeEditorTheme()), show=this.gamePageRenderer==='legacy'&&this.gamePagePreference==='next'&&!editor;
    const existing=this.root.querySelector('[data-game-page-fallback]');
    if(!show)existing?.remove();
    else if(!existing){
      const bar=this.root.querySelector('.topbar-right');
      if(bar){const label=this.root.ownerDocument.createElement('small');label.className='game-page-fallback';label.dataset.gamePageFallback='';label.textContent='Legacy · 当前内容仍用旧界面';bar.prepend(label);}
    }
  }

readonly pagePortals=new NextPagePortals({
    owns:target=>this.modal.owns(target),close:()=>this.modal.close(),
    presentationOpener:target=>this.modal.presentationOpener(target),
  },id=>{
    const spot=this.game.world.spots.get(id);
    return !!spot&&spot.areaId===this.game.getView().currentAreaId&&getSpotReveal(createUIContext(this.game),spot).stage!=='invisible';
  });

applyMountedNextPageTheme(context?:UIContext):void{
    if(this.mountedSelector?.renderer==='next'){this.selectorPage.repaintTheme();return;}
    applyMountedPageAppearance({
      scope:this.pageHost.scope,root:this.root,next:this.gamePageRenderer==='next',screenPending:Boolean(this.port.motionPending()),
      context:()=>this.createNextGamePageContext(),model:ctx=>this.pageHost.page?.renderer==='next'?this.pageHost.page.implementation.visualModel?.(ctx,this.panelState):undefined,
      paintPortal:(scope,ctx)=>this.pagePortals.paint(scope,ctx),publish:(ctx,root)=>this.publishMountedNextTheme(ctx,root),
    },context);
  }

 publishMountedNextTheme(ctx:UIContext,page:HTMLElement):void{
    this.themeSource='Next · '+(page.querySelector('h1')?.textContent??'游戏页面');
    this.themeTool.publish(true,this.themeSource,css(ctx.next!.root.roles.primary.value),this.themeSession.raw(undefined,true),[],true);
  }

gamePagePortalDecorator(owner?:{kind:'spot';id:string;opener?:HTMLElement}):((panel:HTMLElement)=>void)|undefined{
    const scope=this.pageHost.scope,page=this.pageHost.page;
    if(!scope||page?.renderer!=='next')return;
    return this.pagePortals.decorator(scope,owner,{
      isCurrent:root=>this.pageHost.isCurrent(scope,root)&&this.root.contains(root),
      context:()=>this.createNextGamePageContext(),pageKey:()=>gamePageKey(this.pageHost.page?.route??page.route),
    });
  }

themeProjectionHost():ThemeProjectionHost {
    const owner=this;
    return {
      root:this.root,game:this.game,
      commands:{activateStoryPresentation:channel=>this.commands.activateStoryPresentation(channel),
        syncSelectedTheme:(state,available,variant)=>this.commands.syncSelectedTheme(state,available,variant)},
      get panelState(){const {storyReplay,conversationVariantId,workspace}=owner.panelState;return {storyReplay,conversationVariantId,workspace};},
      get nextTheme(){return owner.nextTheme;},get gamePageRenderer(){return owner.gamePageRenderer;},
      get preferredNextTheme(){return owner.preferredNextTheme;},
      get themeFloatOpen(){return owner.themeFloatOpen;},get themeFloatPos(){return owner.themeFloatPos;},
      get serviceThemeOverride(){return owner.serviceThemeOverride;},
      activeEditorTheme:()=>this.activeEditorTheme(),
      applyMountedNextPageTheme:()=>this.applyMountedNextPageTheme(),
      createNextGamePageContext:(...args)=>this.createNextGamePageContext(...args),
      themeSession:{refresh:()=>this.themeSession.refresh(),context:(selector,...args)=>this.themeSession.context(selector,...args),readScene:()=>this.themeSession.readScene()},
      themeTool:{publish:(...args)=>this.themeTool.publish(...args)},
      setThemeSource:value=>{this.themeSource=value;},
      previewProjection:()=>this.port.previewProjection(),
    };
  }

openThemeLab():void{
    this.themeTool.open({
      sceneWorld:()=>this.game.world,
      selectSceneTheme:(display,selection)=>this.game.colorSystem.selectThemeInput(display,selection),
      requestThemePipeline:next=>this.requestThemePipeline(next),
      requestThemeRecipe:(recipe,palette)=>this.requestThemeRecipe(recipe,palette),
    });
  }

readonly themeTool = new ThemeTool();

requestThemePipeline(next: boolean): void {
    if(!this.port.alive()||this.port.packInteractionBlocked())throw Error('当前无法切换管线');
    this.port.cancelMotion();
    if(this.activeEditorTheme()){
      if(this.nextTheme===next)return;
      if(next){this.themeSession.refresh();this.nextTheme=true;this.editorNextPreference=true;}
      else{
        this.nextTheme=false;this.editorNextPreference=false;
        try{this.themeSession.handToLegacy(()=>this.applyTheme());}
        catch(error){this.nextTheme=true;this.editorNextPreference=true;throw error;}
      }
      rememberEditorColorPreference(this.editorNextPreference);
      return;
    }
    const previous=this.gamePagePreference, preference=next?'next':'legacy';
    if(previous===preference)return;
    if(!next)this.port.beforeClassic();
    this.gamePagePreference=preference;
    const state=this.port.panelState,previousTabs={centerTab:state.centerTab,rightTab:state.rightTab};
    // An explicit Legacy tools row has no equivalent page in Next. Re-enter
    // the corresponding common panel instead of getting stuck in fallback.
    const route=resolveAppRoute(state);
    if(next&&(route.kind==='game'||route.kind==='area')&&!state.workspace&&!state.conversationVariantId){
      state.centerTab='chat';
      if(state.rightTab==='other')state.rightTab='enh';
      else if(state.rightTab==='character')state.rightTab='spot';
    }
    const selector=!!this.mountedSelector;
    const page=this.port.resolvePage(preference);
    try{
      if(selector){if(this.selectorPage.currentKind==='global-enh')this.port.renderGlobalEnhancementSelect();else this.port.renderInitSelect();}
      else if(page.renderer==='legacy'&&this.gamePageRenderer==='legacy'){
        this.reflectGamePageMode();
        publishLegacyTheme(this.themeProjectionHost(),selector?this.selectorPage.currentTheme()??uiTheme(this.themeProjectionHost()):uiTheme(this.themeProjectionHost()));
      }else this.port.renderApp();
    }catch(error){this.gamePagePreference=previous;Object.assign(state,previousTabs);this.reflectGamePageMode();throw error;}
    if(!rememberGamePagePreference(preference))this.toast.show('当前界面已切换，但浏览器未能记住此偏好。','info');
  }

requestThemeRecipe(recipe?: Recipe, palette?:readonly Slot[]):void {
    if(!this.port.alive()){if(recipe)throw Error('当前页面已关闭');return;}
    if(this.mountedSelector?.renderer==='next'){this.selectorPage.requestThemeRecipe(recipe,palette);return;}
    if(this.pageHost.scope&&this.gamePageRenderer==='next'){
      const scope=this.pageHost.scope, previous=[scope.recipe,scope.palette] as const;
      scope.recipe=recipe;scope.palette=palette;
      try{this.applyMountedNextPageTheme();}catch(error){[scope.recipe,scope.palette]=previous;throw error;}
      return;
    }
    if(!this.nextTheme){if(recipe)throw Error('当前页面不使用 Next 配色');return;}
    this.themeSession.setRecipe(recipe,palette);
  }

nextTheme = false;

private nextThemeHost():NextThemeSessionHost {
    const owner=this;
    return {
      get root(){return owner.root;},get game(){return owner.game;},
      currentScene:includeReplay=>({
        owner:this.panelState.conversationVariantId??null,
        contactVariantId:this.panelState.workspace?.type==='contacts'?this.panelState.workspace.conversationVariantId:
          this.panelState.workspace?.type==='character'&&this.panelState.workspace.mode==='training'?this.panelState.workspace.variantId:undefined,
        replay:includeReplay&&isReplayPresentationActive(this.panelState)?currentStoryPresentation(this.game,this.panelState):undefined,
      }),
      editorInput:()=>{
        const editor=this.activeEditorTheme();
        return editor?{revision:editor.revision,override:{sourceKind:'editor',sourceId:'editor:'+editor.selection,
          theme:editor.rawTheme(),group:editor.rawPreviewGroup(),...editor.rawOptions()}}:undefined;
      },
      selector:()=>({kind:this.selectorPage.currentKind,id:this.selectorPage.previewedInitId??this.selectorPage.selectedNode?.entityId??undefined,
        resumed:!this.selectorPage.previewedInitId&&Boolean(this.game.state.activeInit),sceneOnly:!!this.selectorPage.previewedInitId}),
      isSelectorMounted:()=>Boolean(this.mountedSelector),
      hasEditorTheme:()=>Boolean(this.activeEditorTheme()),nextActive:()=>this.nextTheme,
      contentRevision:()=>this.port.contentRevision(),
      previewInput:()=>this.port.previewProjection()?.themeInput,
      syncEditorControls:()=>syncEditorThemeControls(this.root,this.activeEditorTheme()?.controlSelection),
      modal:{owns:target=>this.modal.owns(target),presentationOpener:target=>this.modal.presentationOpener(target),
        closeIfOriginLost:()=>this.modal.closeIfOriginLost()},
      tool:{panel:()=>this.themeTool.panel,checkpoint:()=>this.themeTool.checkpoint(),
        publish:(next,source,primary,input,diagnostics)=>this.themeTool.publish(next,source,primary,input,diagnostics)},
      getSource:()=>this.themeSource,setSource:source=>{this.themeSource=source;},
      reportError:message=>this.toast.show(message,'error'),
    };
  }

readonly themeSession = new NextThemeSession(this.nextThemeHost());

themeSource = '';

refreshTheme(): void { this.applyTheme(); }
}
