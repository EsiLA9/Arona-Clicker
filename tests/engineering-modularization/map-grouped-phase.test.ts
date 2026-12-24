import {expect,it} from 'vitest';
import golden from '../../ai/initiatives/map-operation-decomposition/baseline/0951-e1-receipt.json';
import {MapRunService} from '../../src/arona-clicker/services/map/map-run-service';
import {mapEncounterChoiceKey} from '../../src/arona-clicker/services/map/map-encounter-confirmation';
import type {GameplayMapDef} from '../../src/data-services/contracts/gameplay-map';
import type {MapRun} from '../../src/arona-clicker/contracts/map/map-run';
const map=golden.map as GameplayMapDef;
const make=(definition=map)=>new MapRunService({resolve:id=>id===definition.id?definition:null},id=>id.startsWith('fixture:')?id.slice(8):undefined);
const commandFor=(run:MapRun)=>{
 const encounter=run.activeEncounter!;
 return {runId:run.runId,requestId:'last-confirm',expectedStep:run.step,expectedCommitVersion:run.commitVersion,
  draft:{nodeId:encounter.nodeId,round:encounter.round,draftVersion:encounter.draftVersion},choiceKey:mapEncounterChoiceKey(encounter)};
};
it('keeps E1 round previews detached and consumes a single prepared token even when another matching plan is ready',()=>{
 const service=make();
 expect(service.restoreSaveSnapshot(golden.snapshot)).toMatchObject({status:'restored'});
 const before=service.getSnapshot()!;
 const first=service.previewEncounterCommit(before.runId);
 expect(first).toMatchObject({canCommit:true,executionContractId:'E1-GROUPED-1'});
 expect(service.previewEncounterCommit(before.runId)).toEqual(first);
 const command=commandFor(before);
 const a=service.prepareEncounterRoundCommit(command,'operation-a');
 const b=service.prepareEncounterRoundCommit(command,'operation-b');
 expect(service.getSnapshot()).toEqual(before);
 expect(service.canInstallPreparedEncounterCommit(a)).toBe(true);
 expect(service.canInstallPreparedEncounterCommit(b)).toBe(true);
 service.installPreparedEncounterCommit(a);
 expect(service.canInstallPreparedEncounterCommit(a)).toBe(false);
 expect(service.canInstallPreparedEncounterCommit(b)).toBe(false);
 expect(()=>service.installPreparedEncounterCommit(b)).toThrow('stale');
 expect(service.getSnapshot()).toEqual(a.snapshot);
 expect(a.snapshot.actorResources).toEqual(golden.next.actorResources);
 expect(a.snapshot.teamResources).toEqual(golden.next.teamResources);
 expect(a.snapshot.activeEncounter?.randomState).toEqual(golden.next.activeEncounter?.randomState);
 expect(a.snapshot.lastEncounterCommit?.effectTrace).toEqual(golden.next.lastEncounterCommit?.effectTrace);
});
it('rejects an invalid E1 effect balance after cost admission without publishing an earlier valid source effect',()=>{
 const definition:GameplayMapDef={...map,actions:map.actions!.map(action=>action.id==='heal'?{
   ...action,effectProgram:{resolve:[{op:'resourceChange',account:'sourceTeam',resourceId:'tokens',delta:-2}]},
 }:action)};
 const service=make(definition);
 const before=service.start(definition.id,golden.snapshot.run.party);
 const preview=service.previewEncounterCommit(before.runId);
 expect(preview).toMatchObject({canCommit:false,diagnostics:expect.arrayContaining([expect.stringContaining('invalid balance')])});
 expect(()=>service.prepareEncounterRoundCommit(commandFor(before))).toThrow('invalid balance');
 expect(service.getSnapshot()).toEqual(before);
 expect(service.previewEncounterCommit(before.runId)).toEqual(preview);
});
