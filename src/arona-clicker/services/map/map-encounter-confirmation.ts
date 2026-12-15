import type { MapRunEncounterSnapshot, MapRunEncounterSourceTarget } from '../../contracts/map/map-run';

/** Only owner-controlled player decisions; ordered, detached, and excludes simulation results. */
export function mapEncounterChoiceKey(encounter: Pick<MapRunEncounterSnapshot, 'overrides'|'targetSelections'|'abilityDraft'|'itemDraft'>): string {
  const target = (t:MapRunEncounterSourceTarget|null) => t === null ? null
    : t.kind === 'partyCharacter' ? ['party',t.characterId] : ['enemy',t.enemyId];
  const a = encounter.abilityDraft;
  const i = encounter.itemDraft;
  return JSON.stringify([
    encounter.overrides.map(o=>[o.characterId,o.kind,o.actionId]),
    encounter.targetSelections.map(row=>[row.characterId,row.targetCharacterId ?? null,row.targetEnemyId ?? null,
      row.targetCard === undefined ? null : [row.targetCard.id,row.targetCard.scope.runId,row.targetCard.scope.mapId,
        row.targetCard.scope.nodeId,row.targetCard.scope.activityId,row.targetCard.scope.round],
      row.additionalTargetCharacterId ?? null,row.additionalTargetEnemyId ?? null]),
    a ? [a.actionId,target(a.target),target(a.additionalTarget)] : null,
    i ? [i.itemId,i.actionId,target(i.target),target(i.additionalTarget)] : null,
  ]);
}
