import type { GameEvent } from '../../engine/types/events';
import type { WorldTransitionMode } from '../services/world/init-service';
import type { OfflineActivation } from '../contracts/runtime/offline-production';
import type { OfflinePolicy } from '../services/world/offline-window';
import type { SaveCheckpoint, SaveClock } from '../contracts/runtime/save-checkpoint';
import type { GameInstance } from './runtime-game-instance';
import { restoreCheckpoint, type BoundSaveProof } from './runtime-adoption';

/** Candidate rules and offline settlement run only on the detached owner. */
export function prepareWorldTransition(preparedGame:GameInstance, oldWorldProgressId:string|undefined, proof:BoundSaveProof,
 checkpoint:SaveCheckpoint, clock:SaveClock, mode:WorldTransitionMode, initId:string, nextSelection:string,
 sampledNow:number, departureWindow:ReturnType<GameInstance['openActiveOfflineWindow']>|null,
 offlinePolicy:OfflinePolicy|undefined, observations:GameEvent[],
){
      preparedGame.bindCurrentCheckpointRules(proof.basis, proof.bindingOf);
      restoreCheckpoint(preparedGame, proof, checkpoint, { kind: 'committed' });
      if (preparedGame.state.worldProgressId !== oldWorldProgressId) throw new Error('当前世界持有者不能随候选恢复。');
      const detach = preparedGame.eventBus.observeAny(event => { observations.push(event); }, 'world-preparation-evidence');
      const operationId = crypto.randomUUID();
      let offline:OfflineActivation|undefined;
      try {
        if (!preparedGame.initService.applyStagedWorldTransition(mode, initId, {
          sampledNow: clock.savedAt, departureWindow,
        })) return {accepted:false as const};
        if (preparedGame.state.activeInit !== nextSelection || preparedGame.mutations.commandCommit.readSaveRevision() === 'indeterminate') {
          throw new Error('候选世界没有达到可安装状态。');
        }
        const selectionPlan = mode === 'enter' ? preparedGame.planSelectedOffline(sampledNow, offlinePolicy) : null;
        if (selectionPlan) offline = preparedGame.applySelectedOffline(selectionPlan, proof.basis, operationId);
        if (offline && offline.kind === 'none' && (offline.reason === 'changed-content' || offline.reason === 'missing-account')) {
          preparedGame.devLog.record('离线收益未确认；原窗口保留。', { source: 'save', level: 'warning', details: offline.reason });
        }
      } finally { detach(); }
      return {accepted:true as const,offline,operationId};
}
