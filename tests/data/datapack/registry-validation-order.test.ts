import { expect, test } from 'vitest';
import { mergeFragments, parseFragment } from '../../../src/data-services/datapack/fragment-parser';
import { Registry, RegistryError } from '../../../src/data-services/registry/registry';
import { validateDatapack } from '../../../src/data-services/registry/registry-validate';

const initId = 'demo:init:world', areaId = 'demo:area:town', storyId = 'demo:story:welcome';
const entryId = 'demo:activestory:welcome', mapId = 'demo:map:walk', itemId = 'demo:item:key';
const picId = 'demo:cover(pic):town', dirId = 'demo:story-directory:town';
function rows() {
  return {
    name: 'Demo', version: '1',
    inits: [{ id: initId, name: 'World', description: '', defaultAreas: [areaId] }],
    areas: [{ id: areaId, initId, name: 'Town', description: '', defaultSpots: [] }],
    stories: [{ id: storyId, initId, name: 'Welcome', startContext: { type: 'area', areaId }, stages: {}, nodes: [], directoryId: dirId }],
    activeStories: [{ id: entryId, storyId, activation: { kind: 'active' }, availableInits: [initId], triggerCondition: { type: 'AND', conditions: [] } }],
    characters: [{ id: 'student', name: 'Student', displayName: 'Student', school: 'Demo', rarity: '1', description: '' }],
    maps: [{ id: mapId, name: 'Walk', resumeVersion: 1,
      fieldTrip: {
        party: { unit: { kind: 'student', hp: 1, sCost: 0, capacity: 6 }, cardIds: ['prepare'] },
        cards: [{ id: 'prepare', name: 'Prepare', kind: 'normal', characterIds: ['student'],
          target: { kind: 'owner', retarget: false }, cost: 0,
          actions: [{ type: 'recover', target: 'self', resource: 'sCost', amount: 1 }] }],
        locations: [{ id: 'town', name: 'Town', scenes: [
          { id: 'a', name: 'A', objective: 'Prepare', line: 'Prepare.', themes: [], units: [], goal: { kind: 'rest', limit: 1 } },
          { id: 'b', name: 'B', objective: 'Return', line: 'Done.', themes: [], units: [], goal: { kind: 'end' } },
        ] }],
      } }],
    items: [{ id: itemId, name: 'Key', description: '', rarity: 'common', type: 'key', maxStack: 1 }],
    pics: [{ id: picId, src: 'zip:assets/town.svg' }],
    storyDirectories: [{ id: dirId, initId, title: 'Town', coverPicId: picId }],
  };
}
function pack(raw = rows()) {
  return { ...mergeFragments([parseFragment('world.json', JSON.stringify(raw))]), modName: 'demo' };
}
function firstError(fn: () => void): Error {
  try { fn(); } catch (error) { if (error instanceof Error) return error; throw error; }
  throw new Error('Expected failed validation');
}

test('fragment → static declaration validation → registry index installation, without a game instance', () => {
  const data = pack();
  expect(() => validateDatapack(data)).not.toThrow();
  const registry = new Registry();
  const mapsView = registry.maps;
  registry.load(data);
  expect(registry.areasOfInit(initId)).toEqual([areaId]);
  expect(registry.stories.get(storyId)).toEqual(data.stories[0]);
  expect(registry.storyEntries.get(entryId)).toEqual(data.activeStories[0]);
  expect(registry.maps.get(mapId)).toEqual(data.maps![0]);
  expect(registry.items.get(itemId)).toEqual(data.items[0]);
  expect(registry.picsOfKind('cover')).toEqual([picId]);
  const installation = registry.captureInstallation();
  registry.clear();
  expect(mapsView.size).toBe(0);
  installation.bind(registry);
  expect(registry.maps).toBe(mapsView);
  expect(registry.maps.get(mapId)).toEqual(data.maps![0]);
  expect(registry.areasOfInit(initId)).toEqual([areaId]);
});

test('keeps fail-first declaration diagnostics, including duplicates before map and story checks', () => {
  const invalid = rows();
  invalid.items.push({ ...invalid.items[0] });
  invalid.maps[0].fieldTrip.party.cardIds = ['missing'];
  invalid.activeStories[0].storyId = 'demo:story:missing';
  let error = firstError(() => validateDatapack(pack(invalid)));
  expect(error).toBeInstanceOf(RegistryError);
  expect(error.message).toBe('Duplicate item id: "demo:item:key"');
  invalid.items.pop();
  error = firstError(() => validateDatapack(pack(invalid)));
  expect(error.message).toBe('Map "demo:map:walk".fieldTrip.party.cardIds 未定义 ID missing');
  invalid.maps[0].fieldTrip.party.cardIds = ['prepare'];
  invalid.maps[0].fieldTrip.cards[0].characterIds = ['missing'];
  error = firstError(() => validateDatapack(pack(invalid)));
  expect(error.message).toBe('Map "demo:map:walk".fieldTrip.cards[0].characterIds 未定义 ID missing');
  invalid.maps[0].fieldTrip.cards[0].characterIds = ['student'];
  error = firstError(() => validateDatapack(pack(invalid)));
  expect(error.message).toBe('Story entry "demo:activestory:welcome" references unknown story: "demo:story:missing"');
});

test('checks missing directory cover references before merging, and preserves the existing installation', () => {
  const registry = new Registry();
  registry.load(pack());
  const before = registry.captureInstallation().facts();
  const invalid = rows();
  invalid.pics = [];
  invalid.storyDirectories[0].coverPicId = 'demo:cover(pic):absent';
  const error = firstError(() => registry.load(pack(invalid)));
  expect(error.message).toBe('故事目录资料无效：demo:story-directory:town');
  expect(registry.captureInstallation().facts()).toEqual(before);
  expect(() => registry.validate(pack())).not.toThrow();
  expect(registry.captureInstallation().facts()).toEqual(before);
});
