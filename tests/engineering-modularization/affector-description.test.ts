import { describe, expect, it } from 'vitest';
import { normalizeAffectorRule } from '../../src/engine/contracts/affector-normalize';
import { describeAffectorBundle } from '../../src/engine/effect/affector-text';
import type { AffectorGroup } from '../../src/engine/contracts/affector';

describe('Affector author and player summaries', () => {
  it('displays continuous services and conditioned grants, retaining destination privacy for players', () => {
    const group: AffectorGroup = {
      condition: { type: 'AND', conditions: [{ target: 'flag', key: 'shared', comparator: '==', value: 1 }] },
      affectors: [
        { kind: 'flow', flow: { resource: 'base:resource:credit', value: 10 } },
        { kind: 'service', id: 'user-theme.editor' },
        { kind: 'graph', graphId: 'base:graph:foundation', nodeId: 'hidden-node',
          condition: { type: 'AND', conditions: [{ target: 'flag', key: 'gate', comparator: '==', value: 1 }] } },
      ],
    };
    const rule = normalizeAffectorRule(group);
    const player = describeAffectorBundle(rule, (_type, id) => id, { describeCondition: c => JSON.stringify(c) });
    expect(player[0]).toContain('shared');
    expect(player[0]).not.toContain('gate');
    expect(player[1]).toContain('开放主题编辑权限');
    expect(player[2]).toContain('gate');
    expect(player[2]).not.toContain('hidden-node');
    const author = describeAffectorBundle(rule, (_type, id) => id, { revealGrantTarget: true });
    expect(author[2]).toContain('hidden-node');
  });
  it('shows legacy team grants without an empty effect row', () => {
    expect(describeAffectorBundle({ entries: [{ effects: [] }], capabilities: [{ kind: 'service', id: 'user-theme.editor', mode: 'enable' }] }, (_type, id) => id)).toEqual(['开放主题编辑权限']);
  });
});
