/** Run with project-local vite-node, out of the product. Samples are observations, not pass/fail speed limits. */
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { MapRunService } from '../../src/arona-clicker/services/map/map-run-service';
import { gameplayBShieldExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { createContentQueryProjection } from '../../src/data-services/authoring/content-query';
import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { readProject } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';

const out = process.argv[2];
if (!out) throw Error('Provide an output .json path');
const samples: Record<string, number[]> = {};
function timed(name: string, repeat: number, act: () => void) {
  act(); // one unrecorded warm-up; each recorded value is milliseconds per operation
  samples[name] = Array.from({ length: 9 }, () => {
    const start=performance.now();
    for (let i=0; i<repeat; i++) act();
    return (performance.now()-start)/repeat;
  });
}
function boot() {
  const g=new GameInstance();
  g.init([defaultDatapack],{enterDefaultInit:false});
  assert.equal(g.inits.startNewGame('base:init:schale_office'),true);
  return g;
}
async function run(){
  // Isolate command line runs from any browser and never touch actual saves.
  const old=Math.random;Math.random=()=>0.3125;
  const debug=console.debug;console.debug=()=>{};
  try{
    timed('office-cold-engine-init-and-dispose',1,()=>{const g=boot();g.dispose();});
    const g=boot();const snapshot=g.save();
    timed('serialize-formal-office-save',6,()=>{const saved=JSON.stringify(g.save());assert.ok(saved.length>100);});
    timed('restore-formal-office-in-existing-instance',2,()=>g.load(snapshot,{strictResume:true}));
    g.dispose();
    const map=gameplayBShieldExampleMap;
    const party=[{characterId:'shiroko',variantId:'test-shiroko'},{characterId:'serika',variantId:'test-serika'}];
    const owner=new MapRunService({resolve:id=>id===map.id?map:null},id=>party.find(m=>m.variantId===id)?.characterId);
    const initial=owner.start(map.id,party);
    const active=owner.move(initial.runId,'practice',initial.step);
    assert.ok(active.activeEncounter);
    timed('map-live-encounter-preview-without-commit',20,()=>assert.ok(owner.previewEncounterCommit(active.runId)));
    assert.equal(owner.getSnapshot()?.step,active.step);
    owner.dispose();
    const contents={items:Array.from({length:1000},(_,i)=>({id:'bench:item:k'+i,name:'Item '+i,description:'',rarity:'common',type:'key',maxStack:20}))};
    const manifest={formatVersion:2,modName:'bench',name:'Benchmark data',version:'1',dependencies:[],definitions:['parts.json'],order:declarationOrder(contents)};
    const enc=new TextEncoder();
    const proj=await readProject(new FolderPackSource(Object.entries({'datapack.json':manifest,'parts.json':contents}).map(([path,doc])=>({path,read:async()=>enc.encode(JSON.stringify(doc))}))));
    const recordId='bench-record',revision=1,label='Benchmark data',reportId='bench-report';
    const index=createAuthoringProjectIndex([{recordId,revision,label,project:proj}],'link',{includeShadowedMentions:true});
    const query=createContentQueryProjection(reportId,index,[{packageRef:proj.packageRef,recordId,label,recordEpoch:'r1',selected:true,writable:true,files:[{path:'parts.json',fileRevision:1},{path:'datapack.json',fileRevision:0}]}]).open({kind:'applied',reportId,instanceId:1,generation:1,adoptionId:'a1',contentRevision:1},()=>true);
    for(const prefix of ['bench:item:k71','bench:item:k']){
      const filter={view:'effective' as const,table:'items',prefix};
      const sanity=query.list(filter,{limit:100}); assert.equal(sanity.status,'ok');
      if(sanity.status!=='ok'||sanity.value.count!==(prefix.endsWith('71')?11:1000))throw Error('Unexpected matched rows '+JSON.stringify(sanity).slice(0,180));
      timed('author-index-query-'+sanity.value.count+'-of-1000',20,()=>{const page=query.list(filter,{limit:100});assert.equal(page.status,'ok');});
    }
    const medians=Object.fromEntries(Object.entries(samples).map(([name,ns])=>[name,[...ns].sort((a,b)=>a-b)[4]]));
    writeFileSync(out,JSON.stringify({node:process.version,warmups:1,sampleCount:9,unit:'ms/op',samples,medians},null,2)+'\n');
  }finally{Math.random=old;console.debug=debug;}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
