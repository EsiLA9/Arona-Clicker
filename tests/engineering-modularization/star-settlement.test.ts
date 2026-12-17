import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';

let game: GameInstance | undefined;
afterEach(() => { game?.dispose(); vi.restoreAllMocks(); });

it('charges only the confirmed variant and cannot advance a second star on old input', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const datapack = structuredClone(defaultDatapack);
  const variant = datapack.characterVariants!.find(row => row.curve)!;
  const curve = datapack.cultivateCurves!.find(row => row.id === variant.curve)!;
  const cost = curve.starCost?.[0];
  expect(cost).toBeGreaterThan(0);
  if (!cost) throw Error('Missing first star price');
  game = new GameInstance();
  game.init([datapack]);
  const commands = createGameCommands(game);
  game.mutations.acquireCharacter(variant.id, 'event');
  game.mutations.acquireCharacter(variant.id, 'event', { shards: cost - 1 });
  expect(commands.quoteStar(variant.id)).toMatchObject({ status:'blocked',reason:'InsufficientFragments' });
  game.mutations.acquireCharacter(variant.id, 'event', { shards: 1 });
  const quote = commands.quoteStar(variant.id);
  if (quote.status !== 'ready') throw Error(quote.reason);
  const r = commands.breakthroughStar({ accepted: quote.terms });
  expect(r).toMatchObject({ status:'committed',result:{ variantId:variant.id, starsBefore:0, starsAfter:1, spentFragments:cost } });
  expect(commands.breakthroughStar({ accepted: quote.terms })).toMatchObject({ status:'committed',replayed:true });
  expect(game.state.roster?.[variant.id]?.stars).toBe(1);
  expect(game.state.fragments?.[variant.id] ?? 0).toBe(0);
  expect(game.statsService.characterStatistics('global', { kind:'variant',id:variant.id })?.spentFragments).toBe(cost);
});
