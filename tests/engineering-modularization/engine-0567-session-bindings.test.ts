import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readProject } from '../../src/data-services/datapack/project-source';
import { ruinsFieldTripMap } from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import { buildMapRestoreBinding, readSelectedOrigins } from '../../src/arona-clicker/runtime/session-restore-bindings';

const text = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
// This binding fixture isolates map ownership: player-level sources are validated in field-trip-content.test.ts.
const map={...ruinsFieldTripMap,fieldTrip:{...ruinsFieldTripMap.fieldTrip,cards:ruinsFieldTripMap.fieldTrip.cards.map(({characterIds,gearIds,skillIds,...card})=>card)}};
const digest = async (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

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
    const build = (originOf: ReturnType<typeof at>) => buildMapRestoreBinding(map.id, { resolveFieldTrip: () => map }, {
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

  it('binds the actual sequence and local card rules, not only its declared resumeVersion', async () => {
    const old = await buildMapRestoreBinding(map.id, {resolveFieldTrip:()=>map}, {
      ruleVersion:'rules-1', originOf:()=> 'owner-1', digest,
    });
    const changed = {...map,fieldTrip:{...map.fieldTrip,locations:[...map.fieldTrip.locations].reverse()}};
    const updated = await buildMapRestoreBinding(map.id,{resolveFieldTrip:()=>changed},{
      ruleVersion:'rules-1',originOf:()=> 'owner-1',digest,
    });
    expect(updated?.declaredVersion).toBe(old?.declaredVersion);
    expect(updated?.logicalOrigin).toBe(old?.logicalOrigin);
    expect(updated?.rulesDigest).not.toBe(old?.rulesDigest);
  });
});
