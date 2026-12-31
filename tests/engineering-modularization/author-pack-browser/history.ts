import { IndexedDbPackSnapshotStore as Store } from '../../../src/data-services/datapack/pack-storage';

export async function run(){
  const name='synthetic-history';
  const old=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open(name,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('pack-snapshots');
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  const pack=(id:string)=>({id,packRecordId:id,sourceKind:'editing',importedAt:0,
    manifest:{modName:'example',name:id,version:'1',dependencies:[]},
    datapack:{modName:'example',name:id,version:'1',inits:[],areas:[],spots:[],enhancements:[],activeStories:[],passiveStories:[],stories:[],items:[],funcletDefs:[],characters:[]},images:[]});
  const snapshot={packs:[pack('A'),pack('B')],enabledIds:['B'],order:['A','B']};
  await new Promise<void>((resolve,reject)=>{
    const txn=old.transaction('pack-snapshots','readwrite');
    txn.objectStore('pack-snapshots').put(JSON.stringify(snapshot),'current');
    txn.objectStore('pack-snapshots').put({recordId:'legacy'},'work:legacy');
    txn.oncomplete=()=>resolve();txn.onabort=()=>reject(txn.error);
  });
  const need=(value:unknown,message:string)=>{if(!value)throw Error(message)};
  const blocked=await new Store(name).load().catch(error=>error);
  need(String(blocked).includes('其他窗口'),'v1 upgrade must reject while another window holds the old library');
  // Fresh product startup is a separate DB, not an upgrade of this historical one.
  const product=Store.openGameLibrary('synthetic-product');
  need(await product.load()===null,'product read the old library');
  need((await product.loadWorkingCopies()).length===0,'product exposed an old working copy');
  const unchanged=await new Promise<unknown>((resolve,reject)=>{
    const request=old.transaction('pack-snapshots').objectStore('pack-snapshots').get('work:legacy');
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  need((unchanged as {recordId?:string})?.recordId==='legacy','product changed raw historical data');
  await product.close();old.close();
  const compatible=new Store(name);
  const upgraded=await compatible.load();
  need(upgraded?.directoryRevision===0 && upgraded.packs.map(p=>p.id).join()==='A,B' && upgraded.enabledIds.join()==='B' && upgraded.order.join()==='A,B','v1 directory content and r0 must survive explicit upgrade');
  need((await compatible.loadWorkingCopies())[0]?.recordId==='legacy','explicit historical upgrade must preserve old author data');
  await compatible.close();
  const retired=new Store(name,undefined,undefined,undefined,true);
  need((await retired.load())?.directoryRevision===0,'retirement changed directory');
  need((await retired.loadWorkingCopies()).length===0,'old work namespace still exposed');
  const physical=await new Promise<unknown>((resolve,reject)=>{
    const request=indexedDB.open(name);
    request.onsuccess=()=>{const db=request.result;const key=db.transaction('pack-snapshots').objectStore('pack-snapshots').get('work:legacy');key.onsuccess=()=>{db.close();resolve(key.result)};key.onerror=()=>{db.close();reject(key.error)}};
    request.onerror=()=>reject(request.error);
  });
  need(physical===undefined,'explicit synthetic v7 upgrade failed to retire the old work namespace');
  await retired.close();
}
