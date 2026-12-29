import type { GameEvent } from '../../engine/types/events';
import type { EventBus } from '../../engine/core/event-bus';
import type { OfflinePolicy } from '../services/world/offline-window';
import type { WorldTransitionMode } from '../services/world/init-service';
import type { OfflineActivation } from '../contracts/runtime/offline-production';
import type { SaveCheckpoint,SaveClock } from '../contracts/runtime/save-checkpoint';
import { AdoptionConflict,type DurableHead,type ProgressSlot } from '../../data-services/datapack/adoption-store';
import type { CandidateGame,OwnedGame,RuntimeOwnership } from './runtime-ownership';
import { currentCheckpoint,restoreCheckpoint,progressIntegrity,type BoundSaveProof,type DetachedPresentation } from './runtime-adoption';
import { prepareWorldTransition } from './runtime-world-preparation';

/** The world operation owns its synchronous or durable completion, and releases
 * the exact owner it fenced. Application callbacks publish only product metadata. */
interface WorldTransitionHost {
 stage():CandidateGame;
 activate(candidate:CandidateGame):void;
 adopted(id:number):void;
 progressCommitted(head:DurableHead):void;
 rememberOffline(offline:OfflineActivation|undefined):void;
 beginObservation():void;
 endObservation():void;
 publishObservation(event:GameEvent):ReturnType<EventBus['publishObservation']>;
 loseAuthority():void;
 authorityLost():boolean;
 destroyed():boolean;
 durableOperation(on:boolean):void;
 sampleClock():number;
 clockFor(hasActiveWorld:boolean,running:boolean,sampledNow:number):SaveClock;
 presentation():DetachedPresentation|undefined;
 isExpectedHead(head:DurableHead):boolean;
 submitProgress(expected:DurableHead,row:Omit<ProgressSlot<SaveCheckpoint>,'adoptionId'|'saveRevision'>):Promise<DurableHead>;
 persistedClock(clock:SaveClock):void;
}
export function switchOwnedWorld(ownership:RuntimeOwnership,old:OwnedGame,proof:BoundSaveProof,expected:DurableHead,
 mode:WorldTransitionMode,initId:string,offlinePolicy:OfflinePolicy|undefined,host:WorldTransitionHost,selection?:import('../../engine/contracts/functionality-identity').FunctionalityIdentity):boolean|Promise<boolean>{
    const nextSelection = mode === 'park' ? '' : mode === 'retire'
      ? (old.game.state.activeInit === initId ? '' : old.game.state.activeInit) : initId;
    const wasRunning = old.game.running;
    let candidate: CandidateGame | undefined;
    let entered = false;
    let wasPresenting = false;
    let exchanged = false;
    let stillNeedsPresentation = false;
    let deferred = false;
    let committed: DurableHead | undefined;
    let offline: OfflineActivation | undefined;
    const observations: GameEvent[] = [];
    const install = () => {
      const ready = candidate!;
      const preparedGame = ready.owner.game;
      if (mode !== 'new') preparedGame.initService.continueRetirementPreviews(old.game.initService);
      host.activate(ready);
      exchanged = true;
      host.adopted(ready.owner.id);
      if (committed) host.progressCommitted(committed);
      host.rememberOffline(offline);
      // Delivery only; required reactions already ran once in the detached candidate.
      for (const event of observations) {
        host.beginObservation();
        try {
          for (const warning of host.publishObservation(event)) {
            preparedGame.devLog.record('世界线已切换，但通知失败', { source: 'init', level: 'error', details: warning.message });
          }
        } catch (error) {
          preparedGame.devLog.record('世界线已切换，但通知失败', { source: 'init', level: 'error',
            details: error instanceof Error ? error.message : String(error) });
        } finally { host.endObservation(); }
      }
      stillNeedsPresentation = true;
      return true;
    };
    const fail = (error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error);
      if (committed || exchanged || candidate?.consumed && ownership.current === candidate.owner) {
        host.loseAuthority();
        throw new Error('WorldTransitionIndeterminate: ' + detail);
      }
      if (error instanceof AdoptionConflict) host.loseAuthority();
      if (mode === 'retire' && host.authorityLost()) throw new Error('WorldTransitionIndeterminate: ' + detail);
      old.game.devLog.record(host.authorityLost() ? '无法核定切线版本；请重新打开正式进度。' : '无法进入目标世界；原局仍可继续。',
        { source: 'init', level: 'error', details: detail });
      return false;
    };
    const cleanup = () => {
      if (deferred) host.durableOperation(false);
      if (candidate) ownership.discard(candidate);
      if (entered && !host.destroyed() && !host.authorityLost()) {
        ownership.setWriteBarrier(false);
        if (!exchanged && ownership.current === old && (wasPresenting || wasRunning)) {
          try { old.game.resumeAfterAuthoring(wasRunning); }
          catch (error) { old.game.devLog.record('原局保留，但未能恢复时钟或演出', { source: 'init', level: 'error',
            details: error instanceof Error ? error.message : String(error) }); }
        }
      }
      if (stillNeedsPresentation && nextSelection && !host.authorityLost() && !host.destroyed()) {
        try { ownership.current.game.resumeAfterAuthoring(wasRunning); }
        catch (error) { ownership.current.game.devLog.record('世界线已切换，但演出恢复失败', { source: 'init', level: 'error',
          details: error instanceof Error ? error.message : String(error) }); }
      }
    };

    try {
      ownership.beginWriteBarrier(old,false);
      entered = true;
      wasPresenting = old.game.storyService.suspendPlayback();
      old.game.pauseForAuthoring();
      const sampledNow = host.sampleClock();
      const clock = host.clockFor(Boolean(old.game.state.activeInit), false, sampledNow);
      const checkpoint = currentCheckpoint((...args) => old.game.captureCurrentCheckpoint(...args), proof, clock);
      const departureWindow = old.game.state.activeInit && (mode === 'park' || mode === 'enter')
        ? old.game.openActiveOfflineWindow(old.game.state, proof.basis, checkpoint.progressRevision, clock.savedAt)
        : null;

      candidate = host.stage();
      const preparedGame = candidate.owner.game;
      const prepared = prepareWorldTransition({
        bindRules: (...args) => preparedGame.bindCurrentCheckpointRules(...args),
        restore: (bound,row)=>{restoreCheckpoint((...args) => preparedGame.prepareCurrentRestore(...args), (...args) => preparedGame.installCurrentRestore(...args), bound,row,{kind:'committed'});},
        readWorld: ()=>({worldProgressId:preparedGame.state.worldProgressId,activeInit:preparedGame.state.activeInit}),
        observe: listener=>preparedGame.eventBus.observeAny(listener,'world-preparation-evidence'),
        transition: (...args)=>preparedGame.initService.applyStagedWorldTransition(...args,selection),
        readSaveRevision: ()=>preparedGame.mutations.commandCommit.readSaveRevision(),
        planOffline: (...args) => preparedGame.planSelectedOffline(...args),
        applyOffline: (...args) => preparedGame.applySelectedOffline(...args),
        warnOffline: reason=>{preparedGame.devLog.record('离线收益未确认；原窗口保留。',{source:'save',level:'warning',details:reason});},
      },old.game.state.worldProgressId,proof,checkpoint,clock,
        mode,initId,nextSelection,sampledNow,departureWindow,offlinePolicy,observations);
      if (!prepared.accepted) return false;
      offline = prepared.offline;
      const operationId = prepared.operationId;
      const persist = mode === 'retire' || offline?.kind === 'settled';
      const nextClock = host.clockFor(Boolean(preparedGame.state.activeInit), persist && Boolean(nextSelection) && wasRunning, sampledNow);
      const next = currentCheckpoint((...args) => preparedGame.captureCurrentCheckpoint(...args), proof, nextClock);
      if (!persist) return install();

      deferred = true; host.durableOperation(true);
      const presentation = host.presentation();
      return (async () => {
        const integrity = await progressIntegrity(next, presentation);
        if (host.destroyed() || host.authorityLost() || ownership.current !== old || !host.isExpectedHead(expected)) {
          throw new Error('切线申请已退出。');
        }
        committed = await host.submitProgress(expected, { checkpoint: next, presentation, integrity, operationId });
        host.persistedClock(nextClock);
        return install();
      })().catch(fail).finally(cleanup);
    } catch (error) { return fail(error); }
    finally { if (!deferred) cleanup(); }
}
