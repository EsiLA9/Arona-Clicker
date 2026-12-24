import type { GameEvent } from '../../engine/types/events';
import type { WorldTransitionMode, WorldTransitionTiming } from '../services/world/init-service';
import type { OfflineActivation } from '../contracts/runtime/offline-production';
import type { OfflinePolicy, OfflineWindowPlan } from '../services/world/offline-window';
import type { SaveCheckpoint, SaveClock } from '../contracts/runtime/save-checkpoint';
import type { SaveBasis } from '../contracts/runtime/save-checkpoint';
import type { SessionBindingReader, BoundSaveProof } from './runtime-adoption';

interface WorldPreparationPorts {
  bindRules(basis:SaveBasis,binding:SessionBindingReader):void;
  restore(proof:BoundSaveProof,checkpoint:SaveCheckpoint):void;
  readWorld():{readonly worldProgressId?:string; readonly activeInit:string};
  observe(listener:(event:GameEvent)=>void):()=>void;
  transition(mode:WorldTransitionMode,initId:string,timing:WorldTransitionTiming):boolean;
  readSaveRevision():number|null|'indeterminate';
  planOffline(sampledNow:number,policy?:OfflinePolicy):OfflineWindowPlan|null;
  applyOffline(plan:OfflineWindowPlan,basis:SaveBasis,operationId:string):OfflineActivation;
  warnOffline(reason:string):void;
}

/** Candidate rules and offline settlement run only on the detached owner. */
export function prepareWorldTransition(ports:WorldPreparationPorts, oldWorldProgressId:string|undefined, proof:BoundSaveProof,
 checkpoint:SaveCheckpoint, clock:SaveClock, mode:WorldTransitionMode, initId:string, nextSelection:string,
 sampledNow:number, departureWindow:WorldTransitionTiming['departureWindow'],
 offlinePolicy:OfflinePolicy|undefined, observations:GameEvent[],
){
      ports.bindRules(proof.basis, proof.bindingOf);
      ports.restore(proof, checkpoint);
      if (ports.readWorld().worldProgressId !== oldWorldProgressId) throw new Error('当前世界持有者不能随候选恢复。');
      const detach = ports.observe(event => { observations.push(event); });
      const operationId = crypto.randomUUID();
      let offline:OfflineActivation|undefined;
      try {
        if (!ports.transition(mode, initId, {
          sampledNow: clock.savedAt, departureWindow,
        })) return {accepted:false as const};
        if (ports.readWorld().activeInit !== nextSelection || ports.readSaveRevision() === 'indeterminate') {
          throw new Error('候选世界没有达到可安装状态。');
        }
        const selectionPlan = mode === 'enter' ? ports.planOffline(sampledNow, offlinePolicy) : null;
        if (selectionPlan) offline = ports.applyOffline(selectionPlan, proof.basis, operationId);
        if (offline && offline.kind === 'none' && (offline.reason === 'changed-content' || offline.reason === 'missing-account')) {
          ports.warnOffline(offline.reason);
        }
      } finally { detach(); }
      return {accepted:true as const,offline,operationId};
}
