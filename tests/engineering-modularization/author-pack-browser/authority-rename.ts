import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { applyContentChange, planContentChange } from '../../../src/data-services/authoring/content-change-plan';

export async function run(){
          const scopeStore = IndexedDbPackSnapshotStore.openGameLibrary('authority-scope');
          const scopeLibrary = new PackageLibrary({bundled:[],enabledBundleIds:[],retiredBundleIds:[]});
          const scope = new AronaClickerRuntime({packageLibrary:scopeLibrary});
          try {
            await scope.restorePackManager(scopeStore);
            const storyId='scene:story:arrival', entryId='scene:activestory:arrival', nextId='scene:story:changed';
            const story={id:storyId,name:'Arrival',startContext:{type:'area' as const,areaId:'scene:area:arrival'},nodes:[]};
            const entry={id:entryId,storyId,availableInits:[],triggerCondition:{type:'AND' as const,conditions:[]},activation:{kind:'active' as const}};
            const target=await scope.createEmptyAuthorEditingPack({modId:'scene',versionId:'1'});
            if(!target.ok||!target.packRecordId)throw new Error(target.message);
            const adopted=await scope.applyWorkspaceConfiguration({enabledIds:[target.packRecordId],order:scope.getPackConfiguration().order},true);
            if(!adopted.ok)throw new Error(adopted.message);
            const copy=await scope.openAuthoringWorkingView(target.packRecordId);
            await scope.workingCopies.flush(scope.workingCopies.writeFrom(copy,[
              {path:'story.json',create:true,text:JSON.stringify({stories:[story]})},
              {path:'entry.json',create:true,text:JSON.stringify({activeStories:[entry]})},
            ]));
            scope.registerParsedPack({manifest:{modName:'scene',name:'Scene',version:'stock',dependencies:[]},
              datapack:{modName:'scene',name:'Scene',version:'stock',inits:[],areas:[],spots:[],enhancements:[],activeStories:[entry],passiveStories:[],stories:[story],items:[],funcletDefs:[],characters:[]},
              images:[],jsonFileCount:1,ignoredCount:0},'scene@stock');
            scopeLibrary.setEnabled(target.packRecordId,false);
            scopeLibrary.setEnabled('scene@stock',true);
            const broken:{id:string;path:string;head:number|undefined}[]=[];
            for(const [versionId,path] of [['dev2','enhancements/enhancements.json'],['123','content.json']]){
              const bad=await scope.createEmptyAuthorEditingPack({modId:'scene',versionId});
              if(!bad.ok||!bad.packRecordId)throw new Error(bad.message);
              const preview=await scopeLibrary.previewAuthorFilePack(bad.packRecordId);
              const manifestFile=preview.files.find(file=>file.path==='datapack.json')!;
              const manifest=JSON.parse(await manifestFile.bytes.text());
              manifest.definitions=[...(manifest.definitions??[]),path];
              await scopeLibrary.saveAuthorFilePack(preview,{expected:preview.root!,files:[
                {path:'datapack.json',expectedFileRevision:manifestFile.fileRevision,file:{path:'datapack.json',kind:'json',bytes:new Blob([JSON.stringify(manifest)])}},
                {path,expectedFileRevision:null,file:{path,kind:'json',bytes:new Blob(['{invalid'])}},
              ]});
              if(!await scope.openAuthoringWorkingView(bad.packRecordId).then(()=>false,()=>true))throw new Error('Unselected source opened');
              broken.push({id:bad.packRecordId,path,head:(await scopeStore.readAuthorPack(bad.packRecordId))?.head});
              
            }
            const opened=await scope.openWorkingContentQuery([],undefined,target.packRecordId);
            if(opened.kind!=='ready')throw new Error(opened.reason);
            const declaration=opened.query.declaration(target.packRecordId,{table:'stories',key:storyId});
            if(declaration.status!=='ok'||declaration.value.status!=='unique')throw new Error('Missing target');
            const plan=planContentChange(scope.workingCopies,opened.query,{kind:'rename-story',occurrence:declaration.value.rows[0].at,newKey:nextId});
            if(plan.status!=='ready')throw new Error(JSON.stringify(plan));
            await scope.workingCopies.flush(applyContentChange(scope.workingCopies,plan));
            const saved=await scope.previewAuthorFilePack(target.packRecordId);
            if(!(await saved.files.find(file=>file.path==='entry.json')!.bytes.text()).includes(nextId)
              ||scope.getPackConfiguration().enabledIds.join()!=='scene@stock'||scope.getRunningPackId('scene')!==target.packRecordId)throw new Error('Scoped rename was not stored in the target');
            for(const sibling of broken){
              const root=await scopeStore.readAuthorPack(sibling.id);
              const file=await scopeStore.readAuthorFile(sibling.id,sibling.path,sibling.head!);
              if(scope.workingCopies.owns(sibling.id)||root?.head!==sibling.head||await file?.bytes.text()!=='{invalid')throw new Error('Unselected sibling was changed');
            }
          } finally {scope.dispose();await scopeStore.close();}

}
