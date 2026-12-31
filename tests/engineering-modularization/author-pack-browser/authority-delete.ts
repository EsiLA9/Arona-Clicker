import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';

export async function run(){
          const authorityStore=IndexedDbPackSnapshotStore.openGameLibrary('authority-browser');
          const runtime=new AronaClickerRuntime();
          try {
            await runtime.restorePackManager(authorityStore);
            const base=runtime.getPackCatalog().entries.find(entry=>entry.modName==='base');
            if(!base)throw new Error('Missing base');
            const fork=await runtime.createAuthorEditingPack(base.id,'authority-edit');
            const importedDraft=await runtime.createAuthorEditingPack(base.id,'authority-import');
            if(!fork.ok||!fork.packRecordId||!importedDraft.ok||!importedDraft.packRecordId)throw new Error('Cannot create isolated editing copies');
            const converted=await runtime.convertAuthorPackToNormal(fork.packRecordId);
            if(!converted.ok||!converted.packRecordId)throw new Error(converted.message);
            const archive=await runtime.exportAuthorArchive(importedDraft.packRecordId,'runtime');
            const importedId=await runtime.registerZipSource(await preparePackImport(new Blob([new Uint8Array(archive.bytes)])));
            if((await runtime.reviewPackRemoval(importedId)).allowed||(await runtime.reviewPackRemoval(base.id)).allowed)throw new Error('Original source incorrectly removable');
            for(const id of [converted.packRecordId,fork.packRecordId]){
              const review=await runtime.reviewPackRemoval(id);
              if(!review.allowed)throw new Error(review.reason);
              if(!await authorityStore.readAuthorPack(id))throw new Error('Review performed deletion');
              await runtime.removePackFromDirectory(id,{expectedToken:review.token});
              if(await authorityStore.readAuthorPack(id))throw new Error('Deleted record remains in durable store');
            }
            const reopenedStore=IndexedDbPackSnapshotStore.openGameLibrary('authority-browser');
            const reopenedRuntime=new AronaClickerRuntime();
            try{
              await reopenedRuntime.restorePackManager(reopenedStore);
              const entries=reopenedRuntime.getPackCatalog().entries;
              if(entries.some(row=>row.id===converted.packRecordId||row.id===fork.packRecordId)
                ||!entries.some(row=>row.id===base.id)||!entries.some(row=>row.id===importedId)||!entries.some(row=>row.id===importedDraft.packRecordId))throw new Error('Reload changed protected records');
            }finally{reopenedRuntime.dispose();await reopenedStore.close();}
          }finally{runtime.dispose();await authorityStore.close();}

}
