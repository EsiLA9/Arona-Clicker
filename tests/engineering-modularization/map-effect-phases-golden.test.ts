import { expect, it } from 'vitest';
import { planMapEffectSource } from '../../src/arona-clicker/services/map/map-effect-planner';
import type { MapEffectSourceInput } from '../../src/arona-clicker/contracts/map/map-effects';
import type { GameplayMapActionDef } from '../../src/data-services/contracts/gameplay-map';
import { normalizeMapActionEffects } from '../../src/data-services/normalization/gameplay-map-effect-program';

const source = {kind:'partyCharacter', id:'p'} as const;
const primary = {kind:'enemy', id:'e1'} as const;
const input: MapEffectSourceInput = {
  sourceKey:'source:p', actionId:'act', source, primary, sourceIdentity:source, sourceTeam:{kind:'team', side:'party'},
  preparedPartyTagSources:[], round:1, targetOrder:{party:['p'],enemy:['e1','e2','e3']},
  hp:{'partyCharacter:p':{current:5,cap:10},'enemy:e1':{current:12,cap:12},'enemy:e2':{current:9,cap:9},'enemy:e3':{current:7,cap:7}},
  locals:{flags:{},counters:{}}, shields:{'enemy:e1':2},
  statusDefinitions:[{id:'reduction',name:'Reduction',category:'beneficial',kind:'damageReduction',damageReductionPerStack:1,maxStacks:4}],
  effectRandomState:{algorithm:'counter-addressed-murmur3-fmix32-v1',seed:942,cursor:5},
};
function plan(program: NonNullable<GameplayMapActionDef['effectProgram']>) {
  const action:GameplayMapActionDef = {id:'act',name:'Act',eligibleCharacterIds:['p'],target:{kind:'enemy'},effectProgram:program};
  const effects=normalizeMapActionEffects(action);
  const visits:unknown[]=[];
  const before=structuredClone(input);
  const result=planMapEffectSource({input,effects,visit:access=>visits.push(access)});
  expect(input).toEqual(before);
  return {result,visits};
}
it('keeps the addressed random cursor, target/hit order, shield and status changes in a detached multi-target plan',()=>{
  const program:NonNullable<GameplayMapActionDef['effectProgram']>={
    resolve:[
      {op:'statusApply',target:'primary',statusId:'reduction',stacks:2,durationRounds:3},
      {op:'damage',target:{set:{side:'enemy',order:'random',limit:2}},amount:3,repeat:2},
      {op:'statusConsume',target:'primary',statusId:'reduction',stacks:1},
      {op:'resourceChange',account:'sourceTeam',resourceId:'coins',delta:3},
      {op:'statusRemoveCategory',target:'primary',category:'beneficial'},
    ],
  };
  const first=plan(program);
  expect(plan(program)).toEqual(first);
  expect(first).toMatchSnapshot();
});
it('queues real damage and defeat triggers once in authored order after shield and actual HP settlement',()=>{
  expect(plan({
    resolve:[{op:'damage',target:'primary',amount:25}],
    triggers:[
      {id:'hit',event:'damageApplied',effect:{op:'resourceChange',account:'primaryActor',resourceId:'hit',delta:2}},
      {id:'defeat',event:'enemyDefeated',effect:{op:'resourceChange',account:'sourceActor',resourceId:'coins',delta:7}},
    ],
  })).toMatchSnapshot();
});
