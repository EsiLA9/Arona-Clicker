import type { StoryStartResult } from '../../arona-clicker/contracts/runtime/results';

// The engine can emit presentation facts synchronously before replayStory
// returns its receipt. Only this initiating UI waits; unrelated game events
// and already-active replay channels retain their usual delivery path.
const startingReplay = new WeakMap<object, Array<{ channel: string; present: () => void }>>();

export function runConfirmedStoryReplay(owner: object, deliver:()=>void, run: () => StoryStartResult): StoryStartResult {
  const earlier = startingReplay.get(owner);
  const events: NonNullable<typeof earlier> = [];
  startingReplay.set(owner, events);
  let result: StoryStartResult;
  try { result = run(); }
  finally {
    if (earlier) startingReplay.set(owner, earlier);
    else startingReplay.delete(owner);
  }
  if (result.success && result.replayId) {
    deliver();
    for (const { channel, present } of events) if (channel === result.replayId) present();
  }
  return result;
}

/** Queue only a new, not-yet-accepted isolated channel. */
export function deferReplayPresentation(owner:object,channel:string|undefined,current:string|undefined,present:()=>void):boolean {
  const queue=startingReplay.get(owner);
  if(!queue||typeof channel!=='string'||channel===current)return false;
  queue.push({channel,present});
  return true;
}
