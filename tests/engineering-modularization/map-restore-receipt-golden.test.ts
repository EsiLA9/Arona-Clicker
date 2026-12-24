import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {MapRunService} from '../../src/arona-clicker/services/map/map-run-service';
import {validateMapEffectCommitReceipt} from '../../src/arona-clicker/services/map/map-effect-receipt-validator';
import {gameplayBDamageProtectionExampleMap} from '../../src/arona-clicker/content/gameplay-b/gameplay-b-damage-protection-example';
import type {GameplayMapDef} from '../../src/data-services/contracts/gameplay-map';
import type {MapRun} from '../../src/arona-clicker/contracts/map/map-run';

const fixture=(name:string)=>JSON.parse(readFileSync(new URL('../../ai/initiatives/map-operation-decomposition/baseline/'+name+'.json',import.meta.url),'utf8'));
const owner=(map:GameplayMapDef)=>new MapRunService({resolve:id=>id===map.id?map:null},id=>id.startsWith('fixture:')?id.slice(8):undefined);
const progress=(run:MapRun)=>({
  step:run.step,commitVersion:run.commitVersion,status:run.status,partyHp:run.partyHp,playerCost:run.playerCost,
  actorResources:run.actorResources,teamResources:run.teamResources,mapRunFacts:run.mapRunFacts,mapRunStatuses:run.mapRunStatuses,
  encounter:run.activeEncounter&&{
    enemies:run.activeEncounter.enemies,round:run.activeEncounter.round,locals:run.activeEncounter.locals,
    statuses:run.activeEncounter.statuses,shields:run.activeEncounter.shields,hands:run.activeEncounter.hands,enemyHands:run.activeEncounter.enemyHands,
    randomState:run.activeEncounter.randomState,effectRandomState:run.activeEncounter.effectRandomState,
  },
  trace:run.lastEncounterCommit?.effectTrace,sequence:run.lastEncounterCommit?.executionSequence,
});
function change(value:any,changes:{path:(string|number)[];value:unknown}[]){
  for(const row of changes){
    let target=value;
    for(const key of row.path.slice(0,-1))target=target[key];
    target[row.path.at(-1)!]=row.value;
  }
}

it('0951 independently accepts the frozen live E1/E2 receipt, rejects eleven original corruptions with the same ordered diagnoses',()=>{
 const g=fixture('0951-e1-receipt');
 const map=g.map as GameplayMapDef;
 const context={...g.context,map,encounter:map.nodes[0].encounter!};
 const valid=validateMapEffectCommitReceipt(g.receipt,context);
 expect(valid).toEqual(g.valid);
 expect(valid.ok).toBe(true);
 expect(g.bad).toHaveLength(11);
 for(const row of g.bad){
   const bad=structuredClone(g.receipt);change(bad,row.changes);
   expect(validateMapEffectCommitReceipt(bad,context),row.name).toEqual(row.result);
   expect(row.result.ok).toBe(false);
   // Both mirrors of the same real historical receipt are altered, avoiding a mere mirror mismatch.
   const snapshot=structuredClone(g.snapshot);
   change(snapshot.run.activeEncounter.lastCommit,row.changes);change(snapshot.run.lastEncounterCommit,row.changes);
   const run=owner(map);
   expect(run.prepareRestoreSnapshot(snapshot),row.name).toMatchObject({status:'rejected',reason:'invalid-run'});
   expect(run.getSnapshot()).toBeNull();
 }
});

it('0950 reopens the frozen E1 map, retains old receipts and consumes exactly the same next hand/effects',()=>{
 const g=fixture('0951-e1-receipt'),map=g.map as GameplayMapDef;
 const run=owner(map);
 const plan=run.prepareRestoreSnapshot(g.snapshot);
 expect(plan.status).toBe('prepared');expect(run.getSnapshot()).toBeNull();
 if(plan.status!=='prepared')throw Error('not prepared');
 expect(run.installPreparedRestore(plan.plan)).toMatchObject({status:'restored'});
 expect(run.installPreparedRestore(plan.plan)).toMatchObject({status:'rejected',reason:'stale-plan'});
 const before=run.getSnapshot()!;
 const replay=run.commitEncounterRound({...g.firstCommand,requestId:'retry-first'});
 expect(replay.lastEncounterCommit?.operationId).toBe(g.receipt.operationId);
 expect(run.getSnapshot()).toEqual(before);
 const bad=structuredClone(g.snapshot);bad.run.activeEncounter.randomState.cursor++;
 expect(run.prepareRestoreSnapshot(bad)).toMatchObject({status:'rejected',reason:'invalid-run'});
 expect(run.getSnapshot()).toEqual(before);
 expect(run.restoreSaveSnapshot(g.snapshot)).toMatchObject({status:'rejected',reason:'owner-not-empty'});
 const next=run.commitEncounterRound(g.secondCommand);
 expect(progress(next)).toEqual(progress(g.next));
 expect(progress(next)).toEqual(progress(g.cold));
 const missing=new MapRunService({resolve:()=>null},()=>undefined);
 expect(missing.prepareRestoreSnapshot(g.snapshot)).toMatchObject({status:'rejected',reason:'unknown-map'});
 const moved=owner({...map,resumeVersion:map.resumeVersion+1});
 expect(moved.prepareRestoreSnapshot(g.snapshot)).toMatchObject({status:'rejected',reason:'content-version-mismatch'});
});

it('0950 AG-1 v6 historical scheduler/shield/status evidence is replayed exactly and six mutations are rejected',()=>{
 const g=fixture('0950-ag1-restore'),map=gameplayBDamageProtectionExampleMap;
 const run=owner(map);
 expect(run.restoreSaveSnapshot(g.snapshot)).toMatchObject({status:'restored'});
 expect(run.getSnapshot()?.activeEncounter?.lastCommit?.schedulerFormatVersion).toBe(6);
 expect(run.getSnapshot()?.activeEncounter?.lastCommit?.statusReceiptVersion).toBe(6);
 const replay=run.commitEncounterRound({...g.firstCommand,requestId:'retry-ward'});
 expect(replay.lastEncounterCommit?.operationId).toBe(g.snapshot.run.lastEncounterCommit.operationId);
 const edits:Record<string,(s:any)=>void>={
   'scheduler-version':s=>s.run.activeEncounter.lastCommit.schedulerFormatVersion++,
   'scheduler-sequence':s=>s.run.activeEncounter.lastCommit.executionSequence.reverse(),
   'scheduler-start-hp':s=>s.run.activeEncounter.lastCommit.schedulerStartSnapshot.partyHp[0].currentHp--,
   'shield-receipt':s=>s.run.activeEncounter.lastCommit.shieldReceiptVersion++,
   'status-receipt-version':s=>s.run.lastEncounterCommit.statusReceiptVersion++,
   'random-cursor':s=>s.run.activeEncounter.randomState.cursor++,
 };
 const old=run.getSnapshot();
 expect(g.bad).toHaveLength(6);
 for(const row of g.bad){
   const snapshot=structuredClone(g.snapshot);edits[row.name](snapshot);
   expect(run.prepareRestoreSnapshot(snapshot),row.name).toEqual(row.result);
   expect(run.getSnapshot()).toEqual(old);
 }
 const next=run.commitEncounterRound(g.nextCommand);
 expect(progress(next)).toEqual(progress(g.warm));
 expect(progress(next)).toEqual(progress(g.cold));
});
