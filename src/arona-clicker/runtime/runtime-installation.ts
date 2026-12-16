import { GameInstance, type SaveData } from './runtime-game-instance';
import type { GameWriteGate } from './game-write-gate';
import type { GameInstanceOptions } from './runtime-options';
import type { PreparedContent } from '../../data-services/datapack/content-build';
import type { ResolvedImageEntry } from '../../data-services/assets/image-store';

export type GameStart =
  | { readonly kind: 'lobby' }
  | { readonly kind: 'default-init' }
  | { readonly kind: 'continue'; readonly checkpoint: SaveData };

export interface PreparedPictures {
  readonly mod: string;
  readonly entries: readonly ResolvedImageEntry[];
}

/** Runs only against a candidate. It cannot start a timer, publish a host event, or adopt content. */
export function createPreparedGame(
  content: PreparedContent,
  start: GameStart,
  options: GameInstanceOptions,
  write: GameWriteGate,
  pictures: readonly PreparedPictures[] = [],
): GameInstance {
  const game = new GameInstance(options, write);
  try {
    game.bindContent(content, { enterDefaultInit: start.kind === 'default-init' });
    for (const { mod, entries } of pictures) game.pics.register(mod, entries);
    if (start.kind === 'continue') game.load(start.checkpoint, { strictResume: true });
    return game;
  } catch (error) {
    try { game.dispose(); } catch { /* Keep the binding or restore cause. */ }
    throw error;
  }
}
