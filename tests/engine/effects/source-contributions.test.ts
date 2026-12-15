import { describe, expect, test } from 'vitest';
import type { AffectorPackDef } from '../../../src/engine/contracts/affector';
import type { AffectorRuntimeState } from '../../../src/engine/contracts/state-query';
import { EventBus } from '../../../src/engine/core/event-bus';
import { AffectorEngine } from '../../../src/engine/effect/affector-engine';
import { ConditionSystem } from '../../../src/engine/expression/condition-system';
import { GameNumSystem } from '../../../src/engine/expression/game-num';
import type { ZoneModifierDecl } from '../../../src/engine/expression/tag-effect';
import { ValueSystem } from '../../../src/engine/expression/value-system';
import { Expr, value } from '../../../src/engine/types';

function runtime() {
  const bus = new EventBus();
  const state: AffectorRuntimeState & { activeInit: string } = {
    inventory: {}, resources: { credit: 0, other: 0, input: 10 },
    spotLevels: { S: 1, T: 1 }, spotManagers: {}, unlockedEnhancements: [],
    flags: {}, storyLog: [], activeInit: 'I',
  };
  const registry = {
    items: new Map<string, { affectorPackIds: string[] }>(),
    enhancements: new Map(),
    spots: new Map([['S', { id: 'S', areaId: 'A' }], ['T', { id: 'T', areaId: 'A' }]]),
    areas: new Map([['A', { id: 'A', initId: 'I' }]]),
    inits: new Map([['I', { id: 'I' }]]),
    effectiveSpotTags: (_id: string) => [['base:work', 'left'], ['base:work', 'right']],
  };
  const affector = new AffectorEngine(registry, new ConditionSystem(), { applyEffects() {}, changeResource() { return 0; } }, bus);
  affector.setState(state);
  const gameNum = new GameNumSystem({ valueSystem: new ValueSystem(), registry, affectorEngine: affector, eventBus: bus });
  gameNum.buildAll(state);
  const gain = (resource = 'credit') => gameNum.evaluateResourceGain(resource, state);
  return { bus, state, registry, affector, gameNum, gain };
}

function flat(kind: 'spot' | 'area' | 'init' | 'global', id: string, amount: ZoneModifierDecl['value'], resource?: string): ZoneModifierDecl {
  return { target: { kind: 'entity', ref: { kind, id } }, category: 'flat', value: amount, resource };
}
const pack = (id: string, entries: AffectorPackDef['entries']): AffectorPackDef => ({ id, entries });

describe('Affector contribution projection', () => {
  test('same target/resource/type rows are independent, including multiple rows in one entry', () => {
    const { affector, gameNum, gain } = runtime();
    const instance = affector.mount(pack('two-entries', [
      { id: 'first', effects: [], zoneModifiers: [flat('spot', 'S', 2), flat('spot', 'S', 4)] },
      { id: 'second', effects: [], zoneModifiers: [flat('spot', 'S', 3)] },
    ]), 'source')!;
    expect(gain()).toBe(9);
    gameNum.onAffectorInstancesChanged([instance.instanceId, instance.instanceId]);
    expect(gain()).toBe(9);
    affector.unmount(instance.instanceId);
    expect(gain()).toBe(0);
  });

  test('duplicate changed ids do not append the same flow twice', () => {
    const { affector, gameNum, gain } = runtime();
    const instance = affector.mount(pack('flow', [
      { id: 'first', effects: [], flows: [{ resource: 'credit', value: 2 }] },
    ]), 'source')!;
    expect(gain()).toBe(2);
    gameNum.onAffectorInstancesChanged([instance.instanceId, instance.instanceId]);
    expect(gain()).toBe(2);
  });

  test('root and typed wildcards count once per matching resource and node', () => {
    const { affector, gain } = runtime();
    affector.mount(pack('root', [
      { id: 'first', effects: [], zoneModifiers: [
        flat('global', '*', 2, 'credit'), flat('spot', '*', 3, 'credit'),
        flat('area', 'A', 5, 'credit'), flat('init', 'I', 7, 'credit'),
      ] },
    ]), 'source');
    expect(gain()).toBe(20);
    expect(gain('other')).toBe(0);
  });

  test('a tagged expression invalidates a warmed root after one of two sources is detached', () => {
    const { affector, gameNum, gain, state } = runtime();
    const resource = Expr.val(value('res', { resource: 'input' }));
    const p = pack('tagged', [{ id: 'first', effects: [], zoneModifiers: [{
      target: { kind: 'tag', tag: ['base:work'] }, category: 'flat', value: resource, resource: 'credit',
    }] }]);
    const a = affector.mount(p, 'source-a')!;
    const b = affector.mount(p, 'source-b')!;
    expect(gain()).toBe(40);
    affector.unmount(a.instanceId);
    expect(gain()).toBe(20);
    state.resources.input = 17;
    gameNum.onResourceChanged('input');
    expect(gain()).toBe(34);
    affector.unmount(b.instanceId);
    expect(gain()).toBe(0);
  });
});
