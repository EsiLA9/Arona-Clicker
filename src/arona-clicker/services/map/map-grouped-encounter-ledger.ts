import type { MapRunEncounterSettlementResourceChange, MapRunEncounterActionSettlement, MapRunEncounterSourceSettlement, MapRunEncounterItemSettlement } from '../../contracts/map/map-run';

import { MapRunError, type MapRunSlot } from './map-run-model';

import { actorResourceKey } from './map-run-resources';

type Encounter = NonNullable<MapRunSlot['run']['activeEncounter']>;
export function createGroupedResourceLedger(slot: MapRunSlot, encounter: Encounter, recordProgramResourceSettlement: import('./map-grouped-encounter-trace').GroupedTrace['recordProgramResourceSettlement']) {
  const actorBalances = new Map(slot.run.actorResources.map(balance => [
    actorResourceKey(balance.characterId, balance.resourceId), balance.value,
  ]));
  const teamBalances = new Map(slot.run.teamResources.map(balance => [balance.resourceId, balance.value]));
  const enemyActorBalances = new Map(encounter.enemyActorResources.map(balance => [
    actorResourceKey(balance.enemyId, balance.resourceId), balance.value,
  ]));
  const enemyTeamBalances = new Map(encounter.enemyTeamResources.map(balance => [balance.resourceId, balance.value]));
  const requiredCosts = new Map<string, {
    readonly scope: 'actor' | 'team';
    readonly characterId?: string;
    readonly enemyId?: string;
    readonly teamSide?: 'enemy';
    readonly resourceId: string;
    amount: bigint;
  }>();
  const addRequiredCosts = (resourceChanges: readonly MapRunEncounterSettlementResourceChange[]) => {
    for (const change of resourceChanges) {
      if (change.kind !== 'cost') continue;
      const key = JSON.stringify([change.scope, change.characterId ?? change.enemyId ?? null, change.teamSide ?? 'party', change.resourceId]);
      const existing = requiredCosts.get(key);
      requiredCosts.set(key, {
        scope: change.scope,
        ...(change.characterId === undefined ? {} : { characterId: change.characterId }),
        ...(change.enemyId === undefined ? {} : { enemyId: change.enemyId }),
        ...(change.teamSide === undefined ? {} : { teamSide: change.teamSide }),
        resourceId: change.resourceId,
        amount: (existing?.amount ?? 0n) + BigInt(-change.delta),
      });
    }
  };

  function settleParty(playerCostRequired: number, settlements: readonly MapRunEncounterActionSettlement[], ability: MapRunEncounterSourceSettlement | null, item: MapRunEncounterItemSettlement | null) {
    if (!Number.isSafeInteger(playerCostRequired) || playerCostRequired > slot.run.playerCost) {
      throw new MapRunError(['the Encounter round cannot pay its combined PlayerCost costs']);
    }
    for (const required of requiredCosts.values()) {
      const key = required.scope === 'actor' && (required.characterId !== undefined || required.enemyId !== undefined)
        ? actorResourceKey(required.characterId ?? required.enemyId!, required.resourceId)
        : required.resourceId;
      const startingBalance = required.scope === 'actor'
        ? required.enemyId === undefined ? actorBalances.get(key) : enemyActorBalances.get(key)
        : required.teamSide === 'enemy' ? enemyTeamBalances.get(key) : teamBalances.get(key);
      if (startingBalance === undefined) {
        throw new MapRunError([`Action costs reference a resource without a MapRun balance: "${required.resourceId}"`]);
      }
      if (required.amount > BigInt(startingBalance)) {
        throw new MapRunError([`the fixed-party round cannot afford resource cost "${required.resourceId}"`]);
      }
    }
    for (const required of requiredCosts.values()) {
      const key = required.scope === 'actor' && (required.characterId !== undefined || required.enemyId !== undefined)
        ? actorResourceKey(required.characterId ?? required.enemyId!, required.resourceId)
        : required.resourceId;
      const balance = required.scope === 'actor'
        ? required.enemyId === undefined ? actorBalances.get(key)! : enemyActorBalances.get(key)!
        : required.teamSide === 'enemy' ? enemyTeamBalances.get(key)! : teamBalances.get(key)!;
      const afterCosts = balance - Number(required.amount);
      if (!Number.isSafeInteger(afterCosts) || afterCosts < 0) {
        throw new MapRunError([`the fixed-party round produced an invalid post-cost balance for "${required.resourceId}"`]);
      }
      if (required.scope === 'actor') {
        if (required.enemyId === undefined) actorBalances.set(key, afterCosts);
        else enemyActorBalances.set(key, afterCosts);
      } else if (required.teamSide === 'enemy') enemyTeamBalances.set(key, afterCosts);
      else teamBalances.set(key, afterCosts);
    }

    const resourceSettlements = [
      ...settlements.map(settlement => ({ actionId: settlement.actionId, resourceChanges: settlement.resourceChanges })),
      ...(ability ? [{ actionId: ability.actionId, resourceChanges: ability.resourceChanges }] : []),
      ...(item ? [{ actionId: item.actionId, resourceChanges: item.resourceChanges }] : []),
    ];
    for (const settlement of resourceSettlements) {
      for (const change of settlement.resourceChanges) {
        if (change.kind !== 'effect') continue;
        const key = change.scope === 'actor' && (change.characterId !== undefined || change.enemyId !== undefined)
          ? actorResourceKey(change.characterId ?? change.enemyId!, change.resourceId)
          : change.resourceId;
        const targetBalances = change.scope === 'actor'
          ? change.enemyId === undefined ? actorBalances : enemyActorBalances
          : change.teamSide === 'enemy' ? enemyTeamBalances : teamBalances;
        const currentBalance = targetBalances.get(key) ?? 0;
        const afterEffect = currentBalance + change.delta;
        if (!Number.isSafeInteger(afterEffect) || afterEffect < 0) {
          throw new MapRunError([`Action "${settlement.actionId}" effect would leave an invalid balance for "${change.resourceId}"`]);
        }
        targetBalances.set(key, afterEffect);
        recordProgramResourceSettlement(change, currentBalance, afterEffect);
      }
    }

  }
  const applyEnemyResourceChanges = (actionId: string, changes: readonly MapRunEncounterSettlementResourceChange[]) => {
    for (const kind of ['cost', 'effect'] as const) {
      for (const change of changes) {
        if (change.kind !== kind) continue;
        const key = change.scope === 'actor'
          ? actorResourceKey(change.characterId ?? change.enemyId ?? '', change.resourceId)
          : change.resourceId;
        const balances = change.scope === 'actor'
          ? change.enemyId === undefined ? actorBalances : enemyActorBalances
          : change.teamSide === 'enemy' ? enemyTeamBalances : teamBalances;
        const current = balances.get(key) ?? 0;
        const next = current + change.delta;
        if (!Number.isSafeInteger(next) || next < 0) {
          throw new MapRunError([`Action "${actionId}" would leave an invalid balance for "${change.resourceId}"`]);
        }
        balances.set(key, next);
        recordProgramResourceSettlement(change, current, next);
      }
    }
  };
  const enemyActionCostsArePayable = (changes: readonly MapRunEncounterSettlementResourceChange[]) => {
    const requirements = new Map<string, { readonly balance: number; amount: bigint }>();
    for (const change of changes) {
      if (change.kind !== 'cost') continue;
      const key = JSON.stringify([change.scope, change.characterId ?? change.enemyId ?? null, change.teamSide ?? 'party', change.resourceId]);
      const balance = change.scope === 'actor'
        ? change.enemyId === undefined
          ? actorBalances.get(actorResourceKey(change.characterId ?? '', change.resourceId)) ?? 0
          : enemyActorBalances.get(actorResourceKey(change.enemyId, change.resourceId)) ?? 0
        : change.teamSide === 'enemy' ? enemyTeamBalances.get(change.resourceId) ?? 0 : teamBalances.get(change.resourceId) ?? 0;
      const previous = requirements.get(key);
      requirements.set(key, { balance, amount: (previous?.amount ?? 0n) + BigInt(-change.delta) });
    }
    return [...requirements.values()].every(row => row.amount <= BigInt(row.balance));
  };

  return { actorBalances, teamBalances, enemyActorBalances, enemyTeamBalances, addRequiredCosts, settleParty, applyEnemyResourceChanges, enemyActionCostsArePayable };
}
export type GroupedResourceLedger = ReturnType<typeof createGroupedResourceLedger>;
