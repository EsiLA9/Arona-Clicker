import {it, expect} from 'vitest';
import {effectiveGlobalTriggerId} from '../../src/data-services/datapack/trigger-id';
import {parseFragmentValue} from '../../src/data-services/datapack/fragment-parser';
import type {TimedAffectorEffectValue} from '../../src/engine/contracts/timed-affector';
import type {TriggerDef} from '../../src/engine/types/trigger';

it('keeps an anonymous trigger independent of both bundle and entry labels', () => {
  const grant:TimedAffectorEffectValue = {rule:{entries:[{effects:[],flows:[{resource:'base:resource:credit',value:2}]}]},
    host:{kind:'spot',id:'example:spot:pump'}, target:{kind:'root'},policy:'refresh',
    stackGroup:'shift',duration:{kind:'frames',count:4},binding:'independentOfOwner'};
  const trigger:TriggerDef = {id:'',on:{kind:'tick'},effects:[{op:'applyAffector',target:'',value:grant}]};
  const original=effectiveGlobalTriggerId(trigger);
  grant.rule.label='Same as something else';grant.rule.entries[0].label='Same as something else';
  expect(effectiveGlobalTriggerId(trigger)).toBe(original);
  grant.rule.entries[0].flows![0].value=3;
  expect(effectiveGlobalTriggerId(trigger)).not.toBe(original);
});

it('does not silently ignore retired rule fields while retaining unrelated declarations',()=>{
  for(const old of [{affectorPacks:[],items:[]},{items:[{id:'base:item:test',affectorPackIds:['previous']}]},
    {colorEquipments:[{whileEquipped:[{grantKey:'named',rule:'old'}]}]}]) {
    expect(()=>parseFragmentValue('owner.json',old)).toThrow(/退役|旧规则/);
  }
});
