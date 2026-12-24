import type { MapRunSuccessResult } from '../../contracts/map/map-run';
import { MapRunError, type MapRunSlot, type MutableMapRun, type ResolvedMap, type EnteredNodeState } from './map-run-model';
import { isGameplayMapEdgeConditionSatisfied } from './map-edge-conditions';
import { getMapDefinitionAtNode, openNodeContent } from './map-run-node';
import { initialPartyHp, initialPartyAgility, initialResourceBalances } from './map-run-resources';
import { recordMapStep } from './map-run-snapshot';

export function planNodeMove(slot: MapRunSlot, targetNodeId: string): MutableMapRun {
  const { run } = slot;
  if (run.activeEncounter !== null) {
    throw new MapRunError(['Map movement is unavailable while an Encounter is active']);
  }
  if (run.activeActivity !== null) {
    throw new MapRunError(['Map movement is unavailable while a Node activity is in progress']);
  }
  const node = slot.definition.nodes.find(candidate => candidate.id === targetNodeId);
  if (!node) throw new MapRunError([`unknown target Node "${targetNodeId}"`]);
  const edge = slot.definition.edges.find(candidate =>
    candidate.fromNodeId === run.currentNodeId && candidate.toNodeId === targetNodeId,
  );
  if (!edge) {
    throw new MapRunError([`Node "${targetNodeId}" is not reachable from current Node "${run.currentNodeId}"`]);
  }
  if (edge.condition !== undefined && !isGameplayMapEdgeConditionSatisfied(edge.condition, run)) {
    throw new MapRunError([`Edge to Node "${targetNodeId}" requires an unsatisfied MapRun condition`]);
  }

  const alreadyVisited = run.visitedNodeIds.includes(targetNodeId);
  const alreadyCompleted = run.completedEncounterNodeIds.includes(targetNodeId);
  const initializePartySetup = node.partySetup !== undefined && !alreadyVisited && !alreadyCompleted;
  const nodeDefinition = getMapDefinitionAtNode(slot.definition, node.id);
  if (initializePartySetup
    && (!Number.isSafeInteger(nodeDefinition.initialPlayerCost) || nodeDefinition.initialPlayerCost < 0)) {
    throw new MapRunError([`Map "${slot.definition.id}" has an invalid initialPlayerCost for Node "${node.id}"`]);
  }
  const partyHp = initializePartySetup ? initialPartyHp(nodeDefinition, run.party) : run.partyHp;
  const partyAgility = initializePartySetup ? initialPartyAgility(nodeDefinition, run.party) : run.partyAgility;
  const resources = initializePartySetup
    ? initialResourceBalances(nodeDefinition, run.party)
    : { actorResources: run.actorResources, teamResources: run.teamResources };
  const playerCost = initializePartySetup ? nodeDefinition.initialPlayerCost : run.playerCost;
  const entered: EnteredNodeState = alreadyCompleted
    ? { activeActivity: null, activeEncounter: null }
    : openNodeContent(
      slot.definition,
      node,
      run.party,
      resources.actorResources,
      resources.teamResources,
      partyHp,
      run.completedActivityIds,
      0,
      undefined,
      run.mapRunFacts,
    );
  const blocked = entered.activeActivity !== null || entered.activeEncounter !== null;
  const next: MutableMapRun = {
    ...run,
    ...recordMapStep(run,['move',targetNodeId],{kind:'position',nodeId:targetNodeId}),
    currentNodeId: targetNodeId,
    visitedNodeIds: alreadyVisited ? [...run.visitedNodeIds] : [...run.visitedNodeIds, targetNodeId],
    completedEncounterNodeIds: [...run.completedEncounterNodeIds],
    ...(partyAgility === undefined ? { partyAgility: undefined } : { partyAgility: [...partyAgility] }),
    partyHp,
    playerCost,
    actorResources: resources.actorResources,
    teamResources: resources.teamResources,
    lastEncounterCommit: initializePartySetup ? null : run.lastEncounterCommit,
    ...(run.mapRunStatuses === undefined ? {} : {
      mapRunStatuses: initializePartySetup ? [] : run.mapRunStatuses,
    }),
    activeActivity: entered.activeActivity,
    activeEncounter: entered.activeEncounter,
    status: !blocked && slot.definition.exitNodeIds.includes(targetNodeId) ? 'success' : 'inProgress',
  };
  return next;
}

export function successResultFor(definition: ResolvedMap, run: MutableMapRun): MapRunSuccessResult {
  const exitNode = definition.nodes.find(node => node.id === run.currentNodeId);
  if (!exitNode || !definition.exitNodeIds.includes(exitNode.id)) {
    throw new MapRunError(['a successful MapRun must finish on a declared exit Node']);
  }
  return Object.freeze({
    runId: run.runId,
    mapId: run.mapId,
    outcome: 'success',
    exitNodeId: exitNode.id,
    mapName: definition.name,
    exitNodeTitle: exitNode.title,
  });
}
