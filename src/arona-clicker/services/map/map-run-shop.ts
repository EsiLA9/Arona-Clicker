import type { MapRunActiveActivity, MapRunShopDraftToken, MapRunShopPurchaseReceipt } from '../../contracts/map/map-run';
import { MapRunError, type MapRunSlot, type MutableMapRun } from './map-run-model';
import { isNonEmptyId, isRecord } from './map-run-facts';
import { resolveNodeShop, freezeShopCosts, freezeShopEffects, getMapDefinitionAtNode, advanceCompletedActivity } from './map-run-node';
import { recordMapStep } from './map-run-snapshot';
import { partyHpCaps } from './map-run-resources';

export function checkShopToken(draft:MapRunShopDraftToken): void {
  if (!isRecord(draft) || Object.keys(draft).length !== 4
    || Object.keys(draft).some(key=>!['baseStep','nodeId','activityId','draftVersion'].includes(key))
    || !isNonEmptyId(draft.nodeId) || !isNonEmptyId(draft.activityId)
    || !Number.isSafeInteger(draft.baseStep) || draft.baseStep < 0
    || !Number.isSafeInteger(draft.draftVersion) || draft.draftVersion < 0) throw new MapRunError(['the Shop draft is malformed']);
}

function requireShopDraft(slot: MapRunSlot, expectedDraft: MapRunShopDraftToken): MapRunActiveActivity {
  const activity = slot.run.activeActivity;
  if (!activity || activity.kind !== 'shop') throw new MapRunError(['there is no active Shop activity to interact with']);
  if (expectedDraft.nodeId !== activity.nodeId || expectedDraft.activityId !== activity.activityId
    || expectedDraft.draftVersion !== activity.shopDraftVersion) throw new MapRunError(['the Shop draft is stale']);
  return activity;
}

/** Calculates the receipt and balances on a new run. The owner installs it only after all checks pass. */
export function planShopPurchase(
  slot: MapRunSlot, offerId: string, requestId: string, expectedDraft: MapRunShopDraftToken,
  input: readonly ['shop.buy', string, string, number, string],
): MutableMapRun {
  const previous = slot.run.activeActivity?.lastPurchase ?? null;
  const activity = requireShopDraft(slot, expectedDraft);
  const shop = resolveNodeShop(
    slot.definition.nodes.find(candidate => candidate.id === activity.nodeId),
    activity.activityId,
  );
  const offer = shop?.offers.find(candidate => candidate.id === offerId);
  if (!offer) throw new MapRunError([`Shop offer "${offerId}" is not available in this activity`]);
  if (previous !== null && previous.resultingDraftVersion !== activity.shopDraftVersion) {
    throw new MapRunError(['the Shop purchase receipt does not match the current draft']);
  }

  const costs = freezeShopCosts(offer);
  const effects = freezeShopEffects(offer);
  const teamBalances = new Map(slot.run.teamResources.map(row => [row.resourceId, row.value]));
  for (const cost of costs) {
    const balance = teamBalances.get(cost.resourceId);
    if (balance === undefined) throw new MapRunError([`Shop offer "${offerId}" costs an undeclared Team resource`]);
    if (balance < cost.amount) throw new MapRunError([`Shop offer "${offerId}" cannot be paid from "${cost.resourceId}"`]);
    teamBalances.set(cost.resourceId, balance - cost.amount);
  }
  for (const effect of effects) {
    const balance = teamBalances.get(effect.resourceId);
    if (balance === undefined) throw new MapRunError([`Shop offer "${offerId}" grants an undeclared Team resource`]);
    const after = balance + effect.amount;
    if (!Number.isSafeInteger(after) || after < 0) {
      throw new MapRunError([`Shop offer "${offerId}" would leave an invalid balance for "${effect.resourceId}"`]);
    }
    teamBalances.set(effect.resourceId, after);
  }

  let heal: MapRunShopPurchaseReceipt['heal'] = null;
  let partyHp = slot.run.partyHp;
  if (offer.heal !== undefined) {
    const cap = partyHpCaps(
      getMapDefinitionAtNode(slot.definition, slot.run.currentNodeId), slot.run.party,
    ).get(offer.heal.characterId);
    const row = partyHp.find(candidate => candidate.characterId === offer.heal!.characterId);
    if (cap === undefined || !row) throw new MapRunError([`Shop offer "${offerId}" heals an unknown party member`]);
    if (row.currentHp <= 0) throw new MapRunError([`Shop offer "${offerId}" cannot revive a downed party member`]);
    const restored = Math.max(0, Math.min(offer.heal.amount, cap - row.currentHp));
    partyHp = partyHp.map(candidate => candidate.characterId === row.characterId
      ? { ...candidate, currentHp: candidate.currentHp + restored }
      : candidate);
    heal = { characterId: offer.heal.characterId, amount: offer.heal.amount, restored };
  }
  if (activity.shopDraftVersion >= Number.MAX_SAFE_INTEGER) {
    throw new MapRunError(['the Shop draft version is exhausted']);
  }

  const operationId: string = globalThis.crypto.randomUUID();
  const receipt: MapRunShopPurchaseReceipt = {
    requestId,operationId,baseDraftVersion:expectedDraft.draftVersion,
    offerId,
    nodeId: activity.nodeId,
    activityId: activity.activityId,
    resultingDraftVersion: activity.shopDraftVersion + 1,
    costs,
    effects,
    heal,
  };
  const nextRun: MutableMapRun = {
    ...slot.run,
    ...recordMapStep(slot.run,input,{kind:'shop',draftVersion:receipt.resultingDraftVersion},operationId),
    partyHp,
    teamResources: slot.run.teamResources.map(row => ({
      ...row,
      value: teamBalances.get(row.resourceId) ?? row.value,
    })),
    activeActivity: {
      ...activity,
      shopDraftVersion: activity.shopDraftVersion + 1,
      lastPurchase: receipt,
    },
  };
  return nextRun;
}

export function planShopDeparture(
  slot: MapRunSlot, expectedDraft: MapRunShopDraftToken, input: readonly ['shop.leave', string, string, number],
): MutableMapRun {
  const activity = requireShopDraft(slot, expectedDraft);
  const advanced = advanceCompletedActivity(slot.definition, slot.run, activity.nodeId, activity.activityId);
  const next: MutableMapRun = {
    ...advanced.run,
    ...recordMapStep(slot.run,input,{kind:'activity',nodeId:activity.nodeId}),
    status: advanced.success ? 'success' : 'inProgress',
  };
  return next;
}
