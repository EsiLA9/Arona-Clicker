import { writeZipArchive, jsonArchiveEntry } from '../../src/data-services/archive/archive-writer';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { checkCurrentFragment } from '../../src/data-services/authoring/schema/read';
import { describe, expect, it } from 'vitest';
import { normalizeAffectorRule, normalizeOwnedAffectorRules, normalizeWearableAffectorRules } from '../../src/engine/contracts/affector-normalize';
import type { Affector, AffectorGroup, AffectorBundle } from '../../src/engine/contracts/affector';
import type { ConditionGroup } from '../../src/engine/contracts/expression';
import { collectDefinitionReferences } from '../../src/data-services/registry/runtime-content-reference-rules';

const shared: ConditionGroup = { type: 'AND', conditions: [{ target: 'hasEnh', key: 'base:enhancement:test', comparator: '>=', value: 1 }] };
const child: ConditionGroup = { type: 'OR', conditions: [{ target: 'flag', key: 'test', comparator: '==', value: 1 }] };
const flow: Affector = { kind: 'flow', flow: { resource: 'base:resource:test', value: 2, target: { kind: 'spot', id: 'base:spot:x' } } };
const graph: Affector = { kind: 'graph', graphId: 'base:areamap:test', nodeId: 'base:local:node', condition: child };
const group: AffectorGroup = { label: '调查许可', condition: shared, affectors: [flow, graph] };

describe('authored continuous affordances', () => {
  it('compiles ordinary and grouped rules without mutating the source or inventing identity', () => {
    const before = structuredClone(group);
    const result = normalizeOwnedAffectorRules({ affectors: [flow], affectorBundles: [group] });
    expect(result.map(row => row.grantKey)).toEqual(['0', 'bundle:0']);
    expect(result[0].rule.entries).toEqual([{ effects: [], flows: [flow.flow] }]);
    expect(result[1].rule.entries[0]).toEqual({ effects: [], condition: shared, flows: [flow.flow] });
    expect(result[1].rule.entries[1]).toMatchObject({
      condition: { type: 'AND', conditions: [shared, child] },
      capabilities: [{ kind: 'graph', graphId: graph.graphId, nodeId: graph.nodeId, mode: 'enable' }],
    });
    expect(group).toEqual(before);
    expect(normalizeWearableAffectorRules([flow, group]).map(row => row.grantKey)).toEqual(['0','1']);
  });
  it('preserves legacy declarations instead of duplicating capabilities or activation operations', () => {
    const legacy: AffectorBundle = { entries: [{ effects: [], condition: shared }, { effects: [], condition: child }], capabilities: [{ kind: 'service', id: 'user-theme.editor', mode: 'enable' }] };
    expect(normalizeAffectorRule(legacy)).toBe(legacy);
  });
  it.each([
    {}, { affectors: [] }, { affectors: [group] }, { kind: 'other' },
    { ...graph, flow: flow.flow }, { kind: 'service', id: '' },
    { kind: 'flow' }, { kind: 'spot-max-level', effect: { op: 'addResource', target: 'base:resource:test', value: 1 } },
  ])('rejects invalid declarations %j', invalid => {
    expect(() => normalizeAffectorRule(invalid as never)).toThrow();
  });
  it('indexes authored paths and never treats a map-local node ID as a global reference', () => {
    const refs = collectDefinitionReferences({ definitionKind: 'items', fullId: 'base:item:permit' }, { affectorBundles: [group] }, []);
    expect(refs.map(({ path, value }) => [path, value])).toEqual(expect.arrayContaining([
      ['$.affectorBundles[0].condition.conditions[0].key', 'base:enhancement:test'],
      ['$.affectorBundles[0].affectors[0].flow.resource', flow.flow.resource],
      ['$.affectorBundles[0].affectors[0].flow.target.id', 'base:spot:x'],
      ['$.affectorBundles[0].affectors[1].graphId', graph.graphId],
    ]));
    expect(refs.some(row => row.value === graph.nodeId && row.scope !== 'local')).toBe(false);
  });
});
it('uses the current author shape through actual ZIP ingestion', async () => {
  const item = { id: 'proof:item:permit', name: 'Permit', description: '', maxStack: 2, rarity: 'common', type: 'key', affectors: [flow], affectorBundles: [group] };
  const good = { items: [item] };
  expect(checkCurrentFragment(good)).toEqual([]);
  const zip = (value: unknown) => writeZipArchive({ entries: [
    jsonArchiveEntry('datapack.json', { formatVersion: 2, definitions: ['content.json'], modName: 'proof', name: 'Proof', version: '1', order: { items: ['proof:item:permit'] } }),
    jsonArchiveEntry('content.json', value),
  ] });
  await expect(parsePackFromZipBuffer(await zip(good))).resolves.toMatchObject({ ignoredCount: 0 });
  const malformed = { items: [{ ...item, affectorBundles: [{ ...group, affectors: [{ kind: 'graph', graphId: graph.graphId }] }] }] };
  expect(checkCurrentFragment(malformed).length).toBeGreaterThan(0);
  await expect(parsePackFromZipBuffer(await zip(malformed))).rejects.toMatchObject({ diagnostics: expect.arrayContaining([
    expect.objectContaining({ path: 'content.json', documentPointer: expect.stringContaining('affectorBundles') }),
  ]) });
});