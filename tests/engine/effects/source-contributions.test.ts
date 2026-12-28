import { describe, expect, test } from 'vitest';
import type { AffectorBindRequest, AffectorBundle } from '../../../src/engine/contracts/affector';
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
    spotLevels: { S: 1, T: 1 }, unlockedEnhancements: [],
    flags: {}, storyLog: [], activeInit: 'I',
  };
  const registry = {
    items: new Map<string, { affectors: AffectorBundle[] }>(),
    enhancements: new Map(),
    spots: new Map([['S', { id: 'S', areaId: 'A' }], ['T', { id: 'T', areaId: 'A' }]]),
    areas: new Map([['A', { id: 'A', initId: 'I' }]]),
    inits: new Map([['I', { id: 'I' }]]),
    effectiveSpotTags: (_id: string) => [['base:work', 'left'], ['base:work', 'right']],
  };
  const affector = new AffectorEngine(new ConditionSystem(), { applyEffects() {}, changeResource() { return 0; } }, bus);
  affector.setState(state);
  const gameNum = new GameNumSystem({ valueSystem: new ValueSystem(), registry, affectorEngine: affector, eventBus: bus });
  gameNum.buildAll(state);
  const gain = (resource = 'credit') => gameNum.evaluateResourceGain(resource, state);
  const mount = (rule: AffectorBundle, id: string) => affector.mount(binding(rule, id));
  return { bus, state, registry, affector, gameNum, gain, mount };
}

function flat(kind: 'spot' | 'area' | 'init' | 'global', id: string, amount: ZoneModifierDecl['value'], resource?: string): ZoneModifierDecl {
  return { target: { kind: 'entity', ref: { kind, id } }, category: 'flat', value: amount, resource };
}
const pack = (label: string, entries: AffectorBundle['entries']): AffectorBundle => ({ label, entries });
const binding = (rule: AffectorBindRequest['rule'], id: string): AffectorBindRequest => ({
  rule, source: { grantKey: 'grant', ownerScope: { kind: 'account' }, family: 'test', owner: [id] },
  host: { kind: 'spot', id: 'S' },
});

describe('Affector contribution projection', () => {
  test('same target/resource/type rows are independent, including multiple rows in one entry', () => {
    const { affector, gameNum, gain, mount } = runtime();
    const instance = mount(pack('two-entries', [
      { label: 'first', effects: [], zoneModifiers: [flat('spot', 'S', 2), flat('spot', 'S', 4)] },
      { label: 'second', effects: [], zoneModifiers: [flat('spot', 'S', 3)] },
    ]), 'source')!;
    expect(gain()).toBe(9);
    gameNum.onAffectorInstancesChanged([instance.instanceId, instance.instanceId]);
    expect(gain()).toBe(9);
    affector.unmount(instance.instanceId);
    expect(gain()).toBe(0);
  });

  test('duplicate changed ids do not append the same flow twice', () => {
    const { affector, gameNum, gain, mount } = runtime();
    const instance = mount(pack('flow', [
      { label: 'first', effects: [], flows: [{ resource: 'credit', value: 2 }] },
    ]), 'source')!;
    expect(gain()).toBe(2);
    gameNum.onAffectorInstancesChanged([instance.instanceId, instance.instanceId]);
    expect(gain()).toBe(2);
  });

  test('root and typed wildcards count once per matching resource and node', () => {
    const { gain, mount } = runtime();
    mount(pack('root', [
      { label: 'first', effects: [], zoneModifiers: [
        flat('global', '*', 2, 'credit'), flat('spot', '*', 3, 'credit'),
        flat('area', 'A', 5, 'credit'), flat('init', 'I', 7, 'credit'),
      ] },
    ]), 'source');
    expect(gain()).toBe(20);
    expect(gain('other')).toBe(0);
  });

  test('a tagged expression invalidates a warmed root after one of two sources is detached', () => {
    const { affector, gameNum, gain, state, mount } = runtime();
    const resource = Expr.val(value('res', { resource: 'input' }));
    const p = pack('tagged', [{ label: 'first', effects: [], zoneModifiers: [{
      target: { kind: 'tag', tag: ['base:work'] }, category: 'flat', value: resource, resource: 'credit',
    }] }]);
    const a = mount(p, 'source-a')!;
    const b = mount(p, 'source-b')!;
    expect(gain()).toBe(40);
    affector.unmount(a.instanceId);
    expect(gain()).toBe(20);
    state.resources.input = 17;
    gameNum.onResourceChanged('input');
    expect(gain()).toBe(34);
    affector.unmount(b.instanceId);
    expect(gain()).toBe(0);
  });

  test('logical holder reconciliation is idempotent; an exact old mount cannot detach its replacement', () => {
    const { affector, gain, mount } = runtime();
    const p = pack('shared', [{ label: 'row', effects: [], zoneModifiers: [flat('spot', 'S', 2)] }]);
    const A = binding(p, 'A:@');
    const a = mount(p, 'A:@');
    const b = mount(p, 'B');
    expect(affector.mount(A)).toBe(a);
    expect(affector.getSourceMounts(A.source)).toEqual([a]);
    expect(gain()).toBe(4);
    expect(affector.unmount(a.instanceId)).toBe('removed');
    expect(affector.unmount(a.instanceId)).toBe('already-removed');
    expect(affector.getInstance(a.instanceId)).toBeUndefined();
    expect(gain()).toBe(2);
    const next = affector.mount(A);
    expect(next.instanceId).not.toBe(a.instanceId);
    expect(affector.unmount(a.instanceId)).toBe('already-removed');
    expect(affector.getInstance(b.instanceId)).toBe(b);
    expect(gain()).toBe(4);
    expect(affector.revokeSource(A.source)).toBe(1);
    expect(gain()).toBe(2);
    affector.disposeRuntime();
    expect(affector.unmount(b.instanceId)).toBe('stale-scope');
    expect(gain()).toBe(0);
  });

  test('an abandoned draft restores the exact mount and its reverse expression readers', () => {
    const { affector, gain, mount } = runtime();
    const def = pack('draft', [{ label: 'row', effects: [], flows: [{ resource: 'credit', value: 2 }] }]);
    const before = mount(def, 'A');
    expect(gain()).toBe(2);
    const draft = affector.beginDraft();
    affector.unmount(before.instanceId);
    const tentative = mount(def, 'B');
    expect(gain()).toBe(2);
    draft.rollback();
    expect(affector.getInstance(before.instanceId)).toBe(before);
    expect(affector.getInstance(tentative.instanceId)).toBeUndefined();
    expect(mount(def, 'B').instanceId).not.toBe(tentative.instanceId);
    expect(gain()).toBe(4);
  });

  test('cross instance handles and same-value source metadata do not identify mounts', () => {
    const first = runtime(); const second = runtime();
    const def = pack('shared', [{ label: 'row', effects: [], flows: [{ resource: 'credit', value: 1 }] }]);
    const a = first.mount(def, 'A'); const b = second.mount(def, 'A');
    expect(a.instanceId).not.toBe(b.instanceId);
    expect(second.affector.unmount(a.instanceId)).toBe('stale-scope');
    expect(first.gain()).toBe(1); expect(second.gain()).toBe(1);
  });
});
