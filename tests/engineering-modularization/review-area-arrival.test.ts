import { expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { loadAreaMapDemoPack } from '../../src/ui/development/area-map-demo-pack';

const prefix = 'area-map-demo:';
const init = prefix + 'init:demo';
const a = prefix + 'area:a';
const b = prefix + 'area:b';

it('A0 / R1: the actual developer AreaMap first arrival prepares a Story and publishes one committed arrival', async () => {
  const game = new GameInstance();
  const { datapack } = await loadAreaMapDemoPack();
  const commands = createGameCommands(game);
  let first = true;
  const snapshots: { area: string | undefined; visited: boolean; request: boolean }[] = [];
  try {
    game.init([datapack]);
    expect(commands.resumeInit(init)).toBe(true);
    expect(game.state.currentAreaId).toBe(a);
    game.eventBus.observe('areaEntered', event => {
      if (event.areaId !== b || !first) return;
      snapshots.push({ area: game.state.currentAreaId, visited: (game.state.visitedAreas ?? []).includes(b),
        request: (game.state.storyEffectStarts ?? []).some(row => row.entryId === prefix + 'activestory:arrival') });
    });
    const arrival = vi.fn();
    game.eventBus.observe('storyTriggered', arrival);
    let failure: string | undefined;
    try { commands.travelToArea(b); }
    catch (error) { failure = error instanceof Error ? error.message : String(error); }
    await Promise.resolve();
    expect({ failure, area: game.state.currentAreaId, visited: (game.state.visitedAreas ?? []).includes(b), snapshots })
      .toEqual({ failure: undefined, area: b, visited: true, snapshots: [{ area: b, visited: true, request: true }] });
    first = false;
    await vi.waitFor(() => expect(arrival).toHaveBeenCalledTimes(1));
  } finally { game.dispose(); }
});

it('A0 control: travel without an authored Story can reach the shopping centre from the same map', async () => {
  const game = new GameInstance();
  try {
    game.init([(await loadAreaMapDemoPack()).datapack]);
    const commands = createGameCommands(game);
    expect(commands.resumeInit(init)).toBe(true);
    commands.travelToArea(prefix + 'area:mall_entrance');
    expect(game.state.currentAreaId).toBe(prefix + 'area:mall_entrance');
    expect(game.state.resources[prefix + 'resource:mall_guide']).toBe(1);
  } finally { game.dispose(); }
});
