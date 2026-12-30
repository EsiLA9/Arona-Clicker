/** Unconfirmed UI input belongs to the open author document, not its file.
 * Callers name the candidate group and each field explicitly, and perform the
 * existing domain command only after checking the source witness. */
export class AuthorLocalInput {
  private readonly groups = new Map<string, { witness:string; fields:Map<string,string> }>();
  private readonly composingFields = new Set<string>();
  get pending():boolean { return this.groups.size>0 || this.composing; }
  get composing():boolean { return this.composingFields.size>0; }
  canCapture(group:string):boolean {return !this.groups.size||this.groups.has(group);}
  begin(group:string,key:string):void { this.composingFields.add(JSON.stringify([group,key])); }
  end(group:string,key:string):void { this.composingFields.delete(JSON.stringify([group,key])); }
  capture(group:string,key:string,raw:string,original:string,witness:string):void {
    let entry=this.groups.get(group);
    if(!entry && raw===original)return;
    if(!entry){entry={witness,fields:new Map()};this.groups.set(group,entry);}
    // Preserve the original witness even if a different source is now displayed.
    if(raw===original&&entry.witness===witness)entry.fields.delete(key);
    else entry.fields.set(key,raw);
    if(!entry.fields.size)this.groups.delete(group);
  }
  raw(group:string,key:string):string|undefined { return this.groups.get(group)?.fields.get(key); }
  permits(group:string|undefined,witness:string):boolean {
    return !this.composing && (!this.groups.size || !!group&&this.groups.size===1&&this.groups.get(group)?.witness===witness);
  }
  accept(group:string):void { this.groups.delete(group); }
  discard():void { this.groups.clear();this.composingFields.clear(); }
}

export interface AuthorLocalField { group:string; key:string }
type Control=HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;
export const authorLocalControl=(value:EventTarget|null):value is Control=>value instanceof HTMLInputElement||value instanceof HTMLSelectElement||value instanceof HTMLTextAreaElement;

/** Mount only explicitly identified controls. Restoration is current-only;
 * originals come from the rendered accepted declaration, not restored input. */
export function bindAuthorLocalInput(root:HTMLElement,signal:AbortSignal,local:AuthorLocalInput,witness:string,
  identify:(control:Control)=>AuthorLocalField|undefined,active:()=>boolean,changed:(blocked?:boolean)=>void,allow:()=>boolean=()=>true):()=>void {
  const originals=new WeakMap<Control,string>();
  const originalOf=(control:Control)=>control instanceof HTMLSelectElement?(Array.from(control.options).find(option=>option.defaultSelected)?.value??control.options[0]?.value??''):control.defaultValue;
  const restore=()=>{
  for(const control of root.querySelectorAll<Control>('input,select,textarea')){
    const field=identify(control);if(!field||control.disabled)continue;
    if(control.hasAttribute('data-author-composing'))continue;
    originals.set(control,originalOf(control));const raw=local.raw(field.group,field.key);if(raw!==undefined){
      if(control instanceof HTMLSelectElement&&![...control.options].some(option=>option.value===raw)){
        const option=document.createElement('option');option.value=raw;option.textContent=raw+'（待核对）';option.disabled=true;control.append(option);
      }
      control.value=raw;
    }
  }};
  restore();
  const capture=(event:Event)=>{
    if(!active()||!authorLocalControl(event.target))return;
    const control=event.target,field=identify(control);if(!field||control.disabled)return;
    const original=originals.get(control)??originalOf(control);originals.set(control,original);
    if(!allow()||!local.canCapture(field.group)){
      if(event.type!=='compositionstart'&&!(event instanceof InputEvent&&event.isComposing))control.value=original;
      changed(true);return;
    }
    if(event.type==='compositionstart'){local.begin(field.group,field.key);control.setAttribute('data-author-composing','');}
    if(event.type==='compositionend'){local.end(field.group,field.key);control.removeAttribute('data-author-composing');}
    if(event.type!=='compositionstart')local.capture(field.group,field.key,control.value,original,witness);
    changed();
  };
  for(const event of ['compositionstart','compositionend','input','change'])root.addEventListener(event,capture,{signal,capture:true});
  signal.addEventListener('abort',()=>{for(const control of root.querySelectorAll<Control>('input,select,textarea')){const field=identify(control);if(field){local.end(field.group,field.key);control.removeAttribute('data-author-composing');}}},{once:true});
  return ()=>{if(!signal.aborted)restore();};
}
