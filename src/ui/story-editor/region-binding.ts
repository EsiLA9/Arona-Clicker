import { documentClick,entryClick,documentInput,type DocumentClickPorts,type EntryClickPorts,type DocumentInputPorts } from './binding-document';
import { blockedInspectorClick,designerClick,inspectorClick,inspectorInput,type InspectorGuardPorts,type DesignerClickPorts,type InspectorClickPorts,type InspectorInputPorts } from './binding-inspector';
import { previewReferenceClick,previewInput,type PreviewReferenceClickPorts } from './binding-preview-reference';
import type { StoryNodeInteractions,NodeInteractionPorts } from './binding-node-interactions';

export interface StoryRegionPorts {
  documentClick:DocumentClickPorts;
  inspectorGuard:InspectorGuardPorts;
  previewReferences:PreviewReferenceClickPorts;
  designer:DesignerClickPorts;
  entry:EntryClickPorts;
  inspector:InspectorClickPorts;
  documentInput:DocumentInputPorts;
  inspectorInput:InspectorInputPorts;
  nodes:NodeInteractionPorts;
}
/** Each root has one actual installation, with ordered feature dispatch. */
export class StoryRegionBindings{
  private readonly mounted=new WeakMap<HTMLElement,()=>void>();
  constructor(private readonly interactions:StoryNodeInteractions){}
  bind(root:HTMLElement,ports:StoryRegionPorts,canWrite:()=>boolean):()=>void{
    this.mounted.get(root)?.();
    const abort=new AbortController();
    const node=this.interactions.handlers(root,ports.nodes,()=>!abort.signal.aborted&&canWrite());
    for(const type of ['click','input','change','keydown','contextmenu','dblclick','auxclick','dragstart','dragover','drop','pointerdown','pointermove','pointerup','pointercancel']){
      root.addEventListener(type,event=>{
        if(canWrite())return;
        event.preventDefault();event.stopImmediatePropagation();
      },{capture:true,signal:abort.signal});
    }
    const click=(event:Event)=>{
      if(documentClick(root,event,ports.documentClick)||blockedInspectorClick(event,ports.inspectorGuard)
        ||previewReferenceClick(root,event,ports.previewReferences)||designerClick(root,event,ports.designer)
        ||entryClick(root,event,ports.entry))return;
      inspectorClick(root,event,ports.inspector);
    };
    const input=(event:Event)=>{
      const target=event.target;
      if(!(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement||target instanceof HTMLSelectElement))return;
      if(documentInput(target,event,ports.documentInput)||previewInput(target,event,ports.previewReferences))return;
      inspectorInput(target,event,ports.inspectorInput);
    };
    const on=<K extends keyof HTMLElementEventMap>(type:K,handler:(event:HTMLElementEventMap[K])=>void)=>{
      root.addEventListener(type,handler,{signal:abort.signal});
    };
    on('compositionend',node.linkedStoryComposition);on('focusin',node.linkedStoryFocus);
    on('dblclick',node.doubleClick);on('auxclick',node.doubleClick);on('click',click);on('contextmenu',node.contextMenu);
    on('input',input);on('change',input);on('dragstart',node.dragStart);on('dragover',node.dragOver);on('dragleave',node.dragLeave);
    on('drop',node.drop);on('dragend',node.dragEnd);on('pointerdown',node.overlayPointerDown);on('pointermove',node.overlayPointerMove);
    on('pointerup',node.overlayPointerEnd);on('pointercancel',node.overlayPointerEnd);on('keydown',node.nodeKeydown);
    const release=()=>{
      if(abort.signal.aborted)return;
      abort.abort();node.release();
      if(this.mounted.get(root)===release)this.mounted.delete(root);
    };
    this.mounted.set(root,release);return release;
  }
}
