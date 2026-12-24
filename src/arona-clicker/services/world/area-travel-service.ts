import type { AreaDef } from '../../../data-services/contracts/world';
import type { AreaId } from '../../../engine/types/index';
import type { GameEvent } from '../../../engine/types/events';
import type { Effect } from '../../../engine/contracts/effect';
import type { PlayerState } from '../../types/state';
import type { TravelResult, TravelOutcome, TravelReceipt, TravelDenial } from '../../contracts/runtime/results';
import type { StoryNodeSource } from '../../contracts/runtime/story-node-playback';
import { rejected, type CommandCommitPort, type CommandPreparation } from '../../contracts/runtime/command-outcome';
import { ready, type CommandDecision } from '../../runtime/command-commit';
import type { ConditionQueryPort } from '../../contracts/runtime/condition-query';
import { areaInformationKnown, type AreaTravelGraph, buildAreaTravelRoutes } from './area-travel-routes';
import { applyEntryEffects } from './entry-effects';

export interface AreaTravelOptions {
  getState(): PlayerState;
  area(id: string): AreaDef | undefined;
  getAreaGraph(): AreaTravelGraph;
  conditions: Pick<ConditionQueryPort, 'evaluateExpr'>;
  commandCommit: CommandCommitPort;
  recordArrival(context: CommandPreparation,id: string): {firstVisit:boolean};
  setSpotLevel(id:string,level:number):void;
  blockingMovement():boolean;
  prepareStoryTransition(context:CommandPreparation,areaId:AreaId,source?:StoryNodeSource,updateScene?:boolean):void;
  revealOnVisit(id:string):void;
  emitArrival(event:Extract<GameEvent,{type:'areaEntered'}>):void;
  applyEffects(effects:readonly Effect[]):void;
  recheckAffectors():void;
  reconcileMilestones():void;
  recheckStudentBlocks():void;
  recomputeVisibility(state:PlayerState):void;
  logArrival(name:string):void;
}

/** Travel owns admission and the synchronous arrival preparation; world instance
 * lifecycle and payment decisions never enter the travel command. */
export class AreaTravelService {
  constructor(private readonly opts:AreaTravelOptions){}
  private get state():PlayerState{return this.opts.getState();}
  /** Player command owns a single authoritative arrival receipt. */
  travelToArea(areaId: AreaId): TravelOutcome {
    return this.opts.commandCommit.execute('area.travel', context => this.prepareTravel(context, areaId));
  }

  /** Story owner bypasses the manual movement gate and topology, not rule execution or atomicity. */
  travelToStoryArea(areaId: AreaId, source?: StoryNodeSource, updateScene = true): TravelOutcome {
    return this.opts.commandCommit.execute('area.travel', context => this.prepareTravel(context, areaId, { source, updateScene }));
  }

  /** Join only the explicit parent's private preparation; never recursively execute a command. */
  prepareTravel(context: CommandPreparation, areaId: AreaId, story?: Readonly<{ source?: StoryNodeSource; updateScene?: boolean }>): CommandDecision<TravelReceipt, TravelDenial> {
    this.opts.commandCommit.assertPreparation(context);
    const admission = this.getAreaTravelStatus(areaId, story !== undefined, story === undefined);
    if (!admission.success) return rejected('denied', admission.error, admission);
    const state = this.state;
    if (!state.worldProgressId) throw new Error('AreaTravelWorldUnavailable');
    const area = this.opts.area(areaId)!;
    const fromAreaId = admission.fromAreaId;
    const priorRequests = new Set(state.storyEffectStarts?.map(request => request.requestId));

    this.opts.prepareStoryTransition(context, areaId, story?.source, story?.updateScene);
    const { firstVisit } = this.opts.recordArrival(context,areaId);
    this.opts.revealOnVisit(areaId);
    for (const spotId of area.defaultSpots ?? []) {
      if ((state.spotLevels[spotId] ?? 0) > 0) continue;
      this.opts.setSpotLevel(spotId, 1);
    }
    this.opts.emitArrival({ type: 'areaEntered', areaId, fromAreaId });
    applyEntryEffects(area.enterEffects,firstVisit,condition=>this.opts.conditions.evaluateExpr(condition,this.state),this.opts.applyEffects);
    this.opts.recheckAffectors();
    this.opts.reconcileMilestones();
    this.opts.recheckStudentBlocks();
    // Prepare the derived view from the draft; rollback rebuilds it from published state.
    this.opts.recomputeVisibility(state);
    context.afterCommit('area-arrival-log', () => this.opts.logArrival(area.name));
    return ready({
      areaId, fromAreaId, worldProgressId: state.worldProgressId, firstVisit,
      method: admission.method ?? (story ? 'story' : 'adjacent'),
      storyRequestIds: (state.storyEffectStarts ?? []).filter(row => !priorRequests.has(row.requestId)).map(row => row.requestId),
    });
  }

  /** Read-only admission snapshot. The command reruns this exact chain before effects. */
  getAreaTravelStatus(areaId: AreaId, allowDuringStory = false, checkAdjacency = true): TravelResult {
    return this.createAreaTravelQuery(allowDuringStory, checkAdjacency)(areaId);
  }

  /** Navigation includes direct exits (including locked ones) and explored-route destinations. */
  reachableAreaIds(): string[] {
    const state = this.state, graph = this.opts.getAreaGraph();
    const direct = state.currentAreaId ? graph.neighbours(state.currentAreaId) : [];
    return [...new Set([...direct, ...buildAreaTravelRoutes(graph, state, this.opts.conditions).keys()])];
  }

  /** A fresh domain snapshot for one Map/UI batch; the command creates a new one at commit time. */
  createAreaTravelQuery(allowDuringStory = false, checkAdjacency = true): (areaId: AreaId) => TravelResult {
    const state = this.state;
    const routes = checkAdjacency ? buildAreaTravelRoutes(this.opts.getAreaGraph(), state, this.opts.conditions) : undefined;
    return areaId => this.checkAreaTravel(areaId, allowDuringStory, routes);
  }

  private checkAreaTravel(areaId: AreaId, allowDuringStory: boolean, routes?: ReadonlyMap<string, 'adjacent' | 'visited' | 'transit' | 'mapDirect'>): TravelResult {
    const state = this.state;
    const area = this.opts.area(areaId);
    if (!area) {
      return { success: false, areaId, error: 'NotFound' };
    }
    if (area.initId !== state.activeInit) {
      return { success: false, areaId, error: 'NotInThisInit' };
    }

    if (!allowDuringStory && this.opts.blockingMovement()) {
      return { success: false, areaId, error: 'StoryBlocked' };
    }

    const fromAreaId = state.currentAreaId ?? null;
    if (fromAreaId === areaId) {
      return { success: false, areaId, error: 'AlreadyThere' };
    }
    if (!areaInformationKnown(state, area, 'existence') || area.enterCondition
      && !this.opts.conditions.evaluateExpr(area.enterCondition, state)) {
      return { success: false, areaId, error: 'Locked' };
    }
    const method = routes?.get(areaId);
    if (routes && fromAreaId !== null && !method) return { success: false, areaId, error: 'NotAdjacent' };

    return { success: true, areaId, fromAreaId, ...(method ? { method } : {}) };
  }

}
