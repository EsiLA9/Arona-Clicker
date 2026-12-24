import type { GameplayMapActivityDef } from '../../../data-services/contracts/gameplay-map';
import type {
  MapRunShopPurchaseReceipt,
  MapRunActiveActivity,
  MapRunEncounterCommitReceipt,
  MapLastAccepted,
} from '../../contracts/map/map-run';
import type { MapEncounterStatusInstance } from '../../contracts/map/map-effects';
import type { MapEffectReceiptContext, MapEffectReceiptBalances } from './map-effect-receipt-validator';
import { gameplayMapUsesShieldAdd } from '../../../data-services/validation/gameplay-map-effect-context';
import {
  isRecord,
  isNonEmptyId,
  isPartySnapshot,
  isUniqueIdArray,
  restoreMapRunFacts,
  restoreMapRunStatuses,
  gameplayMapUsesMapRunStatus,
  projectPartySnapshot,
} from './map-run-facts';
import {
  freezeShopCosts,
  freezeShopEffects,
  nodeActivities,
  getMapDefinitionAtNode,
  activityKind,
  activityCompletedKey,
} from './map-run-node';
import { freezeAccepted } from './map-run-snapshot';
import type { ResolvedMap, ResolveCharacterIdForVariant, MutableMapRun } from './map-run-model';
import {
  initialResourceBalances,
  restorePartyHp,
  restoreAgilitySnapshot,
  initialPartyAgility,
  restoreActorResourceBalances,
  restoreTeamResourceBalances,
} from './map-run-resources';
import { restoreEncounterCommitReceipt, restoreEncounterSnapshot } from './map-encounter-restore';
import { sameReceiptValue } from './map-restore-equality';

function hasInvalidActiveEncounterNodeAlias(value: Record<string, unknown>, expectedNodeId: string | null): boolean {
  const descriptor = Object.getOwnPropertyDescriptor(value, 'activeEncounterNodeId');
  if (!descriptor) return false;
  if (descriptor.enumerable) return true;
  try {
    return value.activeEncounterNodeId !== expectedNodeId;
  } catch {
    return true;
  }
}

function sameShopRows(
  value: readonly unknown[],
  expected: readonly { readonly resourceId: string; readonly amount: number }[],
): boolean {
  if (value.length !== expected.length) return false;
  for (const [index, row] of value.entries()) {
    const target = expected[index];
    if (!target || !isRecord(row) || Object.keys(row).length !== 2
      || row.resourceId !== target.resourceId || row.amount !== target.amount) return false;
  }
  return true;
}

function restoreShopPurchaseReceipt(
  value: unknown,
  nodeId: string,
  activity: GameplayMapActivityDef,
  activityId: string,
  draftVersion: number,
): MapRunShopPurchaseReceipt | null {
  const shop = activity.shop;
  if (!shop || !isRecord(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== 10 || keys.some(key => ![
    'requestId', 'operationId', 'baseDraftVersion', 'offerId', 'nodeId', 'activityId', 'resultingDraftVersion', 'costs', 'effects', 'heal',
  ].includes(key))
    || !isNonEmptyId(value.requestId) || !isNonEmptyId(value.operationId) || !isNonEmptyId(value.offerId)
    || draftVersion < 1 || value.baseDraftVersion !== draftVersion - 1
    || value.nodeId !== nodeId || value.activityId !== activityId
    || !Number.isSafeInteger(value.resultingDraftVersion) || (value.resultingDraftVersion as number) !== draftVersion
    || !Array.isArray(value.costs) || !Array.isArray(value.effects)) return null;
  const offer = shop.offers.find(candidate => candidate.id === value.offerId);
  if (!offer) return null;
  let expectedCosts: readonly { resourceId: string; amount: number }[];
  let expectedEffects: readonly { resourceId: string; amount: number }[];
  try {
    expectedCosts = freezeShopCosts(offer);
    expectedEffects = freezeShopEffects(offer);
  } catch {
    return null;
  }
  if (!sameShopRows(value.costs, expectedCosts) || !sameShopRows(value.effects, expectedEffects)) return null;
  let heal: MapRunShopPurchaseReceipt['heal'] = null;
  if (offer.heal === undefined) {
    if (value.heal !== null) return null;
  } else {
    if (!isRecord(value.heal) || Object.keys(value.heal).length !== 3
      || Object.keys(value.heal).some(key => !['characterId', 'amount', 'restored'].includes(key))
      || value.heal.characterId !== offer.heal.characterId
      || value.heal.amount !== offer.heal.amount
      || !Number.isSafeInteger(value.heal.restored) || (value.heal.restored as number) < 0
      || (value.heal.restored as number) > offer.heal.amount) return null;
    heal = { characterId: offer.heal.characterId, amount: offer.heal.amount, restored: value.heal.restored as number };
  }
  return {
    requestId: value.requestId,
    operationId:value.operationId,
    baseDraftVersion:draftVersion - 1,
    offerId: value.offerId,
    nodeId,
    activityId,
    resultingDraftVersion: draftVersion,
    costs: expectedCosts,
    effects: expectedEffects,
    heal,
  };
}

function restoreAcceptedMapStep(value:unknown, runId:string, step:number, currentNodeId:string,
  activity:MapRunActiveActivity|null, lastEncounter:MapRunEncounterCommitReceipt|null,
): MapLastAccepted|null|undefined {
  if (value === null) return null;
  if (!isRecord(value) || Object.keys(value).length !== 6 || value.runId !== runId || value.afterStep !== step
    || !Number.isSafeInteger(value.baseStep) || (value.baseStep as number) < 0 || value.baseStep !== step-1
    || !isNonEmptyId(value.operationId) || !Array.isArray(value.input) || !isRecord(value.receipt)) return undefined;
  const input = value.input;
  const receipt = value.receipt;
  const valid = (() => {
    switch (input[0]) {
      case 'shop.buy': {
        const purchase = activity?.lastPurchase;
        return input.length === 5 && !!purchase && purchase.operationId === value.operationId
          && input[1] === purchase.nodeId && input[2] === purchase.activityId && input[3] === purchase.baseDraftVersion
          && input[4] === purchase.offerId && receipt.kind === 'shop' && receipt.draftVersion === purchase.resultingDraftVersion;
      }
      case 'shop.leave':
        return input.length === 4 && input[1] === currentNodeId && isNonEmptyId(input[2])
          && Number.isSafeInteger(input[3]) && input[3] >= 0 && receipt.kind === 'activity' && receipt.nodeId === currentNodeId;
      case 'move':
        return input.length === 2 && input[1] === currentNodeId && receipt.kind === 'position' && receipt.nodeId === currentNodeId;
      case 'complete':
        return input.length === 5 && input[1] === currentNodeId && (input[2] === null || isNonEmptyId(input[2]))
          && Number.isSafeInteger(input[3]) && input[3] >= 1 && Number.isSafeInteger(input[4]) && input[4] >= 0
          && receipt.kind === 'activity' && receipt.nodeId === currentNodeId;
      case 'encounter':
        return input.length === 7 && !!lastEncounter && input[1] === lastEncounter.nodeId
          && input[2] === (lastEncounter.activityId ?? null) && input[3] === lastEncounter.round && input[4] === lastEncounter.draftVersion
          && input[5] === lastEncounter.commandVersion && input[6] === lastEncounter.choiceKey && value.operationId === lastEncounter.operationId
          && receipt.kind === 'encounter' && receipt.commitVersion === lastEncounter.resultingCommitVersion;
      default: return false;
    }
  })();
  return valid ? freezeAccepted(value as unknown as MapLastAccepted) : undefined;
}

export function restoreRunState(
  value: unknown,
  definition: ResolvedMap,
  mapId: string,
  resolveCharacterIdForVariant?: ResolveCharacterIdForVariant,
): MutableMapRun | null {
  const commitVersionSnapshot: unknown = isRecord(value) && Object.prototype.hasOwnProperty.call(value, 'commitVersion')
    ? value.commitVersion
    : 0;
  if (!isRecord(value)
    || !isNonEmptyId(value.runId) || !/^map-run-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value.runId)
    || value.mapId !== mapId
    || !Number.isSafeInteger(value.step) || (value.step as number) < 0
    || (value.status !== 'inProgress' && value.status !== 'success' && value.status !== 'failure')
    || !isPartySnapshot(value.party, definition.partyCharacterIds, resolveCharacterIdForVariant)
    || !Object.prototype.hasOwnProperty.call(value, 'partyHp')
    || !Object.prototype.hasOwnProperty.call(value, 'lastEncounterCommit')
    || !Number.isSafeInteger(value.playerCost)
    || (value.playerCost as number) < 0
    || !Number.isSafeInteger(commitVersionSnapshot) || (commitVersionSnapshot as number) < 0
    || !isNonEmptyId(value.currentNodeId)
    || !isUniqueIdArray(value.visitedNodeIds)
    || !isUniqueIdArray(value.completedEncounterNodeIds)
    || !(value.activeEncounter === null || isRecord(value.activeEncounter))) return null;

  const nodesById = new Map(definition.nodes.map(node => [node.id, node]));
  const knownNodeIds = new Set(nodesById.keys());
  const contentNodeIds = new Set(definition.nodes
    .filter(node => node.encounter !== undefined || nodeActivities(node).length > 0)
    .map(node => node.id));
  const visitedNodeIds = value.visitedNodeIds;
  const completedEncounterNodeIds = value.completedEncounterNodeIds;
  const currentNodeId = value.currentNodeId;
  const currentNode = nodesById.get(currentNodeId);

  if (!currentNode
    || visitedNodeIds[0] !== definition.startNodeId
    || !visitedNodeIds.includes(currentNodeId)
    || visitedNodeIds.some(nodeId => !knownNodeIds.has(nodeId))
    || completedEncounterNodeIds.some(nodeId => !contentNodeIds.has(nodeId) || !visitedNodeIds.includes(nodeId))) return null;
  const terminal = value.status !== 'inProgress';
  if (terminal && (value.activeEncounter !== null || value.activeActivity !== null)) return null;
  if (value.status === 'success' && !definition.exitNodeIds.includes(currentNode.id)) return null;
  const currentNodeDefinition = getMapDefinitionAtNode(definition, currentNode.id);
  // A setup is installed only on a node's first visit; the party carries it forward.
  const setupNode = [...visitedNodeIds].reverse().find(id=>nodesById.get(id)?.partySetup !== undefined) ?? definition.startNodeId;
  const partyDefinition = getMapDefinitionAtNode(definition,setupNode);
  const rawActiveEncounter = isRecord(value.activeEncounter) ? value.activeEncounter : null;
  const rawStageActivity = isRecord(value.activeActivity) ? value.activeActivity : null;
  const stageResetWithoutReceipt = (commitVersionSnapshot as number) > 0
    && currentNode.partySetup !== undefined
    && !completedEncounterNodeIds.includes(currentNode.id)
    && (rawStageActivity === null || rawStageActivity.index === 0)
    && (rawActiveEncounter === null
      || (Number.isSafeInteger(rawActiveEncounter.round) && rawActiveEncounter.round === 1));

  const completedActivityIdsSnapshot: unknown = value.completedActivityIds === undefined
    ? []
    : value.completedActivityIds;
  if (!isUniqueIdArray(completedActivityIdsSnapshot)) return null;
  for (const key of completedActivityIdsSnapshot) {
    const separator = key.indexOf('/');
    const nodeId = separator < 0 ? '' : key.slice(0, separator);
    const activityId = separator < 0 ? '' : key.slice(separator + 1);
    const owner = nodesById.get(nodeId);
    if (!owner || !visitedNodeIds.includes(nodeId)
      || !nodeActivities(owner).some(activity => activity.id === activityId)) return null;
  }

  const expectedResources = initialResourceBalances(partyDefinition, value.party);
  const partyHp = restorePartyHp(value.partyHp, partyDefinition, value.party);
  const partyAgility = restoreAgilitySnapshot(
    Object.prototype.hasOwnProperty.call(value, 'partyAgility') ? value.partyAgility : undefined,
    initialPartyAgility(partyDefinition, value.party),
    'characterId',
  );
  const actorResources = restoreActorResourceBalances(value.actorResources, expectedResources.actorResources);
  const teamResources = restoreTeamResourceBalances(value.teamResources, expectedResources.teamResources);
  const mapRunFacts = restoreMapRunFacts(value, definition);
  const mapRunStatuses = restoreMapRunStatuses(value, definition, value.party, commitVersionSnapshot as number);
  if (!partyHp || (value.status === 'failure') !== partyHp.every(row=>row.currentHp === 0) || partyAgility === null || !actorResources || !teamResources
    || mapRunFacts === null || mapRunStatuses === null) return null;
  const lastEncounterCommitSnapshot: unknown = value.lastEncounterCommit;
  if (!(lastEncounterCommitSnapshot === null || isRecord(lastEncounterCommitSnapshot))) return null;
  if (((commitVersionSnapshot as number) === 0) !== (lastEncounterCommitSnapshot === null)
    && !stageResetWithoutReceipt) return null;
  const lastReceiptActivityId = isRecord(lastEncounterCommitSnapshot)
    && isNonEmptyId(lastEncounterCommitSnapshot.activityId)
    ? lastEncounterCommitSnapshot.activityId
    : undefined;
  const currentReceiptScopeMatches = rawActiveEncounter !== null && isRecord(lastEncounterCommitSnapshot)
    && rawActiveEncounter.nodeId === lastEncounterCommitSnapshot.nodeId
    && (rawActiveEncounter.activityId ?? null) === (lastEncounterCommitSnapshot.activityId ?? null)
    && Number.isSafeInteger(rawActiveEncounter.round)
    && rawActiveEncounter.round === (lastEncounterCommitSnapshot.round as number) + 1
    && Array.isArray(rawActiveEncounter.enemies);
  const receiptCurrentEncounter = currentReceiptScopeMatches ? {
    nodeId: rawActiveEncounter!.nodeId as string,
    ...(isNonEmptyId(rawActiveEncounter!.activityId) ? { activityId: rawActiveEncounter!.activityId } : {}),
    round: rawActiveEncounter!.round as number,
    ...(Object.prototype.hasOwnProperty.call(rawActiveEncounter!, 'locals') ? { locals: rawActiveEncounter!.locals } : {}),
    ...(Array.isArray(rawActiveEncounter!.statuses) ? { statuses: rawActiveEncounter!.statuses as MapEncounterStatusInstance[] } : {}),
    partyHp,
    enemies: rawActiveEncounter!.enemies as NonNullable<MapEffectReceiptContext['currentEncounter']>['enemies'],
  } : undefined;
  const receiptCurrentBalances: MapEffectReceiptBalances | undefined = currentReceiptScopeMatches ? {
    partyActor: actorResources,
    partyTeam: teamResources,
    enemyActor: rawActiveEncounter!.enemyActorResources as MapEffectReceiptBalances['enemyActor'],
    enemyTeam: rawActiveEncounter!.enemyTeamResources as MapEffectReceiptBalances['enemyTeam'],
  } : undefined;
  const lastReceiptNodeId = isRecord(lastEncounterCommitSnapshot) && isNonEmptyId(lastEncounterCommitSnapshot.nodeId)
    ? lastEncounterCommitSnapshot.nodeId
    : null;
  const lastReceiptDefinition = lastReceiptNodeId === null
    ? definition
    : getMapDefinitionAtNode(definition, lastReceiptNodeId);
  const lastEncounterCommit = lastEncounterCommitSnapshot === null
    ? null
    : restoreEncounterCommitReceipt(
      lastEncounterCommitSnapshot,
      lastReceiptDefinition,
      null,
      value.party,
      null,
      commitVersionSnapshot as number,
      value.runId as string,
      lastReceiptActivityId,
      receiptCurrentEncounter,
      receiptCurrentBalances,
      currentReceiptScopeMatches && gameplayMapUsesShieldAdd(definition) ? rawActiveEncounter!.shields : undefined,
    );
  if (lastEncounterCommitSnapshot !== null && lastEncounterCommit === null) return null;
  if (lastEncounterCommit?.executionContractId === 'AG-1'
    && !sameReceiptValue(lastEncounterCommit.plannedMapRunFacts, mapRunFacts)) return null;
  if (gameplayMapUsesMapRunStatus(definition) && value.status !== 'success') {
    if ((commitVersionSnapshot as number) === 0) {
      if (lastEncounterCommit !== null || !sameReceiptValue(mapRunStatuses, [])) return null;
    } else if (stageResetWithoutReceipt) {
      if (lastEncounterCommit !== null || !sameReceiptValue(mapRunStatuses, [])) return null;
    } else if (!lastEncounterCommit
      || !sameReceiptValue(lastEncounterCommit.plannedMapRunStatuses, mapRunStatuses)) return null;
  }
  if (lastEncounterCommit && !visitedNodeIds.includes(lastEncounterCommit.nodeId)) return null;

  const currentActivities = nodeActivities(currentNode);
  const currentNodeCompleted = completedEncounterNodeIds.includes(currentNode.id);
  const rawActiveActivity: unknown = value.activeActivity === undefined ? null : value.activeActivity;
  if (!(rawActiveActivity === null || isRecord(rawActiveActivity))) return null;

  let activeActivity: MapRunActiveActivity | null = null;
  let activeActivityRequiresEncounter = false;
  if (rawActiveActivity !== null) {
    if (currentActivities.length === 0 || currentNodeCompleted) return null;
    const keys = Object.keys(rawActiveActivity);
    if (keys.length !== 6 || keys.some(key => ![
      'nodeId', 'activityId', 'index', 'kind', 'shopDraftVersion', 'lastPurchase',
    ].includes(key))
      || rawActiveActivity.nodeId !== currentNode.id
      || !isNonEmptyId(rawActiveActivity.activityId)
      || !Number.isSafeInteger(rawActiveActivity.index) || (rawActiveActivity.index as number) < 0
      || !Number.isSafeInteger(rawActiveActivity.shopDraftVersion)
      || (rawActiveActivity.shopDraftVersion as number) < 0) return null;
    const index = rawActiveActivity.index as number;
    const activity = currentActivities[index];
    if (!activity || activity.id !== rawActiveActivity.activityId) return null;
    const kind = activityKind(activity);
    if (rawActiveActivity.kind !== kind) return null;
    const rawLastPurchase = rawActiveActivity.lastPurchase;
    if (!(rawLastPurchase === null || isRecord(rawLastPurchase))) return null;
    if (kind === 'shop') {
      const lastPurchase = rawLastPurchase === null
        ? null
        : restoreShopPurchaseReceipt(
          rawLastPurchase,
          currentNode.id,
          activity,
          activity.id,
          rawActiveActivity.shopDraftVersion as number,
        );
      if (rawLastPurchase !== null && lastPurchase === null) return null;
      activeActivity = {
        nodeId: currentNode.id,
        activityId: activity.id,
        index,
        kind,
        shopDraftVersion: rawActiveActivity.shopDraftVersion as number,
        lastPurchase,
      };
    } else {
      if (rawActiveActivity.shopDraftVersion !== 0 || rawLastPurchase !== null) return null;
      activeActivityRequiresEncounter = true;
      activeActivity = {
        nodeId: currentNode.id,
        activityId: activity.id,
        index,
        kind,
        shopDraftVersion: 0,
        lastPurchase: null,
      };
    }
    const completed = new Set(completedActivityIdsSnapshot);
    for (const [activityIndex, candidate] of currentActivities.entries()) {
      const done = completed.has(activityCompletedKey(currentNode.id, candidate.id));
      if (activityIndex < index && !done) return null;
      if (activityIndex >= index && done) return null;
    }
  }
  if (currentActivities.length > 0 && !currentNodeCompleted && activeActivity === null && value.status !== 'failure') return null;
  if (currentNodeCompleted && activeActivity !== null) return null;
  if (currentNodeCompleted) {
    const completed = new Set(completedActivityIdsSnapshot);
    if (!currentActivities.every(activity => completed.has(activityCompletedKey(currentNode.id, activity.id)))) return null;
  }

  const requiresEncounter = !terminal && (currentActivities.length > 0
    ? activeActivityRequiresEncounter
    : currentNode.encounter !== undefined && !currentNodeCompleted);
  if (value.status === 'failure' && (!lastEncounterCommit || lastEncounterCommit.nodeId !== currentNode.id
    || lastEncounterCommit.schedulerTerminal?.outcome === 'victory')) return null;
  const activeEncounter = value.activeEncounter === null
    ? null
    : restoreEncounterSnapshot(
      value.activeEncounter,
      currentNodeDefinition,
      currentNode.id,
      value.party,
      partyHp,
      actorResources,
      teamResources,
      value.playerCost as number,
      commitVersionSnapshot as number,
      value.runId as string,
      activeActivity?.activityId,
      mapRunFacts ?? undefined,
    );
  if (value.activeEncounter !== null && activeEncounter === null) return null;
  if (requiresEncounter !== (activeEncounter !== null)) return null;
  if (activeEncounter && (!contentNodeIds.has(activeEncounter.nodeId)
    || activeEncounter.nodeId !== currentNode.id
    || completedEncounterNodeIds.includes(activeEncounter.nodeId))) return null;
  if (activeEncounter?.lastCommit) {
    if (!lastEncounterCommit
      || JSON.stringify(activeEncounter.lastCommit) !== JSON.stringify(lastEncounterCommit)) return null;
  }
  if (lastEncounterCommit && activeEncounter
    && lastEncounterCommit.nodeId === activeEncounter.nodeId
    && lastEncounterCommit.activityId === activeEncounter.activityId
    && activeEncounter.round > 1 && !activeEncounter.lastCommit) return null;
  if (hasInvalidActiveEncounterNodeAlias(value, activeEncounter?.nodeId ?? null)) return null;
  if (!terminal && definition.exitNodeIds.includes(currentNode.id) && activeEncounter === null && activeActivity === null) return null;

  const lastAccepted = restoreAcceptedMapStep(value.lastAccepted,value.runId,value.step as number,currentNodeId,activeActivity,lastEncounterCommit);
  if (lastAccepted === undefined) return null;
  return {
    runId: value.runId,
    step:value.step as number,
    lastAccepted,
    mapId,
    party: projectPartySnapshot(value.party),
    ...(partyAgility === undefined ? {} : { partyAgility }),
    partyHp,
    ...(mapRunFacts === undefined ? {} : { mapRunFacts }),
    ...(mapRunStatuses === undefined ? {} : { mapRunStatuses: [...mapRunStatuses] }),
    lastEncounterCommit,
    playerCost: value.playerCost as number,
    commitVersion: commitVersionSnapshot as number,
    actorResources,
    teamResources,
    status:value.status,
    currentNodeId,
    visitedNodeIds: [...visitedNodeIds],
    completedEncounterNodeIds: [...completedEncounterNodeIds],
    completedActivityIds: [...completedActivityIdsSnapshot],
    activeActivity,
    activeEncounter,
  };
}
