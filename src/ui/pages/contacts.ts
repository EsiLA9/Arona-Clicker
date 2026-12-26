import {patchHistoricalCharacterStats} from '../components/character/character-history';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { PanelState } from '../workspace/panel-state';
import type { WorkspaceRoute,WorkspaceLocation } from '../workspace/workspace-router';
import type { ContactsWorkspaceState } from '../workspace/workspace-state';
import type { UISurfaceToken } from '../update/ui-surface';
import type { UIContext } from '../runtime/context';
import { createUIContext } from '../runtime/context';
import { nextContactBlocked,nextContactValid,nextContactStoryVisible } from '../components/character/next-contacts-page';
import { patchCharacterCultivation } from '../components/character/character-cultivation';
import { bindContactsActions,type ContactActionPort } from './contacts-actions';
import { bindGrowthActions,refreshCultivation,type GrowthActionPort } from './growth-actions';

type ContactState=Pick<PanelState,'workspace'|'workspaceNavigation'|'storyReplay'|'leftTab'|'centerTab'|'rightTab'|'selectedVariantId'|'conversationVariantId'|'storyGate'>;
type NavigationPort={
  state():ContactState;
  supersede():void;
  enter(route:WorkspaceRoute):boolean;
  replace(route:WorkspaceRoute):boolean;
};
interface ContactsPagePort extends NavigationPort {
  root:HTMLElement;
  read():RuntimeUiReadModel;
  commands:ContactActionPort['commands']&Pick<GameCommands,'cancelReplayStory'|'triggerAffectionPush'>;
  returnContext():WorkspaceLocation;
  afterMount(action:()=>void):void;
  modalOpen():boolean;
  openCharacter(id:string):boolean;
  isNextPlay():boolean;refreshNext(id:string):boolean;refreshColumn(id:string):boolean;
  disposeWorkspace():void;
  forceToBottom():void;
  refreshPanels(panels:Array<'left'|'center'|'right'>):void;
  refreshWorkspace():void;
  render():void;
}

/** Selection and conversation are distinct, both scoped to the contacts visit.
 * Only crossing a page boundary uses the application's navigation history. */
export class ContactsPageOwner {
  constructor(private readonly port:ContactsPagePort){}
  activeVariantPresentation(id:string):boolean|undefined{
    const p=this.port,w=p.state().workspace;
    if(w?.type!=='contacts')return;
    if(p.isNextPlay())return p.refreshNext(id);
    if(w.selectedVariantId===id||w.conversationVariantId===id){p.render();return true;}
  }
  refreshVisibleRow(id:string):void{
    const p=this.port,contact=[...p.root.querySelectorAll<HTMLElement>('.contact-row[data-select-variant]')].find(row=>row.dataset.selectVariant===id);
    const column=contact?.closest<HTMLElement>('[data-column-instance]')?.dataset.columnInstance;
    if(column)p.refreshColumn(column);
  }

  open(selectedVariantId?:string|null,activateStorySpace=true):ContactsWorkspaceState|undefined {
    const p=this.port;p.supersede();const state=p.state();
    const current=state.workspace?.type==='contacts'?state.workspace:undefined;
    const selected=selectedVariantId===undefined?current?.selectedVariantId??null:selectedVariantId;
    const conversation=selectedVariantId===undefined?current?.conversationVariantId??null:selectedVariantId;
    const workspace:ContactsWorkspaceState={type:'contacts',selectedVariantId:selected,conversationVariantId:conversation,
      returnContext:current?.returnContext??p.returnContext()};
    if(!(current?p.replace({kind:'contacts'}):p.enter({kind:'contacts'})))return;
    if(state.storyReplay?.completed){
      const id=state.storyReplay.replayId;state.storyReplay=undefined;
      if(id)p.afterMount(()=>p.commands.cancelReplayStory(id));
    }
    workspace.returnContext=state.workspaceNavigation?.returnTo??workspace.returnContext;
    state.workspace=workspace;state.leftTab='area';state.centerTab='chat';state.rightTab='character';
    state.selectedVariantId=selected;state.conversationVariantId=conversation;state.storyGate=null;
    if(activateStorySpace)p.afterMount(()=>{if(p.state().workspace===workspace&&workspace.conversationVariantId===conversation)p.commands.activateStorySpace(conversation);});
    return workspace;
  }
  select(variantId:string):boolean {
    const p=this.port,state=p.state();
    const workspace=state.workspace?.type==='contacts'&&!state.storyReplay?.completed?state.workspace:this.open(variantId,false);
    if(!workspace)return false;
    workspace.selectedVariantId=variantId;workspace.conversationVariantId=variantId;
    state.selectedVariantId=variantId;state.conversationVariantId=variantId;state.rightTab='character';
    p.afterMount(()=>{if(p.state().workspace===workspace&&workspace.conversationVariantId===variantId)p.commands.activateStorySpace(variantId);});
    return true;
  }
  reconcile(route:WorkspaceRoute):void {
    const p=this.port,state=p.state(),w=state.workspace;
    if(route.kind!=='contacts'||w?.type!=='contacts'||state.storyReplay?.replayId)return;
    const ctx=createUIContext(p.read());
    if(w.selectedVariantId&&!nextContactValid(ctx,w.selectedVariantId))w.selectedVariantId=state.selectedVariantId=null;
    if(w.conversationVariantId&&!nextContactValid(ctx,w.conversationVariantId)&&!nextContactStoryVisible(ctx,w.conversationVariantId)){
      w.conversationVariantId=state.conversationVariantId=null;
      p.afterMount(()=>{if(p.state().workspace===w&&w.conversationVariantId===null)p.commands.activateStorySpace(null);});
    }
  }
  /** A successful selection can trigger the ready conversation only once
   * the destination has actually mounted. Old root callbacks have no authority. */
  private deliverSelection(variantId:string,activate:boolean):void {
    const p=this.port,workspace=p.state().workspace;
    p.afterMount(()=>{
      const state=p.state();
      if(state.workspace!==workspace||state.conversationVariantId!==variantId)return;
      if(activate)p.commands.activateStorySpace(variantId);
      const game=p.read();
      if(!game.rosterSystem.isOwned(game.state,variantId)||game.getStoryView(variantId)||game.story.readyStepCount(variantId)<=0)return;
      p.commands.triggerAffectionPush(variantId);
    });
  }
  actions():ContactActionPort {
    const p=this.port;
    return {root:p.root,state:{
      get leftTab(){return p.state().leftTab;},set leftTab(v){p.state().leftTab=v;},
      get centerTab(){return p.state().centerTab;},set centerTab(v){p.state().centerTab=v;},
      get rightTab(){return p.state().rightTab;},set rightTab(v){p.state().rightTab=v;},
      get conversationVariantId(){return p.state().conversationVariantId;},set conversationVariantId(v){p.state().conversationVariantId=v;},
      get selectedVariantId(){return p.state().selectedVariantId;},set selectedVariantId(v){p.state().selectedVariantId=v;},
      get storyGate(){return p.state().storyGate;},set storyGate(v){p.state().storyGate=v;},
      get workspace(){const w=p.state().workspace;return w?.type==='contacts'||w?.type==='story'?w:w?{type:w.type}:undefined;},
    },commands:p.commands,modalOpen:p.modalOpen,valid:id=>nextContactValid(createUIContext(p.read()),id),
      blocked:()=>!!nextContactBlocked(createUIContext(p.read()),p.state()),deliverSelection:(id,activate)=>this.deliverSelection(id,activate),
      selectContactsVariant:id=>this.select(id),openCharacterWorkspace:p.openCharacter,disposeWorkspace:p.disposeWorkspace,
      forceToBottom:p.forceToBottom,refreshPanels:p.refreshPanels,refreshWorkspace:p.refreshWorkspace,render:p.render};
  }
  bind(root:ParentNode):void{bindContactsActions(this.actions(),root);}
}

interface CharacterPagePort extends NavigationPort {
  render():void;
  root:HTMLElement;
  read():RuntimeUiReadModel;
  commands:GrowthActionPort['commands'];
  surface():UISurfaceToken;
  current(token:UISurfaceToken):boolean;
  toast:GrowthActionPort['toast'];
  isNextPlay():boolean;
  openConversation(id:string):void;
  refreshNext(id:string):boolean;
  visibleCharacterColumns():Array<{id:string;root:HTMLElement}>;
  refreshColumns(entries:Array<{id:string;root:HTMLElement}>):boolean;
  refreshPanels:GrowthActionPort['refreshPanels'];
}

/** Character detail is a separate service. It does not change the Contacts
 * selection/return source when ordinary training values refresh. */
export class CharacterPageOwner {
  constructor(private readonly port:CharacterPagePort){}
  activeVariantPresentation(id:string):boolean|undefined{
    const w=this.port.state().workspace;if(w?.type==='character'&&w.variantId===id){this.port.render();return true;}
  }
  refreshVisiblePresentation(id:string):void{
    const p=this.port,state=p.state();
    if(!this.refresh(id)&&state.rightTab==='character'&&state.selectedVariantId===id)p.refreshPanels(['right']);
  }

  open(variantId:string):boolean {
    const p=this.port;p.supersede();const state=p.state(),current=state.workspace;
    const returnContext=current?.type==='character'?current.returnContext:{
      leftTab:state.leftTab,centerTab:state.centerTab,rightTab:state.rightTab,
      selectedVariantId:state.selectedVariantId,conversationVariantId:state.conversationVariantId,
    };
    const route={kind:'character',variantId} as const;
    if(!(current?.type==='character'?p.replace(route):p.enter(route)))return false;
    state.workspace={type:'character',variantId,conversationVariantId:variantId,returnContext:state.workspaceNavigation?.returnTo??returnContext, ...(current?.type==='contacts'&&p.isNextPlay()?{mode:'training' as const}:{})};
    state.selectedVariantId=variantId;state.conversationVariantId=variantId;return true;
  }
  private nextContacts():boolean{return this.port.isNextPlay()&&this.port.state().workspace?.type==='contacts';}
  refresh(id:string):boolean {
    if(this.nextContacts()||this.port.root.querySelector<HTMLElement>('[data-next-training-page]')?.dataset.characterVariant===id)return this.port.refreshNext(id);
    const entries=this.port.visibleCharacterColumns().filter(({root})=>root.dataset.columnBinding===id&&!!root.querySelector('[data-character-owner]'));
    return entries.length>0&&this.port.refreshColumns(entries);
  }
  private actions():GrowthActionPort {
    const p=this.port;
    return {root:p.root,selectedVariant:()=>p.state().selectedVariantId,isNextContacts:()=>this.nextContacts(),
      cultivation:id=>p.read().rosterSystem.cultivationOf(p.read().state,id),
      level:id=>p.read().rosterSystem.getOwned(p.read().state,id)?.level??0,
      affection:id=>p.read().rosterSystem.affectionLevelOf(p.read().state,id),
      patchCultivation:(host,id,view)=>patchCharacterCultivation(createUIContext(p.read()),host,id,view),
      labels:()=>({nameOf:createUIContext(p.read()).nameOf}),commands:p.commands,
      surface:p.surface,isCurrent:p.current,toast:p.toast,refreshCharacterColumns:id=>this.refresh(id),refreshPanels:p.refreshPanels};
  }
  private readonly trainingBindings=new WeakSet<HTMLElement>();
  bind(root:ParentNode):void{
    bindGrowthActions(this.actions(),root);
    root.querySelectorAll<HTMLButtonElement>('[data-training-history-toggle]').forEach(button=>{
      if(this.trainingBindings.has(button))return;
      this.trainingBindings.add(button);
      button.addEventListener('click',()=>{
        const page=button.closest<HTMLElement>('[data-next-training-page]');
        const id=page?.dataset.characterVariant;
        if(!page||!id)return;
        const open=button.getAttribute('aria-pressed')!=='true';
        if(open){
          const game=this.port.read(), stats=game.statsService.characterStatistics('global',{kind:'variant',id});
          if(stats)patchHistoricalCharacterStats(createUIContext(game),page,stats);
        }
        button.setAttribute('aria-pressed',String(open));
        button.title=open?'返回培养':'成长历史';
        button.setAttribute('aria-label',button.title);
      });
    });
    root.querySelectorAll<HTMLElement>('[data-character-pane],[data-character-story]').forEach(button=>{
      if(this.trainingBindings.has(button))return;
      this.trainingBindings.add(button);
      button.addEventListener('click',()=>{
        const w=this.port.state().workspace,mode=button.dataset.characterPane;
        if(!button.isConnected||w?.type!=='character')return;
        if(button.hasAttribute('data-character-story')){this.port.openConversation(w.variantId);return;}
        if(mode!=='story'&&mode!=='training')return;
        w.mode=mode;this.port.render();
      });
    });
  }
  cultivationChanged(id:string):void{refreshCultivation(this.actions(),id);}
}
