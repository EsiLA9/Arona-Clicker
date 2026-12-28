import { expect, it } from 'vitest';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { TimedAffectorEffectValue } from '../../../src/engine/contracts/timed-affector';
import type { Effect, TriggerDef } from '../../../src/engine/types';

const OFFICE = 'base:init:schale_office';
const OTHER = 'base:init:millennium';
const PACK = {label:'compatible',entries:[{label:'credit',effects:[],flows:[{resource:'base:resource:credit',value:3}]}]};
const RULE = 'w:trigger:author-grant';
function material(value: Partial<TimedAffectorEffectValue> = {}, effectTarget = '', local = false) {
  const copy = structuredClone(defaultDatapack);
  const effect: Effect = {op:'applyAffector',target:effectTarget,value:{
    rule:PACK,host:{kind:'init',id:OTHER}, target:{kind:'root'},stackGroup:'daily',duration:{kind:'frames',count:2},
    binding:'independentOfOwner', policy:'refresh', ...value,
  }};
  const trigger: TriggerDef = {id:RULE,on:{kind:'tick'}, effects:[effect]};
  if (local) (copy.inits.find(init => init.id === OFFICE)!.triggers ??= []).push(trigger);
  else copy.triggerDefs!.push(trigger);
  return copy;
}

it.each([
  ['obsolete rule reference', material({}, 'w:affectorpack:absent'), /ObsoleteTimedAffectorRuleReference/],
  ['wrong target type', material({target:{kind:'init',id:OTHER}}), /GrantTargetNotInRule/],
  ['nonpositive duration', material({duration:{kind:'frames',count:0}}), /InvalidSerial:applyAffector.value.duration.count/],
  ['no trusted holder', material({binding:'requiresOwner'}), /TimedTriggerCannotProveARequiredHolder/],
  ['cannot ever run in required world', material({}, '', true), /TimedAffectorTargetOutsideWorld/],
])('rejects %s during candidate binding, not on the first eligible event', (_label, bad, message) => {
  const host = new AronaClickerRuntime();
  try {
    host.init([defaultDatapack]);
    const before = host.state;
    const instance = host.instanceId;
    expect(() => host.init([bad], {enterDefaultInit:false})).toThrow(message);
    expect(host.state).toBe(before);
    expect(host.instanceId).toBe(instance);
    expect(host.triggerSystem.getDefinitions().find(row=>row.id===RULE)).toBeUndefined();
  } finally { host.dispose(); }
});

it('binds a feasible global rule without executing it or deciding its future world', () => {
  const host = new AronaClickerRuntime();
  try {
    host.init([material()], {enterDefaultInit:false});
    expect(host.triggerSystem.getDefinitions().find(row=>row.id===RULE)).toBeDefined();
    expect(host.state.totalFrames).toBe(0);
    expect(host.state.activeInit).toBeFalsy();
  } finally { host.dispose(); }
});
