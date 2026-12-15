import { createHash } from 'node:crypto';

export const PROFILE_SEED = 572;
export const ROUTE_WRITES = 500;
export const PLAY_FRAMES = 10;
export const CREDIT = 'base:resource:credit';
export const PROFILE_ENGINE_BASE = '490d93f09c5f2e4a30ab5a5430d4acbf97d3da23';

export interface ProfileCase {
  readonly packs: 1 | 10;
  readonly items: 100 | 1000;
  readonly distribution: 'sparse' | 'hot';
}

export const PROFILE_CASES: readonly ProfileCase[] = [1, 10].flatMap(packs =>
  [100, 1000].flatMap(items => ['sparse', 'hot'].map(distribution => ({
    packs: packs as ProfileCase['packs'],
    items: items as ProfileCase['items'],
    distribution: distribution as ProfileCase['distribution'],
  }))));

export function profileKey(input: ProfileCase): string {
  return [input.packs, input.items, input.distribution].join('/');
}

export function profileDigest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

/** Use current manifest format and stable inputs. Nothing reads the real user's files. */
export function fixtureFiles(input: ProfileCase) {
  const size = input.items / input.packs;
  return Array.from({ length: input.packs }, (_, packIndex) => {
    const modName = 'bench' + String(packIndex).padStart(2, '0');
    const items = Array.from({ length: size }, (_, row) => ({
      id: modName + ':item:paper_' + String(row).padStart(4, '0'),
      name: 'Profile paper ' + (size * packIndex + row),
      description: 'No effects; profile fixture ' + PROFILE_SEED,
      maxStack: 99, rarity: 'common', type: 'material',
    }));
    const manifest = {
      formatVersion: 2, name: modName, modName, version: '1',
      dependencies: ['base'], definitions: ['items.json'],
      order: { items: items.map(item => item.id) },
    };
    return {
      id: modName + '@1',
      files: [
        { path: 'datapack.json', text: JSON.stringify(manifest) },
        { path: 'items.json', text: JSON.stringify({ items }) },
      ],
    };
  });
}

export function routeInput(input: ProfileCase, index: number): string {
  return 'profile:resource:' + (input.distribution === 'hot' ? 0 : (37 * index + PROFILE_SEED) % input.items);
}

export function writeInput(input: ProfileCase, index: number): string {
  return 'profile:resource:' + (input.distribution === 'hot' ? 0 : index % input.items);
}
