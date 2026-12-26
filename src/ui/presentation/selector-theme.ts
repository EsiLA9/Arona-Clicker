import type { UIContext } from '../runtime/context';

/** Disclosure and purchase state shared by the atlas nodes. */
export type SelectorNodeState = 'owned' | 'active' | 'buyable' | 'locked' | 'fog';

/** Resume the active Init or the most recently visited still-defined Init. */
export function preferredInitId(ctx: UIContext): string | null {
  const active=ctx.view.activeInit||ctx.game.state.activeInit;
  if(active)return active;
  const visited=ctx.game.state.visitedInits??[];
  for(let index=visited.length-1;index>=0;index--)
    if(ctx.world.inits.has(visited[index]))return visited[index];
  return null;
}
