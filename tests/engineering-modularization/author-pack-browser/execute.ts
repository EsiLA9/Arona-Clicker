export async function execute(run:()=>Promise<unknown>){
  let posted=false;
  const report=async(body:string)=>{
    if(posted)return;
    posted=true;
    await fetch('/result',{method:'POST',body});
  };
  const fail=(error:unknown)=>report(error instanceof Error ? error.stack??error.message : String(error));
  window.addEventListener('unhandledrejection', event=>{void fail(event.reason);});
  window.addEventListener('error', event=>{if(event.error)void fail(event.error);});
  try{const result=await run();await report('passed\n'+String(result??''));}catch(error){await fail(error);}
}
