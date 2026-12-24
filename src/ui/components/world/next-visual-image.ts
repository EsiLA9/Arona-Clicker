import type { PicQueryPort } from '../../../arona-clicker/contracts/presentation/pic-query';
import { safeImageUrl } from '../../presentation/next-surfaces';

export interface NextVisualCandidate {picId:string;opacity:number}
export interface NextVisualSource {
  part:string;
  entity:{kind:'area'|'spot'|'enhancement'|'variant'|'item'|'init';id:string};
  candidates:readonly NextVisualCandidate[];
}
export interface NextReadyImage extends NextVisualCandidate {url:string}
export interface NextImageState {
  part:string;
  entity:NextVisualSource['entity'];
  receipt:number;
  status:'empty'|'pending'|'ready'|'failed'|'timeout';
  ready?:NextReadyImage;
  pending?:Promise<NextImageState>;
}
type LoadStatus='pending'|'ready'|'failed'|'timeout';
type Loader=(url:string,signal:AbortSignal)=>Promise<boolean>;
interface Load {status:LoadStatus;abort:AbortController;timer?:ReturnType<typeof setTimeout>}
interface Slot {
  source:NextVisualSource;
  urls:NextReadyImage[];
  signature:string;
  state:NextImageState;
  resolve?: (state:NextImageState)=>void;
}

function browserLoad(url:string,signal:AbortSignal):Promise<boolean>{
  return new Promise(resolve=>{
    const image=new Image();
    let done=false, decoding=false;
    const finish=(ok:boolean)=>{
      if(done)return;
      done=true;
      image.onload=image.onerror=null;
      signal.removeEventListener('abort',cancel);
      resolve(ok);
    };
    const cancel=()=>{finish(false);image.removeAttribute('src');};
    const loaded=()=>{
      if(done||decoding)return;
      if(!image.naturalWidth){finish(false);return;}
      decoding=true;
      if(typeof image.decode!=='function'){finish(true);return;}
      try{void image.decode().then(()=>finish(true),()=>finish(false));}
      catch{finish(false);}
    };
    signal.addEventListener('abort',cancel,{once:true});
    if(signal.aborted){cancel();return;}
    image.onload=loaded;
    image.onerror=()=>finish(false);
    image.src=url;
    if(image.complete)loaded();
  });
}

/** One mounted visual owner. No new asset repository: only bounded browser-load
 * results while the corresponding URL is still a candidate in that owner. */
export class NextImageReadiness {
  private readonly slots=new Map<string,Slot>();
  private readonly loads=new Map<string,Load>();
  private readonly byRef=new Map<string,Set<string>>();
  private source?:PicQueryPort;
  private stop?:()=>void;
  private serial=0;
  private dead=false;
  private readonly loader:Loader;
  private readonly timeoutMs:number;
  constructor(private readonly onPartsChanged:(parts:readonly string[])=>void,
    options:{load?:Loader;timeoutMs?:number}={}){
    this.loader=options.load??browserLoad;
    this.timeoutMs=options.timeoutMs??1200;
  }
  snapshot():ReadonlyMap<string,NextImageState>{
    return new Map([...this.slots].map(([part,slot])=>[part,slot.state]));
  }
  sync(sources:readonly NextVisualSource[],pics:PicQueryPort):ReadonlyMap<string,NextImageState>{
    if(this.dead)return new Map();
    if(pics!==this.source){
      this.clear();
      this.source=pics;
      this.stop=pics.onChanged?.(ids=>this.changed(pics,ids));
    }
    const parts=new Set(sources.map(source=>source.part));
    for(const [part,slot] of this.slots)if(!parts.has(part)){this.retire(slot);this.slots.delete(part);}
    for(const source of sources)this.setSlot(source);
    this.reindex();
    this.prune();
    return this.snapshot();
  }
  /** A real displayed image can still fail after preload; only its current receipt
   * and exact address may invalidate the shared load result. */
  failPresented(part:string,receipt:number,url:string):void{
    const slot=this.slots.get(part);
    if(!slot||slot.state.receipt!==receipt||slot.state.ready?.url!==url)return;
    const load=this.loads.get(url);
    if(!load||load.status!=='ready')return;
    load.status='failed';
    this.updateUrl(url);
  }
  dispose():void{if(!this.dead){this.dead=true;this.clear();}}
  private clear():void{
    this.stop?.();this.stop=undefined;this.source=undefined;
    for(const slot of this.slots.values())this.retire(slot);
    this.slots.clear();this.byRef.clear();
    for(const load of this.loads.values())this.cancelLoad(load);
    this.loads.clear();
  }
  private retire(slot:Slot):void{
    slot.resolve?.({...slot.state,status:'empty',pending:undefined,ready:undefined});
    slot.resolve=undefined;
  }
  private reindex():void{
    this.byRef.clear();
    for(const [part,slot] of this.slots)for(const {picId} of slot.source.candidates){
      if(!this.byRef.has(picId))this.byRef.set(picId,new Set());
      this.byRef.get(picId)!.add(part);
    }
  }
  private urls(source:NextVisualSource):NextReadyImage[]{
    return source.candidates.flatMap(candidate=>{
      // Existing Next image declarations also accept explicitly addressed browser resources.
      const direct=/^(?:https?:|data:|blob:|file:|\/|\.\/|\.\.\/)/i.test(candidate.picId)?candidate.picId:undefined;
      const url=this.source?.urlOf(candidate.picId)??direct;
      return safeImageUrl(url)?[{...candidate,url}]:[];
    });
  }
  private setSlot(source:NextVisualSource,force=false):boolean{
    const urls=this.urls(source);
    const signature=JSON.stringify([source.entity,source.candidates,urls]);
    const old=this.slots.get(source.part);
    if(!force&&old?.signature===signature)return false;
    if(old)this.retire(old);
    const slot:Slot={source,urls,signature,state:{part:source.part,entity:source.entity,receipt:++this.serial,status:'empty'}};
    this.slots.set(source.part,slot);
    this.advance(slot);
    return true;
  }
  private changed(pics:PicQueryPort,ids:readonly string[]):void{
    if(this.dead||pics!==this.source)return;
    const parts=new Set(ids.flatMap(id=>[...(this.byRef.get(id)??[])]));
    if(!parts.size)return;
    const refs=new Set(ids);
    const retryUrls=new Set<string>();
    for(const part of parts)for(const candidate of this.slots.get(part)!.urls){
      const load=this.loads.get(candidate.url);
      if(refs.has(candidate.picId)&&(load?.status==='failed'||load?.status==='timeout'))retryUrls.add(candidate.url);
    }
    for(const url of retryUrls)this.loads.delete(url);
    const affected=new Set<string>();
    // Only reference hits and consumers of an explicitly invalidated shared URL are revisited.
    for(const [part,slot] of this.slots){
      const retry=slot.urls.some(c=>retryUrls.has(c.url));
      if((parts.has(part)||retry)&&this.setSlot(slot.source,retry))affected.add(part);
    }    this.prune();
    if(affected.size)this.onPartsChanged([...affected]);
  }
  private advance(slot:Slot):boolean{
    const previous=slot.state;
    let next:NextImageState={part:previous.part,entity:previous.entity,receipt:previous.receipt,status:'empty'};
    let pending=false, timedOut=false, failed=false;
    for(const candidate of slot.urls){
      let load=this.loads.get(candidate.url);
      if(!load){
        // While higher priority is pending, retain only an already decoded fallback.
        if(pending)continue;
        load=this.start(candidate.url);
      }
      if(load.status==='ready'){next.ready=candidate;break;}
      if(load.status==='pending'){pending=true;continue;}
      if(load.status==='timeout')timedOut=true;
      else failed=true;
    }
    next.status=pending?'pending':next.ready?'ready':timedOut?'timeout':failed?'failed':'empty';
    const same=next.status===previous.status&&next.ready?.url===previous.ready?.url
      &&next.ready?.picId===previous.ready?.picId&&next.ready?.opacity===previous.ready?.opacity;
    if(same)return false;
    if(pending){
      next.pending=previous.pending??new Promise(resolve=>slot.resolve=resolve);
    }else{
      slot.resolve?.(next);
      slot.resolve=undefined;
    }
    slot.state=next;
    return true;
  }
  private start(url:string):Load{
    const load:Load={status:'pending',abort:new AbortController()};
    this.loads.set(url,load);
    const settle=(status:Exclude<LoadStatus,'pending'>)=>{
      if(this.loads.get(url)!==load||load.status!=='pending')return;
      load.status=status;
      this.cancelLoad(load);
      this.updateUrl(url);
    };
    load.timer=setTimeout(()=>settle('timeout'),this.timeoutMs);
    // Catch both synchronous loader exceptions and asynchronous rejections.
    void Promise.resolve().then(()=>load.abort.signal.aborted?false:this.loader(url,load.abort.signal))
      .then(ok=>settle(ok?'ready':'failed'),()=>settle('failed'));
    return load;
  }
  private updateUrl(url:string):void{
    const parts:string[]=[];
    for(const [part,slot] of this.slots)if(slot.urls.some(c=>c.url===url)&&this.advance(slot))parts.push(part);
    if(parts.length&&!this.dead)this.onPartsChanged(parts);
  }
  private cancelLoad(load:Load):void{if(load.timer!==undefined)clearTimeout(load.timer);load.abort.abort();}
  private prune():void{
    const referenced=new Set([...this.slots.values()].flatMap(slot=>slot.urls.map(c=>c.url)));
    for(const [url,load] of this.loads)if(!referenced.has(url)){this.cancelLoad(load);this.loads.delete(url);}
  }
}