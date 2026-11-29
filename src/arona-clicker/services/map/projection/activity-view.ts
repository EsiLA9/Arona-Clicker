import type { GameplayMapActivityDef } from '../../../../data-services/contracts/gameplay-map';
import type { MapRun } from '../../../contracts/map/map-run';
import type { MapWorkspaceActivityView, MapWorkspaceShopView } from '../../../contracts/runtime/runtime';
import type { MapContentResolver } from '../../../contracts/map/map-content-resolver';
import { mapActivityTitle } from './view-helpers';

function mapActivityKind(activity: GameplayMapActivityDef): MapWorkspaceActivityView['kind'] {
  if (activity.shop !== undefined) return 'shop';
  const encounter = activity.encounter;
  if (!encounter) return 'encounter';
  if ((encounter.enemies?.length ?? 0) > 0) return 'battle';
  return Number.isSafeInteger(encounter.rounds) ? 'rest' : 'encounter';
}

export function projectActivities(
  run: MapRun,
  definition: NonNullable<ReturnType<MapContentResolver['resolve']>>,
): readonly MapWorkspaceActivityView[] {
  const node = definition.nodes.find(candidate => candidate.id === run.currentNodeId);
  const activities = node?.activities ?? [];
  if (activities.length === 0) return Object.freeze([]);
  const completed = new Set(run.completedActivityIds);
  return Object.freeze(activities.map((activity, index): MapWorkspaceActivityView => Object.freeze({
    activityId: activity.id,
    title: mapActivityTitle(activity),
    kind: mapActivityKind(activity),
    index,
    total: activities.length,
    completed: completed.has(`${run.currentNodeId}/${activity.id}`),
    active: run.activeActivity?.activityId === activity.id,
  })));
}

export function projectShop(
  run: MapRun,
  definition: NonNullable<ReturnType<MapContentResolver['resolve']>>,
): MapWorkspaceShopView | null {
  const activeActivity = run.activeActivity;
  if (!activeActivity || activeActivity.kind !== 'shop') return null;
  const node = definition.nodes.find(candidate => candidate.id === activeActivity.nodeId);
  const activity = node?.activities?.find(candidate => candidate.id === activeActivity.activityId);
  const shop = activity?.shop;
  if (!shop) return null;
  const teamBalances = new Map(run.teamResources.map(row => [row.resourceId, row.value]));
  const hpCaps = new Map(definition.initialPartyHp.map(row => [row.characterId, row.maxHp]));
  const offers = shop.offers.map(offer => {
    const costs = (offer.costs ?? []).map(cost => Object.freeze({ resourceId: cost.resourceId, amount: cost.amount }));
    const effects = (offer.effects ?? []).map(effect => Object.freeze({ resourceId: effect.resourceId, amount: effect.amount }));
    const simulated = new Map(teamBalances);
    let affordable = true;
    for (const cost of costs) {
      const balance = simulated.get(cost.resourceId);
      if (balance === undefined || balance < cost.amount) {
        affordable = false;
        break;
      }
      simulated.set(cost.resourceId, balance - cost.amount);
    }
    if (affordable) {
      for (const effect of effects) {
        const balance = simulated.get(effect.resourceId);
        if (balance === undefined || balance + effect.amount < 0) {
          affordable = false;
          break;
        }
        simulated.set(effect.resourceId, balance + effect.amount);
      }
    }
    const healRow = offer.heal === undefined
      ? null
      : run.partyHp.find(row => row.characterId === offer.heal!.characterId) ?? null;
    const healAllowed = offer.heal === undefined
      || (healRow !== null && healRow.currentHp > 0 && healRow.currentHp < (hpCaps.get(offer.heal.characterId) ?? 0));
    return Object.freeze({
      offerId: offer.id,
      name: offer.name,
      ...(offer.description === undefined ? {} : { description: offer.description }),
      costs: Object.freeze(costs),
      effects: Object.freeze(effects),
      heal: offer.heal === undefined ? null : Object.freeze({ characterId: offer.heal.characterId, amount: offer.heal.amount }),
      canPurchase: affordable && healAllowed,
    });
  });
  return Object.freeze({
    nodeId: activeActivity.nodeId,
    activityId: activeActivity.activityId,
    title: shop.title ?? activity?.title ?? '商店',
    ...(shop.description === undefined ? {} : { description: shop.description }),
    draftVersion: activeActivity.shopDraftVersion,
    offers: Object.freeze(offers),
    lastPurchase: activeActivity.lastPurchase === null ? null : Object.freeze({
      offerId: activeActivity.lastPurchase.offerId,
      requestId: activeActivity.lastPurchase.requestId,
    }),
  });
}
