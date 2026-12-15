import { expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { createProductPackageLibrary } from '../../src/arona-clicker/content/package-library';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { buildContent, type PreparedContent } from '../../src/data-services/datapack/content-build';
import { Registry } from '../../src/data-services/registry/registry';

it('materializes fixed effective content in independent games without replaying package loads', () => {
  const packages = createProductPackageLibrary();
  const records = packages.recordsForConfiguration(packages.configuration());
  const load = vi.spyOn(Registry.prototype, 'load');
  try {
    const build = buildContent(records.map(record => ({ record })), 'prepare');
    expect(build.kind, build.report.problems.join('\n')).toBe('prepared');
    if (build.kind !== 'prepared') throw new Error('unexpected build result');
    expect(load).toHaveBeenCalledTimes(records.length);
    expect(build).not.toHaveProperty('registry');
    const first = new GameInstance();
    const second = new GameInstance();
    const third = new GameInstance();
    try {
      first.bindContent(build.content, { enterDefaultInit: false });
      second.bindContent(build.content, { enterDefaultInit: false });
      expect(load).toHaveBeenCalledTimes(records.length);
      const [spot] = defaultDatapack.spots;
      const areasA = first.registry.areas;
      expect(first.registry).not.toBe(second.registry);
      expect(first.registry.spots.get(spot.id)).not.toBe(second.registry.spots.get(spot.id));
      expect(first.registry.spots.get(spot.id)).not.toBe(spot);
      expect(first.registry.characters).not.toBe(second.registry.characters);
      expect(first.characterSystem.getAll().map(row => row.id)).toEqual([...first.registry.characters.keys()]);
      // Exercise a nested runtime definition mutation, not just Map identity.
      const local = first.registry.spots.get(spot.id)!;
      local.tags.push(['prepared-test']);
      expect(second.registry.spots.get(spot.id)?.tags).toEqual(spot.tags);
      first.dispose();
      third.bindContent(build.content, { enterDefaultInit: false });
      expect(load).toHaveBeenCalledTimes(records.length);
      expect(third.registry.spots.get(spot.id)?.tags).toEqual(spot.tags);
      expect(second.registry.areas).not.toBe(areasA);
      expect(first.state.activeInit).toBe('');
      expect(second.running).toBe(false);
      expect(() => second.bindContent(build.content)).toThrow('不能重复绑定');
    } finally {
      second.dispose();
      third.dispose();
    }
  } finally { load.mockRestore(); }
});

it('blocks forged installation material', () => {
  const game = new GameInstance();
  try {
    const forged = { ruleVersion: 'ac-effective-1', packOrder: ['base'] } as unknown as PreparedContent;
    expect(() => game.bindContent(forged)).toThrow('未收到可安装');
    expect(game.registry.areas.size).toBe(0);
  } finally { game.dispose(); }
});
