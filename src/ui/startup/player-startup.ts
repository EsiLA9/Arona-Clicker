/** One player startup attempt per page. Concurrent callers share the attempt;
 * failure releases the slot for an explicit retry. */
export class PlayerStartup {
  private pending?:Promise<void>;
  start(boot:()=>Promise<void>):Promise<void>{
    if(this.pending)return this.pending;
    const attempt=Promise.resolve().then(boot);
    this.pending=attempt;
    void attempt.catch(()=>{if(this.pending===attempt)this.pending=undefined;});
    return attempt;
  }
}

export interface PlayerDriverPorts {
  persist():void;
  shutdown():void;
}

/** The borrowed Runtime is retired by the app before the UI author leases
 * are released. A cached browser page must not retire its driver. */
export function bindPlayerDriver(win:Window,doc:Document,driver:PlayerDriverPorts,temporary:boolean):()=>void{
  let alive=true;
  const persist=()=>{if(alive)driver.persist();};
  const onHidden=()=>{if(doc.hidden)persist();};
  const onPageHide=(event:PageTransitionEvent)=>{if(alive&&!event.persisted)driver.shutdown();};
  const timer=temporary?undefined:win.setInterval(persist,30_000);
  const dispose=()=>{
    if(!alive)return;
    alive=false;
    if(timer!==undefined)win.clearInterval(timer);
    doc.removeEventListener('visibilitychange',onHidden);
    win.removeEventListener('pagehide',onPageHide);
  };
  try{
    if(!temporary)doc.addEventListener('visibilitychange',onHidden);
    win.addEventListener('pagehide',onPageHide);
  }catch(error){dispose();throw error;}
  return dispose;
}
