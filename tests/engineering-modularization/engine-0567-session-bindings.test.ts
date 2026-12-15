import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readProject } from '../../src/data-services/datapack/project-source';
import { gameplayBShieldExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import { buildMapRestoreBinding, buildOperationRestoreBinding, readSelectedOrigins } from '../../src/arona-clicker/runtime/session-restore-bindings';
import type { OperationResolvedContent } from '../../src/arona-clicker/contracts/operation/operation-content-resolver';

const text = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const digest = async (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const map = gameplayBShieldExampleMap;

async function source(recordId: string, modName: string, path: string) {
  const manifest = {
    formatVersion: 2, modName, name: modName, version: '1',
    dependencies: [], definitions: [path], order: {},
  };
  return {
    recordId, revision: 1, label: modName,
    project: await readProject(new FolderPackSource([
      { path: 'datapack.json', read: async () => text(manifest) },
      { path, read: async () => text({ maps: [map] }) },
    ], true)),
  };
}

describe('0567 session source binding', () => {
  it('uses the chosen declaration, ignores file moves, and rejects same-name record replacement', async () => {
    const lower = await source('record-base', 'base', 'base.json');
    const over = await source('record-test', 'testing', 'rule.json');
    const moved = await source('record-test', 'testing', 'moved.json');
    const at = (primary: typeof lower, deps: typeof lower[], epoch: string) =>
      readSelectedOrigins(createAuthoringProjectIndex([primary, ...deps], 'link')!, new Map([['record-test', epoch]]));
    const build = (originOf: ReturnType<typeof at>) => buildMapRestoreBinding(map.id, { resolve: () => map }, {
      ruleVersion: 'rules-1', originOf, digest,
    });
    const original = await build(at(lower, [over], 'first-life'));
    const move = await build(at(lower, [moved], 'first-life'));
    const replaced = await build(at(lower, [over], 'new-life'));
    const uncovered = await build(at(lower, [], 'first-life'));
    expect(original).toEqual(move);
    expect(original?.rulesDigest).toBe(replaced?.rulesDigest);
    expect(original?.logicalOrigin).not.toBe(replaced?.logicalOrigin);
    expect(original?.logicalOrigin).not.toBe(uncovered?.logicalOrigin);
  });

  it('includes the actual selected Operation dependency identities, not only its declared resumeVersion', async () => {
    const resolved: OperationResolvedContent = {
      eventDefinition: {
        id: 'test:op', resumeVersion: 2, maxLocationVisits: 2, initialLocationId: 'place-a', playerRouteState: { playerCost: 0 },
        tracks: [], factIds: [], knownFactIds: [],
        itemIds: [], heldItemIds: [], actors: [],
        locations: [{ id: 'place-a', stage: 'scene', enabledActionIds: [], combinationRules: [], routeEdges: [] }],
      },
      participants: [], actionDefinitions: [], studentProfiles: [], studentSkillRules: [],
    };
    const old = () => 'owner-1';
    const option = (originOf: typeof old) => buildOperationRestoreBinding(
      'test:op', { resolve: () => resolved }, { ruleVersion: 'rules-1', originOf, digest },
    );
    const original = await option(old);
    const next = await buildOperationRestoreBinding('test:op', { resolve: () => resolved }, {
      ruleVersion: 'rules-1', originOf: table => table === 'operationLocations' ? 'owner-2' : 'owner-1', digest,
    });
    expect(original?.rulesDigest).toBe(next?.rulesDigest);
    expect(original?.declaredVersion).toBe(next?.declaredVersion);
    expect(original?.dependencies).not.toEqual(next?.dependencies);
  });
});
