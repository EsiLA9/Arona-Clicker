import type { ContentCatalogQueryPort } from '../../arona-clicker/contracts/runtime/content-catalog';
import type { StoryPackSource } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { StoryAuthoringPatch, StoryAuthoringPreview, StoryAuthoringPreviewResult, StoryAuthoringPreviewTarget, StoryPreviewDecision } from '../../arona-clicker/contracts/runtime/story-authoring';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { compileStoryAuthoring,hydrateStoryAuthoring } from './authoring-model';
import { currentAuthoringDraft,storyEntries,storyPreviewEntries,suspendedStoryDraft,type StoryDraft,type StoryEditorState } from './model';
import { previewCommand } from './document-actions';

type PreviewLaunch={patch:StoryAuthoringPatch;target:StoryAuthoringPreviewTarget;source?:StoryPackSource}
  |{copy:PackWorkingCopy;target:StoryAuthoringPreviewTarget};
type ReturnScroll=Record<'left'|'center'|'right',number>&{launchKey?:string};
type WorkingTarget={copy:PackWorkingCopy;kind:'story'|'entry';id:string};
interface WorkingPreviewLease {
  sameView():boolean;
  start(current:()=>boolean):Promise<StoryAuthoringPreviewResult>;
}

export interface StoryPreviewHost {
  state():StoryEditorState;
  historicalState():StoryEditorState|undefined;
  registry():ContentCatalogQueryPort;
  isOpen():boolean;
  writable():boolean;
  finishInput():void;
  workingTarget():WorkingTarget|undefined;
  workingEntryExists():boolean;
  prepareWorking(copy:PackWorkingCopy,target:StoryAuthoringPreviewTarget):WorkingPreviewLease|undefined;
  prototypeSource(draft:StoryDraft):StoryPackSource|undefined;
  packSource(id:string):StoryPackSource|undefined;
  runningPackId(mod:string):string|undefined;
  startPrototype(patch:StoryAuthoringPatch,target:StoryAuthoringPreviewTarget,source?:StoryPackSource):StoryAuthoringPreviewResult;
  closeEditorSurfaces():void;
  captureScroll():Record<'left'|'center'|'right',number>;
  restoreReturn(scroll:ReturnScroll):void;
  visual(): 'next'|'legacy';
  refresh():void;
}

/** Owns the isolated reader and its pending request, timer, publication and release.
 * The active author document only receives a detached view; no formal game write API exists here. */
export class StoryPreviewSession {
  private preview?:StoryAuthoringPreview;
  private launch?:PreviewLaunch;
  private pending?:symbol;
  private timer?:ReturnType<typeof setInterval>;
  private signature='';
  private returnScroll?:ReturnScroll;
  constructor(private readonly host:StoryPreviewHost){}
  get active():boolean{return !!this.preview;}

  close():void{
    if(this.timer)clearInterval(this.timer);
    this.timer=undefined;
    const previous=this.preview;
    this.preview=undefined;this.launch=undefined;this.pending=undefined;this.signature='';
    this.host.state().preview=undefined;
    previous?.close();
  }
  discardReturn():void{this.returnScroll=undefined;}
  restoreReturn():void{
    if(this.host.state().preview||!this.returnScroll)return;
    const scroll=this.returnScroll;this.returnScroll=undefined;
    this.host.restoreReturn(scroll);
  }
  execute(action:'preview'|'close-preview',trigger:HTMLElement):void{
    const host=this.host,state=host.state();
    if(!host.isOpen())return;
    if(action==='close-preview'){
      if(state.preview||this.pending)this.close();
    }else{
      const view=host.historicalState()??state,working=host.workingTarget();
      const entry=view.target?.kind==='entry'&&(host.workingEntryExists()||storyEntries(view,host.registry().storyEntries).has(view.target.id));
      const status=previewCommand(view,entry,Boolean(working));
      if(!status.visible||status.disabledReason||this.active)return;
      this.run(trigger);
    }
    host.refresh();
  }
  private run(trigger:HTMLElement):void{
    if(this.preview||this.pending)return;
    const host=this.host,state=host.state(),draft=currentAuthoringDraft(state);
    if(host.writable())host.finishInput();
    state.error=null;
    const working=host.workingTarget();
    if(working?.kind==='entry'){void this.startWorking(working.copy,working.id,trigger);return;}
    if(working?.kind==='story'){
      const entryId=host.writable()&&draft?storyPreviewEntries(state,draft,host.registry().storyEntries).entryId:undefined;
      void this.startWorking(working.copy,entryId||{storyId:working.id},trigger);return;
    }
    if(!draft||!host.writable())return;
    hydrateStoryAuthoring(draft,host.registry());
    const compiled=compileStoryAuthoring(state.suspendedDraftId?{...state,drafts:[draft]}:state);
    if(!compiled.ok){state.error=compiled.message;return;}
    const entryId=state.target?.kind==='entry'?state.target.id:storyPreviewEntries(state,draft,host.registry().storyEntries).entryId;
    const selection=state.sourceSelection,suspended=suspendedStoryDraft(state);
    const source=suspended?host.prototypeSource(suspended)
      :selection?.startsWith('pack:')?host.packSource(selection.slice(5))
        :selection?.startsWith('draft:')?draft.packSource:undefined;
    if(selection?.startsWith('pack:')&&!source||draft.packSource&&host.runningPackId(draft.packSource.modName)!==draft.packSource.packRecordId){
      state.error='试播来源当前未载入，请先在数据包管理中应用所需版本。';return;
    }
    this.startPrototype(compiled.patch,entryId||{storyId:draft.document.id},trigger,source);
  }
  private startPrototype(patch:StoryAuthoringPatch,target:StoryAuthoringPreviewTarget,trigger?:HTMLElement,source?:StoryPackSource):void{
    const state=this.host.state(),targetKey=JSON.stringify(state.target),sourceSelection=state.sourceSelection;
    let result:StoryAuthoringPreviewResult;
    try{result=this.host.startPrototype(patch,target,source);}
    catch(error){result={ok:false,message:error instanceof Error?error.message:String(error)};}
    if(!this.host.isOpen()||this.host.state()!==state||JSON.stringify(state.target)!==targetKey||state.sourceSelection!==sourceSelection){
      if(result.ok)result.preview.close();
      return;
    }
    this.show(result,{patch,target,source},trigger);
  }
  private async startWorking(copy:PackWorkingCopy,target:StoryAuthoringPreviewTarget,trigger?:HTMLElement):Promise<void>{
    if(this.pending)return;
    const lease=this.host.prepareWorking(copy,target);
    if(!lease)return;
    const launch={copy,target},pending=this.pending=Symbol();
    // New edits to the same source need not invalidate the frozen candidate;
    // switching document/version/session must revoke publication.
    const current=()=>lease.sameView()&&(this.pending===pending||this.launch===launch);
    let result:StoryAuthoringPreviewResult;
    try{result=await lease.start(current);}
    catch(error){result={ok:false,message:error instanceof Error?error.message:String(error)};}
    if(this.pending!==pending){if(result.ok)result.preview.close();return;}
    this.pending=undefined;
    if(!lease.sameView()){if(result.ok)result.preview.close();return;}
    this.show(result,launch,trigger);
    this.host.refresh();
  }
  private show(result:StoryAuthoringPreviewResult,launch:PreviewLaunch,trigger?:HTMLElement):void{
    if(!result.ok){
      if(this.preview)this.update(result.message);
      else this.host.state().error=result.message;
      return;
    }
    try{
      this.close();
      if(trigger){
        this.host.closeEditorSurfaces();
        this.returnScroll={...this.host.captureScroll(),launchKey:trigger.dataset.editorKey};
      }
    }catch(error){
      result.preview.close();
      this.host.state().error=error instanceof Error?error.message:String(error);
      this.host.refresh();
      return;
    }
    if(!this.host.isOpen()){result.preview.close();return;}
    this.launch=launch;this.preview=result.preview;
    this.update(result.preparationNotice);
    if(this.preview===result.preview)this.timer=setInterval(()=>this.update(),200);
  }
  private update(error=this.host.state().preview?.error):void{
    const preview=this.preview;
    if(!preview)return;
    if(!this.host.isOpen()){this.close();return;}
    const state=this.host.state(),playback=preview.getView(),story=preview.getStory(),projection=preview.getProjection(this.host.visual());
    const decisions=preview.getDecisions(),send=preview.getSendState();
    const signature=JSON.stringify([playback?.replayId,playback?.revision,playback?.phase,playback?.banner?.title,story,projection,send,
      decisions.pending?.id,decisions.history.length,decisions.route.length,decisions.message,error]);
    if(signature===this.signature)return;
    const previous=state.preview,sameCheck=previous?.decisions.pending?.id===decisions.pending?.id;
    this.signature=signature;
    state.preview={playback,story,projection,decisions,send,error,...(sameCheck?{selections:previous?.selections,collapsedCheck:previous?.collapsedCheck}:{})};
    this.host.refresh();
  }
  decide(id:string,selections:Readonly<Record<string,StoryPreviewDecision>>):void{
    const result=this.preview?.decide(id,selections);
    if(result)this.update(result.message);
  }
  advance(option?:string,token?:string):void{
    const result=this.preview?.advance(option,token);
    if(result)this.update(result.message);
  }
  restart():void{
    const launch=this.launch;
    if(launch&&'copy' in launch)void this.startWorking(launch.copy,launch.target);
    else if(launch)this.startPrototype(launch.patch,launch.target,undefined,launch.source);
  }
}
