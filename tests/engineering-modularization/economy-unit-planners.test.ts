import { expect, it, vi } from 'vitest';
import { planGachaUnit } from '../../src/arona-clicker/services/economy/gacha-unit-plan';
import { planSpotClick } from '../../src/arona-clicker/services/world/spot-click-plan';
import { paymentRow } from '../../src/arona-clicker/services/economy/payment-authorization';
import { GachaMode, type GachaPoolDef } from '../../src/data-services/contracts/gacha-pool';
import type { CharacterVariantDef, GachaPoolState } from '../../src/arona-clicker/types/character';
import type { SpotDef } from '../../src/data-services/contracts/world';
import { CharacterRarity } from '../../src/arona-clicker/types/ids';

it('plans exactly one unit without changing the persisted random cursor or prior counters',()=>{
  const pool:GachaPoolDef={id:'p',name:'test pool',mode:GachaMode.BaClassic,currency:'c',costPerPull:2,members:['v'],rates:[{rarity:CharacterRarity.SuperRare,weight:1}],
    featured:['v'],pity:{guaranteedAt:2},dupRewards:{shards:3,bonusResources:{bonus:2}}};
  const variant={id:'v',rarity:CharacterRarity.SuperRare} as CharacterVariantDef;
  const before:GachaPoolState={pity:0,pulls:5,ruleBinding:'rule',random:{algorithm:'gacha-splitmix64-v1',seed:1,cursor:4}};
  const readUnit=vi.fn(()=>0.1);
  const cost=paymentRow({account:{kind:'resource',scope:'global',id:'c'},lineId:'p',quantity:1,origin:'price',flow:'debit'},2);
  const inputs={pool,poolId:'p',candidates:[variant],binding:'rule',before,cost,readUnit,isDuplicate:()=>true,
    rosterScope:()=> 'global' as const,resourceAccount:(id:string)=>({kind:'resource' as const,scope:'global' as const,id})};
  const first=planGachaUnit(inputs);
  expect(readUnit.mock.calls).toHaveLength(3);
  expect(first.after.random.cursor).toBe(7);
  expect(first.after.pulls).toBe(6);
  expect(first.rewards).toEqual({shards:3,bonusResources:{bonus:2}});
  expect(first.rows.map(row=>[row.account.kind,row.account.id,row.flow,row.origin])).toEqual([
    ['resource','c','debit','price'],['fragment','v','grant','duplicate'],['resource','bonus','grant','duplicate'],
  ]);
  expect(before.random.cursor).toBe(4);expect(before.pulls).toBe(5);
  readUnit.mockClear();
  const guaranteed=planGachaUnit({...inputs,before:{...before,pity:1},isDuplicate:()=>false});
  expect(readUnit).not.toHaveBeenCalled();
  expect(guaranteed.after.random.cursor).toBe(4);
  expect(guaranteed.rows).toEqual([cost]);
});

it('rejects ambiguous or unavailable click yield without preparing a credit',()=>{
  const spot={id:'s',areaId:'a'} as SpotDef;
  const state={activeInit:'i',worldProgressId:'world',currentAreaId:'a',spotLevels:{s:1}};
  const row={kind:'clickYield' as const,id:'collect',resource:'res',amount:2};
  const common={spot,state,functionalityId:'collect',canMutate:()=>true,visible:()=>true,evaluate:()=>true,
    hasWallet:()=>true};
  expect(planSpotClick({...common,functionalities:()=>[row]})).toEqual({ok:true,resourceId:'res',amount:2});
  expect(planSpotClick({...common,functionalities:()=>[row,row]})).toEqual({ok:false,reason:'Unavailable'});
  expect(planSpotClick({...common,hasWallet:()=>false,functionalities:()=>[row]})).toEqual({ok:false,reason:'InvalidGrant'});
  expect(planSpotClick({...common,state:{...state,currentAreaId:'outside'},functionalities:()=>[row]})).toEqual({ok:false,reason:'Unavailable'});
});
