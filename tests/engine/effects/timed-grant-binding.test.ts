import { expect, it } from 'vitest';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { TimedAffectorEffectValue } from '../../../src/engine/contracts/timed-affector';
import type { Effect, TriggerDef } from '../../../src/engine/types';

const OFFICE = 'base:init:schale_office';
const OTHER = 'base:init:millennium';
const PACK = 'w:affectorpack:compatible';
function material(value: Partial<TimedAffectorEffectValue> = {}, effectTarget = PACK, local = false) {
  const copy = structuredClone(defaultDatapack);
  copy.affectorPacks!.push({ id: PACK, entries: [{id:'credit', effects:[], flows:[{resource:'base:resource:credit',value:3}]}] });
  const effect: Effect = {op:'applyAffector',target:effectTarget,value:{
    host:{kind:'init',id:OTHER}, target:{kind:'root'}, grantKey:'daily',stackGroup:'daily',duration:{kind:'frames',count:2},
    binding:'independentOfOwner', policy:'refresh', ...value,
  }};
  const trigger: TriggerDef = {id:'w:trigger:author-grant',on:{kind:'tick'}, effects:[effect]};
  if (local) (copy.inits.find(init => init.id === OFFICE)!.triggers ??= []).push(trigger);
  else copy.triggerDefs!.push(trigger);
  return copy;
}

it.each([
  ['missing rule', material({}, 'w:affectorpack:absent'), /UnboundAffectorRule:w:affectorpack:absent/],
  ['wrong target type', material({target:{kind:'init',id:OTHER}}), /GrantTargetNotInRule/],
  ['nonpositive duration', material({duration:{kind:'frames',count:0}}), /InvalidSerial:applyAffector.value.duration.count/],
  ['no trusted holder', material({binding:'requiresOwner'}), /TimedTriggerCannotProveARequiredHolder/],
  ['cannot ever run in required world', material({}, PACK, true), /TimedAffectorTargetOutsideWorld/],
])('rejects %s during candidate binding, not on the first eligible event', (_label, bad, message) => {
  const host = new AronaClickerRuntime();
  try {
    host.init([defaultDatapack]);
    const before = host.state;
    const instance = host.instanceId;
    expect(() => host.init([bad], {enterDefaultInit:false})).toThrow(message);
    expect(host.state).toBe(before);
    expect(host.instanceId).toBe(instance);
    expect(host.affectorEngine.getPack(PACK)).toBeUndefined();
  } finally { host.dispose(); }
});

it('binds a feasible global rule without executing it or deciding its future world', () => {
  const host = new AronaClickerRuntime();
  try {
    host.init([material()], {enterDefaultInit:false});
    expect(host.affectorEngine.getPack(PACK)).toBeDefined();
    expect(host.state.totalFrames).toBe(0);
    expect(host.state.activeInit).toBeFalsy();
  } finally { host.dispose(); }
});
