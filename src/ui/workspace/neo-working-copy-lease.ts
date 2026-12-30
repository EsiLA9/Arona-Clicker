import type {PackWorkingCopy} from '../../data-services/datapack/working-copy';
const leases=new WeakMap<PackWorkingCopy,number>();
let next=1;
/** Binding identity must change when author ownership exchanges an immutable copy,
 * even when its logical revision happens to stay the same. */
export function workingCopyLease(copy:PackWorkingCopy|undefined):number {
  if(!copy)return 0;
  let lease=leases.get(copy);if(lease===undefined){lease=next++;leases.set(copy,lease);}return lease;
}
