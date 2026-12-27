import type { PlayerState } from '../types/state';
import { retireChangedStorySessions } from '../services/story/story-session-retirement';
import { ChangedStoryDocument } from '../services/story/story-playback-snapshot';
import type { Registry } from '../../data-services/registry/registry';
import type { SaveBasis,WorldCheckpoint } from '../contracts/runtime/save-checkpoint';
import type { StoryService } from '../services/story/story-service';
import type { AffectorEngine } from '../../engine/effect/affector-engine';
import { timedAffectorOwnerPresent } from './owned-affector-sources';
import { globalPlayerFacts,worldPlayerFacts } from './player-checkpoint-facts';
import { isLiveCheckpointCapture,validateSavedDraws } from './runtime-checkpoint-state';
import { captureStoryFacts,canIsolateSavedSession,domainCheck,readCheckpointStats,readCheckpointStory,validateStoryWorld,verifySessionEnvelope,
 type SessionBindingLookup } from './runtime-checkpoint-domains';
import { readCheckpointJson, rejectInput } from './checkpoint-json';
import { planRestore,type RestoreIntent } from './restore-plan';

interface RestoreDomainPorts<MapPlan> {
 registry:Registry;
 validateCursors:StoryService['validateCursors'];
 prepareMap(data:unknown,key:string,proposed:PlayerState):MapPlan;
 prepareTimedRestore:AffectorEngine['prepareTimedRestore'];
}

/** Domain validation against proposed facts only. The instance alone issues and installs the result. */
export function prepareCurrentRestoreDomains<MapPlan>(input:unknown,basis:SaveBasis,intent:RestoreIntent,
 lookup:SessionBindingLookup,ports:RestoreDomainPorts<MapPlan>){
    const trustedLive = intent.kind === 'adopt-continue' && isLiveCheckpointCapture(input);
    const mayHold = (world: WorldCheckpoint, domain: 'map' | 'operation') =>
      trustedLive || (intent.kind === 'startup' || intent.kind === 'committed') && world[domain].kind === 'held';
    let global: ReturnType<typeof globalPlayerFacts> | undefined;
    const retired = new Set<string>();
    const result = planRestore(input, { basis, definitions: ports.registry }, intent, {
      global: checkpoint => domainCheck(() => {
        readCheckpointStats(checkpoint.stats, checkpoint.worlds);
        validateSavedDraws(checkpoint);
        global = globalPlayerFacts(checkpoint.global);
        return null;
      }),
      story: world => domainCheck(() => readCheckpointStory(world, (cursor, facts) => {
        const progress = { worldProgressId: world.worldProgressId, storyLog: facts.storyLog, gachaSeed: global!.gachaSeed };
        try {
          ports.validateCursors(cursor, progress);
        } catch (error) {
          if (intent.kind === 'manual-import' || intent.kind === 'temporary' ||
              !(error instanceof ChangedStoryDocument)) throw error;
          const cleaned = retireChangedStorySessions(cursor, ports.registry, progress);
          if (cleaned === cursor) throw error;
          ports.validateCursors(cleaned, progress);
          facts.storyCursors = cleaned;
          retired.add(world.worldProgressId);
        }
        validateStoryWorld(facts.storyCursors, world.initId, ports.registry);
      })),
      projectStory: (world, facts) => retired.has(world.worldProgressId)
        ? {...world.story, storyCursors: readCheckpointJson(captureStoryFacts(facts, facts.storyCursors).storyCursors, 'capture')}
        : world.story,
      map: {
        lookup: key => lookup('map', key),
        prepare: (material, world, availability) => {
          // v2 journeys belong to the retired map engine. Preserve their sealed data,
          // even on first startup; do not construct old execution.
          if(material.data.format==='map-run-v2') {
            const verified=domainCheck(()=>verifySessionEnvelope('map',material));
            return verified.status==='rejected'?verified:{status:'isolated' as const};
          }
          if (availability.kind !== 'matching' && mayHold(world, 'map') && canIsolateSavedSession('map', material)) {
            return { status: 'isolated' as const };
          }
          return domainCheck(() => {
            verifySessionEnvelope('map', material);
            if (availability.kind !== 'matching') rejectInput('session-unproven', '$.worlds.map',
              'The saved MapRun cannot be verified against the selected rules.');
            return ports.prepareMap(material.data, material.binding.key, proposedWorld(world, global!));
          });
        },
      },
      operation: {
        lookup: () => null,
        prepare: (material):{status:'isolated'}|{status:'rejected';issue:import('./current-save-codec').CheckpointIssue} => {
          const verified=domainCheck(()=>verifySessionEnvelope('operation',material));
          if(verified.status==='rejected')return verified;
          // Preserve terminal claims as well: their material stays inert until
          // the player explicitly ends the old session. No reward is replayed.
          return {status:'isolated' as const};
        },
      },
      effects: world => domainCheck(() => {
        const proposed = proposedWorld(world, global!);
        return ports.prepareTimedRestore(world.effects, world.initId, world.totalFrames,
          source => timedAffectorOwnerPresent(proposed, source));
      }),
    });
    return result;
}

function proposedWorld(world: WorldCheckpoint, global: ReturnType<typeof globalPlayerFacts>): PlayerState {
    const { extras: initExtras, ...facts } = worldPlayerFacts(world.facts);
    return {
      ...global, ...facts, initExtras, activeInit: world.initId, totalFrames: world.totalFrames,
      worldProgressId: world.worldProgressId, progressId: 'proposed-world', storyLog: [], passiveDrawCursor: world.random.passivePool.cursor,
      spotLevels: { ...global.spotLevels, ...facts.spotLevels },
      unlockedEnhancements: [...global.unlockedEnhancements, ...facts.unlockedEnhancements],
    };
  }
