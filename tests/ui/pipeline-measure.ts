/** Test-side synchronous work, not a frame-time benchmark. Enable via AC_PAGE_SAMPLE=1. */
export function measurePageAction<T>(id:string,root:HTMLElement,action:()=>T):T{
  if(!process.env.AC_PAGE_SAMPLE)return action();
  const proto=Element.prototype,desc=Object.getOwnPropertyDescriptor(proto,'innerHTML')!;
  const original=EventTarget.prototype.addEventListener;
  let templates=0,bytes=0,bindings=0;
  const watch=new MutationObserver(()=>{});watch.observe(root,{childList:true,subtree:true});
  Object.defineProperty(proto,'innerHTML',{...desc,set(value:string){templates++;bytes+=String(value).length;desc.set!.call(this,value);}});
  EventTarget.prototype.addEventListener=function(...args:Parameters<typeof original>){bindings++;return original.apply(this,args);};
  try{return action();}finally{
    const edits=watch.takeRecords().filter(r=>r.addedNodes.length||r.removedNodes.length).length;
    watch.disconnect();EventTarget.prototype.addEventListener=original;Object.defineProperty(proto,'innerHTML',desc);
    console.info('PAGE_SAMPLE',JSON.stringify({id,templates,htmlCharacters:bytes,bindings,edits}));
  }
}
