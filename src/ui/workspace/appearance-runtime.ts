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
import { NextPagePortals, applyMountedPageAppearance } from "../workspace/next-page-appearance";
import { css } from "../../engine/theme-next/color";
import { createNextUIContext, createUIContext } from "../runtime/context";
import { type ThemeProjectionHost, refreshPresentationHostElements, createThemedUIContext, restoreThemeFloat as restoreThemeFloatImpl } from "../controller/controller-theme";
import { type ThemeActionHost } from "../controller/controller-actions-theme";
import { isReplayPresentationActive } from "../workspace/foreground-interaction";
import { getSpotReveal } from "../components/tooltip/tooltip";

import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { PanelState } from './panel-state';
import type { NextPageHost } from './next-page-host';
import type { SelectorPage } from '../navigation/selector-page';
import type { GamePageResolution } from './game-page-contracts';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import type { UserThemeDialogHost } from '../controller/user-theme-dialog';
import type { UIContext } from '../runtime/context';
interface AppearancePort{
  root:HTMLElement;game:RuntimeUiReadModel;panelState:PanelState;pageHost:NextPageHost;
  selectorPage:Pick<SelectorPage,'currentNextContext'|'requestThemeRecipe'|'currentKind'|'selectedNode'|'previewedInitId'|'repaintTheme'|'refreshTopbarPresentation'>;
  commands:ThemeProjectionHost['commands']&ThemeActionHost['commands']&UserThemeDialogHost['commands'];
  modal:ModalManager;toast:ToastService;activeEditorTheme():EditorWorkspaceTheme|undefined;
  previewProjection():ReturnType<ThemeProjectionHost['previewProjection']>;contentRevision():number|undefined;
  reportProblem?(message:string):void;
  alive():boolean;motionPending():boolean;render():void;scheduleRender():void;
  withThemeStyles(trigger:Element,open:()=>void):void;countTheme():void;ownsAction(element:Element):boolean;
}

/** Owns contextual appearance, floating palette, theme editor and scoped portal paint. */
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

 createPanelUIContext(page?:GamePageResolution, nextScope?:NextGamePageScope) {
    const displayRoute=page?.route??resolveAppRoute(this.panelState);
    const displaysStory=displayRoute.kind==='game'||displayRoute.kind==='area'||displayRoute.kind==='contacts'||displayRoute.kind==='story';
    const context = isReplayPresentationActive(this.panelState) && displaysStory ? currentStoryPresentation(this.game,this.panelState).context : undefined;
    const area = context?.type === 'area' ? this.game.registry.areas.get(context.areaId) : undefined;
    const view=area ? { currentAreaId: area.id, activeInit: area.initId } : undefined;
    if(page?.renderer==='next')return this.createNextGamePageContext(undefined,view,nextScope);
    if(page?.renderer==='editor')return this.themeSession.context(undefined,undefined,view);
    return createThemedUIContext(this.themeProjectionHost(),undefined,view);
  }

 restoreThemeFloat(): void {
    if(this.activeEditorTheme()){
      if(this.themeTool.panel&&!this.themeTool.editorMode){this.themeTool.retireGamePagePreview();this.themeTool.close();}
      const open=this.themeTool.editorMode&&this.themeTool.state.open;
      for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-editor-workspace-action="theme"]')){
        button.classList.toggle('is-active',open);
        button.dataset.themeState=open?'active':'inactive';
        button.setAttribute('aria-expanded',String(open));
      }
      return;
    }
    restoreThemeFloatImpl(this.themeProjectionHost());
  }

  toggleEditorThemeTool():void{
    if(!this.activeEditorTheme())return;
    if(this.themeTool.editorMode&&this.themeTool.state.open)this.themeTool.close();
    else this.openThemeLab();
    this.restoreThemeFloat();
  }

  closeEditorThemeTool():void {
    if(this.themeTool.editorMode)this.themeTool.close();
  }

 applyTheme(): void {
    this.port.countTheme();
    if(this.activeEditorTheme()){this.themeSession.refresh();this.restoreThemeFloat();}
    else this.applyMountedNextPageTheme();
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
      context:()=>createThemedUIContext(this.themeProjectionHost()),
      get themeFloatOpen(){return owner.themeFloatOpen;},retainThemeFloat:()=>{this.themeFloatOpen=true;},
      capability:()=>this.game.userThemeService.capability(),
      pics:this.game.pics,refreshHosts:ids=>refreshPresentationHostElements(this.themeProjectionHost(),ids),
      refreshTheme:()=>this.refreshTheme(),render:()=>this.port.render(),
    });
  }

createNextGamePageContext(selector?:UIContext['selectorThemePolicy'],view?:Parameters<typeof createUIContext>[4],scope=this.pageHost.scope):UIContext{
    if(!scope&&this.mountedSelector)return this.selectorPage.currentNextContext();
    const route=resolveAppRoute(this.panelState);
    const displaysStory=route.kind==='game'||route.kind==='area'||route.kind==='contacts'||route.kind==='story';
    const session=displaysStory&&this.panelState.storyReplay?currentStoryPresentation(this.game,this.panelState):undefined;
    const scene=session?.context?.type==='area'&&!this.panelState.storyReplay?.completed?this.game.registry.areas.get(session.context.areaId):undefined;
    const display=scene?{currentAreaId:scene.id,activeInit:scene.initId}:undefined;
    return createNextUIContext(this.game,withRecipePalette(this.themeSession.raw(undefined,true),scope?.palette),selector,view??display,scope?.recipe,scope?.cache);
  }

 reflectGamePageMode():void{
    if(this.root.dataset.gamePageRenderer!==this.gamePageRenderer)this.root.dataset.gamePageRenderer=this.gamePageRenderer;
  }

readonly pagePortals=new NextPagePortals({
    owns:target=>this.modal.owns(target),close:()=>this.modal.closeForNavigation(),
    presentationOpener:target=>this.modal.presentationOpener(target),
  },id=>{
    const spot=this.game.world.spots.get(id);
    return !!spot&&spot.areaId===this.game.getView().currentAreaId&&getSpotReveal(createUIContext(this.game),spot).stage!=='invisible';
  });

applyMountedNextPageTheme(context?:UIContext):void{
    if(this.mountedSelector){this.selectorPage.repaintTheme();return;}
    applyMountedPageAppearance({
      scope:this.pageHost.scope,root:this.root,next:this.gamePageRenderer==='next',screenPending:Boolean(this.port.motionPending()),
      context:()=>this.createNextGamePageContext(),model:ctx=>this.pageHost.page?.renderer==='next'?this.pageHost.page.implementation.visualModel?.(ctx,this.panelState):undefined,
      paintPortal:(scope,ctx)=>this.pagePortals.paint(scope,ctx),publish:(ctx,root)=>this.publishMountedNextTheme(ctx,root),
    },context);
  }

 publishMountedNextTheme(ctx:UIContext,page:HTMLElement):void{
    this.themeSource='Next · '+(page.querySelector('h1')?.textContent??'游戏页面');
    this.themeTool.publish(this.themeSource,css(ctx.next!.root.roles.primary.value),this.themeSession.raw(undefined,true),[]);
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
      get themeFloatOpen(){return owner.themeFloatOpen;},get themeFloatPos(){return owner.themeFloatPos;},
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
    const editor=this.activeEditorTheme();
    if(this.themeTool.panel&&this.themeTool.editorMode!==Boolean(editor)){
      this.themeTool.retireGamePagePreview();this.themeTool.close();
    }
    this.themeTool.open({
      editor:editor&&{
        choices:()=>[...this.game.registry.colorGroups.values()].map(group=>({id:group.id,name:group.name,
          color:this.game.colorSystem.themeSwatchColor({colorGroupId:group.id})??'#888'})),
        selection:()=>editor.controlSelection,
        select:id=>{if(this.activeEditorTheme()===editor&&editor.applyEditorTheme({kind:'color-group',groupId:id}))this.refreshTheme();},
        custom:()=>{if(this.activeEditorTheme()===editor&&editor.applyEditorTheme({kind:'custom'}))this.refreshTheme();},
        edit:()=>{
          const trigger=this.root.querySelector<HTMLElement>('[data-editor-workspace-action="theme"]');
          if(!trigger||this.activeEditorTheme()!==editor)return;
          this.themeTool.close();trigger.focus({preventScroll:true});
          this.port.withThemeStyles(trigger,()=>{if(this.activeEditorTheme()===editor)this.openUserThemeEditor();});
        },
      },
      onClose:editor?()=>this.restoreThemeFloat():undefined,
      sceneWorld:()=>this.game.world,
      selectSceneTheme:(display,selection)=>this.game.colorSystem.selectThemeInput(display,selection),
      requestThemeRecipe:(recipe,palette)=>{if(!editor||this.activeEditorTheme()===editor)this.requestThemeRecipe(recipe,palette);},
    });
  }

readonly themeTool = new ThemeTool();

requestThemeRecipe(recipe?: Recipe, palette?:readonly Slot[]):void {
    if(!this.port.alive()){if(recipe)throw Error('当前页面已关闭');return;}
    if(this.activeEditorTheme()){this.themeSession.setRecipe(recipe,palette);return;}
    if(this.mountedSelector){this.selectorPage.requestThemeRecipe(recipe,palette);return;}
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
      selector:()=>({kind:this.selectorPage.currentKind==='info'?'init':this.selectorPage.currentKind,id:this.selectorPage.previewedInitId??(this.selectorPage.currentKind==='info'?undefined:this.selectorPage.selectedNode?.entityId),
        resumed:!this.selectorPage.previewedInitId&&Boolean(this.game.state.activeInit),sceneOnly:!!this.selectorPage.previewedInitId}),
      isSelectorMounted:()=>Boolean(this.mountedSelector),
      hasEditorTheme:()=>Boolean(this.activeEditorTheme()),nextActive:()=>this.nextTheme,
      contentRevision:()=>this.port.contentRevision(),
      previewInput:()=>this.port.previewProjection()?.themeInput,
      syncEditorControls:()=>syncEditorThemeControls(this.root,this.activeEditorTheme()?.controlSelection),
      modal:{owns:target=>this.modal.owns(target),presentationOpener:target=>this.modal.presentationOpener(target),
        closeIfOriginLost:()=>this.modal.closeIfOriginLost()},
      tool:{panel:()=>this.themeTool.panel,checkpoint:()=>this.themeTool.checkpoint(),
        publish:(source,primary,input,diagnostics)=>this.themeTool.publish(source,primary,input,diagnostics)},
      getSource:()=>this.themeSource,setSource:source=>{this.themeSource=source;},
      reportError:message=>{this.port.reportProblem?.(message);this.toast.show('主题显示遇到问题，请重新打开当前界面。','error');},
    };
  }

readonly themeSession = new NextThemeSession(this.nextThemeHost());

themeSource = '';

refreshTheme(): void { this.applyTheme(); }
}
