import type { PackageLibrary } from '../../data-services/datapack/package-library';
import type { StoredPack, PackConfigurationDraft } from '../../data-services/datapack/pack-manager';
import { AdoptionConflict, sameDurableHead, type AdoptionStore, type AdoptionWrite, type AdoptReceipt } from '../../data-services/datapack/adoption-store';
import type { SaveCheckpoint } from '../contracts/runtime/save-checkpoint';

/** The directory transaction owns durable submission; settle uncertain acknowledgment before releasing the old owner. */
export async function publishPreparedAdoption(
 library:Pick<PackageLibrary,'publishAdoption'>,store:AdoptionStore<SaveCheckpoint>,
 plan:PackConfigurationDraft,inputs:readonly StoredPack[],ordered:readonly StoredPack[],
 request:Omit<AdoptionWrite<SaveCheckpoint>,'directory'>,
 guards:{draftsStillCurrent():boolean;authorsStillClear():boolean},
 events:{takeover(receipt:AdoptReceipt):void;markCommitted():void;isCommitted():boolean;loseAuthority():void;markPending(id:string):void},
):Promise<void>{
 let submitted=false;
 try {
   const proof=await library.publishAdoption(plan,inputs,ordered,request.directoryRevision,directory=>{
     if(!guards.draftsStillCurrent())throw new Error(guards.authorsStillClear()
       ? '封存后仍有新输入，本次采用没有写入。' : '启用包出现作者保存冲突，本次采用没有写入。');
     submitted=true;
     return store.adopt({...request,directory});
   },events.takeover);
   if(proof.replay||proof.activationError){
     events.markCommitted();
     throw new Error('已经写入采用记录，需要从最新持久版本恢复。');
   }
 }catch(error){
   if(error instanceof AdoptionConflict){
     if(!sameDurableHead(error.actual,request.expected))events.loseAuthority();
   }else if(submitted&&!events.isCommitted()){
     try{
       const evidence=await store.settle(request.operationId,request.requestDigest);
       if(evidence.receipt)events.markCommitted();
       if(!sameDurableHead(evidence.head,request.expected)&&!events.isCommitted())events.loseAuthority();
     }catch{events.markPending(request.operationId);}
   }
   throw error;
 }
}
