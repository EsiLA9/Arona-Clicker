/** Resource owner for one mounted (or test-bound) UI session. It does not own
 * the borrowed game runtime or the editor's domain lease. */
export class UiSessionLifetime {
  private readonly controller=new AbortController();
  private bootstrap:Array<()=>void>=[];
  private subscriptions?:()=>void;
  private binding=false;
  private timer?:ReturnType<typeof setInterval>;
  private phase:'new'|'mounted'|'retired'='new';
  get signal():AbortSignal{return this.controller.signal;}
  get destroyed():boolean{return this.phase==='retired';}
  beginMount():boolean{
    if(this.phase!=='new')return false;
    this.phase='mounted';return true;
  }
  bind(register:()=>()=>void):void{
    if(this.destroyed||this.subscriptions||this.binding)return;
    this.binding=true;
    try{const release=register();if(this.destroyed)release();else this.subscriptions=release;}
    finally{this.binding=false;}
  }
  own(release:()=>void):void{
    if(this.destroyed)release();else this.bootstrap.push(release);
  }
  startRefresh(refresh:()=>void):void{
    if(this.destroyed||this.timer!==undefined)return;
    this.timer=setInterval(()=>{if(!this.signal.aborted)refresh();},1000);
  }
  /** Mark retired before any user/host callback; cancellation can follow
   * view generation invalidation in the caller's existing disposal order. */
  retire():boolean{
    if(this.destroyed)return false;
    this.phase='retired';return true;
  }
  abort():void{
    this.controller.abort();
    if(this.timer!==undefined)clearInterval(this.timer);
    this.timer=undefined;
  }
  releaseCallbacks():Array<()=>void>{
    const subscriptions=this.subscriptions;this.subscriptions=undefined;
    return [...this.bootstrap.splice(0).reverse(),()=>subscriptions?.()];
  }
}

export function releaseUiResources(releases: ReadonlyArray<() => void>): void {
  for (const release of releases) {
    try { release(); } catch (error) { console.error('界面资源释放失败', error); }
  }
}
