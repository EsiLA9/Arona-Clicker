import type { PlayerState } from '../types/state';

/**
 * Draft only PlayerState data. Copy a bucket when a rule first touches its
 * object value; parked worlds and unrelated data are not cloned at entry.
 * Objects borrowed by the draft never survive commit as draft wrappers.
 */
export function prepareCommandState(live: PlayerState) {
  const candidate: PlayerState = { ...live };
  const isolated = new Set<PropertyKey>();
  const written = new Set<PropertyKey>();
  const state = new Proxy(candidate, {
    get(target, key) {
      const original: unknown = Reflect.get(target, key);
      if (original && typeof original === 'object' && !isolated.has(key) && Object.prototype.hasOwnProperty.call(target, key)) {
        const copy = key === 'storyLog' && Array.isArray(original)
          ? original.slice() // completed rows are immutable; only append or replace pending evidence
          : structuredClone(original);
        Reflect.set(target, key, copy);
        isolated.add(key);
        return copy;
      }
      return original;
    },
    set(target, key, value) {
      isolated.add(key);
      written.add(key);
      return Reflect.set(target, key, value);
    },
    deleteProperty(target, key) {
      isolated.add(key);
      written.add(key);
      return Reflect.deleteProperty(target, key);
    },
  });

  function install(): void {
    for (const key of new Set([...isolated, ...written])) {
      // Keep the root identity consumed by runtime systems; only publish data.
      if (Object.prototype.hasOwnProperty.call(candidate, key)) {
        if (!Reflect.set(live, key, Reflect.get(candidate, key))) throw new Error('CannotInstallCommandBucket');
      } else if (!Reflect.deleteProperty(live, key)) throw new Error('CannotRemoveCommandBucket');
    }
  }

  return { state, install };
}

/** Owns the rule draft while retaining the sole published state root. */
export class CommandStateOwner {
  private published:PlayerState|null=null;
  private draft?:PlayerState;
  get workState(){ return this.draft; }
  get current():PlayerState {
    if(!this.published)throw new Error('StateMutationService is not initialized');
    return this.draft??this.published;
  }
  replace(state:PlayerState):void {
    if(this.draft)throw new Error('CannotReplaceStateDuringCommand');
    this.published=state;
  }
  begin(){
    const draft=prepareCommandState(this.current);
    this.draft=draft.state;
    return {
      install:()=>{draft.install();this.draft=undefined;},
      discard:()=>{this.draft=undefined;},
    };
  }
}
