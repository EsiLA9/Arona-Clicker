import { expect, it } from 'vitest';
import { validateMapActionContent } from '../../src/data-services/validation/gameplay-map-action-definition';
import type { GameplayMapDef } from '../../src/data-services/contracts/gameplay-map';

const base = {
  id:'probe:map:author',name:'Probe',executionContractId:'AG-1',resumeVersion:1,
  partyCharacterIds:['s'],initialPartyHp:[{characterId:'s',initialHp:5,maxHp:5}],initialPlayerCost:0,
  startNodeId:'a',exitNodeIds:['b'],nodes:[{id:'a',title:'A'},{id:'b',title:'B'}],edges:[{fromNodeId:'a',toNodeId:'b'}],
} satisfies GameplayMapDef;

const cases: Record<string, unknown> = {
  valid: {},
  contractBeforeAction: {executionContractId:'retired',actions:42},
  agilityBeforeAction: {partyAgility:[{characterId:'x',agility:3}],actions:42},
  actionBeforeCandidate: {actions:42,candidatePools:'not an array'},
  candidateBeforeResources: {candidatePools:'not an array',initialActorResources:false},
  resourceBeforeEncounter:{initialActorResources:false,nodes:[{id:'a',title:'A',encounter:4}]},
  encounterBeforeEdges:{nodes:[{id:'a',title:'A',encounter:{title:'Bad',enemies:'bad'}}],edges:[{fromNodeId:'a',toNodeId:'b',condition:{kind:'bad'}}]},
  edge:{edges:[{fromNodeId:'a',toNodeId:'b',condition:{kind:'teamResourceAtLeast',resourceId:'not-authored',amount:1}}]},
};
it('reports the same first author error in stage order, without advancing any live run',()=>{
  const seen:Record<string,string>={};
  for(const [key,overrides] of Object.entries(cases)) {
    try { validateMapActionContent([{...base,...(overrides as object)} as GameplayMapDef],new Set(['s']),new Map()); seen[key]='accepted'; }
    catch(e){ seen[key]=(e as Error).message; }
  }
  expect(seen).toEqual({
  "valid": "accepted",
  "contractBeforeAction": "Map \"probe:map:author\" executionContractId 必须是 E1-GROUPED-1 或 AG-1",
  "agilityBeforeAction": "Map \"probe:map:author\" partyAgility[0].characterId references unknown Character \"x\"",
  "actionBeforeCandidate": "Map \"probe:map:author\" actions 必须是数组",
  "candidateBeforeResources": "Map \"probe:map:author\" candidatePools 必须是数组",
  "resourceBeforeEncounter": "Map \"probe:map:author\" initialActorResources 必须是数组",
  "encounterBeforeEdges": "Map \"probe:map:author\" Node \"a\" encounter.enemies 必须是非空 Enemy roster；非战斗 Encounter 应省略此字段",
  "edge": "Map \"probe:map:author\" Edge \"a\" → \"b\".condition.resourceId \"not-authored\" 没有对应的 MapRun Team 资源余额"
});
});
