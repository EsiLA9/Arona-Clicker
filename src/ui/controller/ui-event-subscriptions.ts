/** One generation of event observations. Registration failure unwinds just
 * this generation in reverse order; queued callbacks check its retired bit. */
export class UiEventSubscriptions {
  private released=false;
  private readonly subscriptions:Array<()=>void>=[];
  constructor(private readonly clear?:()=>void){}
  get disposed():boolean{return this.released;}
  subscribe(register:()=>()=>void):()=>void{
    try{
      const release=register();
      if(this.released)release();else this.subscriptions.push(release);
      return release;
    }catch(error){
      try{this.dispose();}catch(cleanupError){
        throw Object.assign(new Error('Failed to bind and release UI event subscriptions'),{errors:[error,cleanupError]});
      }
      throw error;
    }
  }
  dispose():void{
    if(this.released)return;
    this.released=true;
    const errors:unknown[]=[];
    for(const release of this.subscriptions.splice(0).reverse()){
      try{release();}catch(error){errors.push(error);}
    }
    this.clear?.();
    if(errors.length)throw Object.assign(new Error('Failed to release UI event subscriptions'),{errors});
  }
}
