import { bindEditorWorkspace, editorLayout, editorWorkspaceEdges, editorWorkspaceFoldedEdges, setEditorWorkspaceFolded, setEditorWorkspaceView, applyEditorWorkspaceWidths, type EditorWorkspaceBinding, type EditorWorkspaceView } from './editor-workspace';
import { editorResourceOpenRequest, type EditorResourceOpenRequest } from './editor-resource-request';

/** Mounted shell owns DOM routing and observation lifetimes. The controller
 * supplies only explicit workbench intents, never a controller reference. */
export interface WorkbenchHostPort {
  root:HTMLElement;
  reflect(shell:HTMLElement):void;
  ownsCommand(command:HTMLButtonElement):boolean;
  dispatchCommand(command:HTMLButtonElement):void;
  guardRibbon(control:HTMLElement):boolean;
  rememberFocus(frame:HTMLElement):void;
  observePack(changed:()=>void):(()=>void)|undefined;
  observeWorld(changed:()=>void):readonly (()=>void)[];
  changed(kind:'pack-status'|'content-change'):void;
  layoutBinding():Omit<EditorWorkspaceBinding,'edges'>;
  closeInstance(id:string):void;
  activateInstance(id:string, focusType?:boolean):void;
  reopenInstance?(id:string):void;
  hasPending():boolean;
  pendingAction(action:'retry-resource'|'close-resource'):void;
  locateInstance(id:string,destination:'type'|'path'):void;
  openDefinitions(record:string,table?:string,id?:string):void;
  directory(action:string):void;
  home(kind:string):void;
  review(id?:string):void;
  packRecord(id:string):void;
  tool(id:string):string|undefined;
  explorer(id:string):string|undefined;
  activateExplorer(id:string):boolean;
  restoreExplorerScroll():void;
  exit():void;
  semanticReference(encoded:string):void;
  returnLocation():void;
  duplicateOrLocate(action:'duplicate'|'locate-world'):void;
  resource(request:EditorResourceOpenRequest):void;
}

export function mountEditorWorkbench(shell:HTMLElement,host:WorkbenchHostPort,abort:AbortController):void {
  const options={signal:abort.signal};
  function own(release:(()=>void)|undefined){
    if(!release)return;
    if(abort.signal.aborted)release();else abort.signal.addEventListener('abort',release,{once:true});
  }
  try {
    host.reflect(shell);
    const guardCommand=(event:Event)=>{
      const command=event.type==='click'&&event.target instanceof Element
        ?event.target.closest<HTMLButtonElement>('button[data-editor-workspace-action="author-file-version"],button[data-authoring-action]'):null;
      if(command&&host.ownsCommand(command)){
        event.preventDefault();event.stopImmediatePropagation();host.dispatchCommand(command);return;
      }
      const control=event.target instanceof Element?event.target.closest<HTMLElement>('[data-workbench-ribbon-owner]'):null;
      if(!control||host.guardRibbon(control))return;
      event.preventDefault();event.stopImmediatePropagation();
    };
    for(const type of ['click','change'])shell.addEventListener(type,guardCommand,{capture:true,...options});
    const frame=shell.querySelector<HTMLElement>('[data-workspace-instance="editor-workbench"]');
    const rememberFocus=()=>{if(frame&&!shell.hasAttribute('data-author-file-history'))host.rememberFocus(frame);};
    for(const event of ['focusin','select','input','pointerup'])frame?.addEventListener(event,rememberFocus,options);
    own(host.observePack(()=>{if(!abort.signal.aborted)host.changed('pack-status');}));
    for(const release of host.observeWorld(()=>{if(!abort.signal.aborted)host.changed('content-change');}))own(release);
    bindEditorWorkspace(host.root,abort.signal,{edges:editorWorkspaceEdges(['left','center','right']),...host.layoutBinding()});
    const middleTab=(event:MouseEvent)=>event.button===1&&event.target instanceof Element?event.target.closest<HTMLElement>('[data-editor-tab]')?.dataset.editorTab:undefined;
    shell.addEventListener('mousedown',event=>{if(middleTab(event))event.preventDefault();},options);
    shell.addEventListener('auxclick',event=>{
      const id=middleTab(event);if(!id)return;
      event.preventDefault();event.stopPropagation();host.closeInstance(id);
    },options);
    shell.addEventListener('click',event=>{
      const element=event.target instanceof Element?event.target:null;
      const button=element?.closest<HTMLButtonElement>('[data-editor-workspace-action]')
        ?? element?.closest<HTMLElement>('[data-editor-tab]')?.querySelector<HTMLButtonElement>('[data-editor-workspace-action="activate"]');
      const action=button?.dataset.editorWorkspaceAction,type=button?.dataset.editorWorkType,instanceId=button?.dataset.editorInstance;
      const consume=()=>{event.preventDefault();event.stopPropagation();};
      if(action==='retry-resource'||action==='close-resource'){
        if(!host.hasPending()||!button?.isConnected||!shell.contains(button))return;
        consume();host.pendingAction(action);return;
      }
      if(action==='reopen-instance'&&instanceId){
        consume();if(!button?.disabled)host.reopenInstance?.(instanceId);return;
      }
      if(action==='locate-instance'&&instanceId){
        consume();host.locateInstance(instanceId,button?.dataset.editorLocation==='path'?'path':'type');return;
      }
      const definition=element?.closest<HTMLButtonElement>('[data-working-definitions]');
      if(definition?.dataset.workingDefinitions){consume();host.openDefinitions(definition.dataset.workingDefinitions,definition.dataset.workingTable,definition.dataset.workingId);return;}
      const directory=element?.closest<HTMLButtonElement>('[data-editor-directory="browse"], [data-editor-directory="story"], [data-editor-directory="entry"]');
      if(directory){consume();host.directory(directory.dataset.editorDirectory!);return;}
      if(action==='story-home'){consume();host.home('story');return;}
      const review=element?.closest<HTMLButtonElement>('button[data-pack-diagnostic-review]');
      if(review&&shell.contains(review)&&!review.disabled){consume();host.review(review.dataset.packDiagnosticReview);return;}
      const record=element?.closest<HTMLElement>('[data-editor-pack-record]')?.dataset.editorPackRecord;
      if(record){consume();host.packRecord(record);return;}
      const tool=action==='work-type'&&type?host.tool(type):undefined;
      if(tool){consume();host.home(tool);return;}
      const explorer=action==='work-type'&&type?host.explorer(type):undefined;
      if(explorer){
        consume();
        if(host.activateExplorer(explorer)){
          const mounted=host.root.querySelector<HTMLElement>('[data-editor-workspace]')??shell;
          if(mounted.dataset.editorWorkspaceView==='focus')setEditorWorkspaceView(mounted,editorWorkspaceEdges(['left','center','right']),'browse');
          if(editorWorkspaceFoldedEdges(mounted).has('left')){
            setEditorWorkspaceFolded(mounted,'left',false);
            applyEditorWorkspaceWidths(mounted,editorLayout.state,mounted.dataset.editorWorkspaceView as EditorWorkspaceView);
            host.restoreExplorerScroll();
          }
        }return;
      }
      if(element?.closest('[data-world-editor-leave]')){consume();host.exit();return;}
      if((action==='activate'||action==='close')&&instanceId){
        consume();
        if(action==='close')host.closeInstance(instanceId);
        else if(!button?.disabled)host.activateInstance(instanceId,button?.dataset.editorLocation==='type');
        return;
      }
      const reference=element?.closest<HTMLButtonElement>('button[data-author-semantic-reference]');
      if(reference){consume();host.semanticReference(reference.dataset.authorSemanticReference??'');return;}
      if(action==='return-location'){consume();host.returnLocation();return;}
      if(action==='duplicate'||action==='locate-world'){consume();host.duplicateOrLocate(action);return;}
      const resource=element?.closest<HTMLElement>('[data-editor-resource-provider][data-editor-resource-key]');
      if(resource){
        const request=editorResourceOpenRequest(resource,resource.dataset.editorResourceOrigin==='instance-link'?'instance-link':'explorer-placement');
        if(request){consume();host.resource(request);}
      }
    },options);
  } catch(error){abort.abort();throw error;}
}
