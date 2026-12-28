import { describe, expect, it } from 'vitest';
import { validateAffectorBundle } from '../../src/engine/contracts/affector-validation';
import { AffectorEngine } from '../../src/engine/effect/affector-engine';
import { decodeTimedAffectorEffects, timedRuleSignature } from '../../src/engine/effect/timed-affector';
import { EventBus } from '../../src/engine/core/event-bus';
import { ConditionSystem } from '../../src/engine/expression/condition-system';
import type { AffectorBindRequest, AffectorBundle } from '../../src/engine/contracts/affector';
import type { AffectorRuntimeState } from '../../src/engine/contracts/state-query';
import type { TimedAffectorRequest } from '../../src/engine/contracts/timed-affector';

function fixture() {
  const calls: string[] = [];
  const state = { activeInit: 'world', totalFrames: 0, resources: { input: 0 }, inventory: {} } as unknown as AffectorRuntimeState;
  const engine = new AffectorEngine(new ConditionSystem(), {
    applyEffects: effects => calls.push(...effects.map(e => e.target)),
    changeResource: () => 0,
  }, new EventBus());
  engine.setState(state);
  engine.reconcileMounts();
  const request = (rule: AffectorBundle, grantKey = '0'): AffectorBindRequest => ({
    source: { ownerScope: { kind: 'init', initId: 'world' }, family: 'fixture', owner: ['owner'], grantKey },
    host: { kind: 'fixture', id: 'host' },
    rule,
  });
  const queue = (input: TimedAffectorRequest) => {
    const draft = engine.beginDraft();
    const serial = engine.queueTimedGrant(input);
    draft.commit();
    return serial;
  };
  const frame = (n: number) => {
    state.totalFrames = n;
    const draft = engine.beginDraft();
    const transition = engine.openTimedFrame(n);
    draft.commit();
    return transition;
  };
  return { engine, calls, state, request, queue, frame };
}

function timed(f: ReturnType<typeof fixture>, policy: TimedAffectorRequest['terms']['policy'], count = 2, value = 1): TimedAffectorRequest {
  const rule: AffectorBundle = { label: 'display', entries: [{ label: 'display', effects: [], flows: [{ resource: 'gold', value }] }] };
  return { ...f.request(rule), target: { kind: 'root' },
    terms: { grantKey: '0', stackGroup: 'group', policy, duration: { kind: 'frames', count }, binding: 'independentOfOwner' } };
}

describe('inline Affector runtime identity and timed grants', () => {
  it('validates capability mode and identifiers without resolving business references', () => {
    const base = { entries: [{ effects: [] }] };
    const validate = (capabilities: unknown) => validateAffectorBundle({ ...base, capabilities } as AffectorBundle);
    expect(() => validate([ { kind: 'service', id: 'some.service', mode: 'enable' },
      { kind: 'graph', graphId: 'graph', nodeId: 'node', mode: 'enable' } ])).not.toThrow();
    expect(() => validate([{ kind: 'service', id: ' ', mode: 'enable' }])).toThrow('InvalidAffectorServiceCapability');
    expect(() => validate([{ kind: 'graph', graphId: 'graph', nodeId: '', mode: 'enable' }])).toThrow('InvalidAffectorGraphCapability');
    expect(() => validate([{ kind: 'service', id: 'valid', mode: 'disable' }])).toThrow('InvalidAffectorCapabilityMode');
    expect(() => validate([{ kind: 'bogus', mode: 'enable' }])).toThrow('InvalidAffectorCapabilityKind');
  });

  it('uses positions, not missing or duplicated labels, to track activation and tick order', () => {
    const f = fixture();
    const bundle: AffectorBundle = { label: 'same', entries: [
      { label: 'same', effects: [], perTickEffects: [{ op: 'addResource', target: 'first', value: 1 }] },
      { label: 'same', effects: [], condition: { type: 'AND', conditions: [
        { target: 'resource', key: 'input', comparator: '>=', value: 1 },
      ] }, perTickEffects: [{ op: 'addResource', target: 'second', value: 1 }] },
      { effects: [], perTickEffects: [{ op: 'addResource', target: 'third', value: 1 }] },
    ] };
    const first = f.engine.mount(f.request(bundle, '2'));
    const second = f.engine.mount(f.request(bundle, '10'));
    expect(first.instanceId).not.toBe(second.instanceId);
    expect(first.activeEntryIndices).toEqual([0, 2]);
    const renamed = { ...bundle, label: 'another', entries: bundle.entries.map(entry => ({ ...entry, label: 'same-again' })) };
    expect(f.engine.mount(f.request(renamed, '2')).instanceId).toBe(first.instanceId);
    expect(timedRuleSignature(bundle)).toBe(timedRuleSignature(renamed));
    expect(f.engine.getActiveInstances().map(row => row.instanceId)).toEqual([first.instanceId, second.instanceId]);
    f.state.resources.input = 1;
    f.engine.recheckAll();
    expect(f.engine.getInstance(first.instanceId)?.activeEntryIndices).toEqual([0, 1, 2]);
    f.engine.applyActiveEffects();
    expect(f.calls).toEqual(['first', 'second', 'third', 'first', 'second', 'third']);
  });

  it('refreshes in place through a label rename, then expires exactly once', () => {
    const f = fixture();
    const grant = timed(f, 'refresh');
    f.queue(grant);
    expect(f.frame(1).requests[0].status).toBe('attached');
    const first = f.engine.getActiveInstances()[0].instanceId;
    f.queue({ ...grant, rule: { ...grant.rule, label: 'renamed' } });
    expect(f.frame(2).requests[0].status).toBe('refreshed');
    expect(f.engine.getActiveInstances()[0].instanceId).toBe(first);
    expect(f.frame(3).expired).toEqual([]);
    expect(f.frame(4).expired).toEqual([1]);
    expect(f.engine.getActiveInstances()).toEqual([]);
  });

  it('replaces and independently stacks inline bundles without a named table', () => {
    const replace = fixture();
    replace.queue(timed(replace, 'replace', 3, 1));
    replace.frame(1);
    const first = replace.engine.getActiveInstances()[0].instanceId;
    replace.queue(timed(replace, 'replace', 3, 2));
    replace.frame(2);
    expect(replace.engine.getActiveInstances()).toHaveLength(1);
    expect(replace.engine.getActiveInstances()[0].instanceId).not.toBe(first);
    const independent = fixture();
    independent.queue(timed(independent, 'independent', 3));
    independent.queue(timed(independent, 'independent', 3));
    independent.frame(1);
    expect(independent.engine.getActiveInstances()).toHaveLength(2);
  });

  it('accepts only label edits across restore; fingerprints and authority reject semantic tampering', () => {
    const f = fixture();
    const original = timed(f, 'refresh');
    f.queue(original);
    f.frame(1);
    const saved = structuredClone(f.engine.captureTimedEffects(1));
    const context = { initId: 'world', totalFrames: 1,
      validateBinding: (request: TimedAffectorRequest) => {
        if (timedRuleSignature(request.rule) !== timedRuleSignature(original.rule)) throw new Error('UnauthorizedRule');
      } };
    const renamed = structuredClone(saved);
    renamed.rows[0].rule.label = 'new label';
    renamed.rows[0].rule.entries[0].label = 'new entry label';
    const prepared = decodeTimedAffectorEffects(renamed, context);
    const candidate = fixture();
    candidate.state.totalFrames = 1;
    candidate.engine.restoreTimedEffects(prepared);
    expect(candidate.engine.getActiveInstances()).toHaveLength(1);
    const changed = structuredClone(saved);
    changed.rows[0].rule.entries[0].flows![0].value = 100;
    expect(() => decodeTimedAffectorEffects(changed, context)).toThrow('MissingOrChangedTimedRule');
    const forged = { ...changed, rows: changed.rows.map(row => ({ ...row, ruleSignature: timedRuleSignature(row.rule) })) };
    expect(() => decodeTimedAffectorEffects(forged, context)).toThrow('UnauthorizedRule');
  });
});
