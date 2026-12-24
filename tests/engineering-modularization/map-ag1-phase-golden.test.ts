import { expect, it, vi } from 'vitest';
import { MapRunService } from '../../src/arona-clicker/services/map/map-run-service';
import { mapEncounterChoiceKey } from '../../src/arona-clicker/services/map/map-encounter-confirmation';
import type { MapRun } from '../../src/arona-clicker/contracts/map/map-run';
import type { GameplayMapDef } from '../../src/data-services/contracts/gameplay-map';
import { gameplayBStatusDamageRewardExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-status-damage-reward-example';
import { gameplayBStatusExpiryRewardExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-status-expiry-reward-example';
import { gameplayBCardModifierExampleMap, gameplayBShieldExampleMap } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import beforeCards from '../../ai/initiatives/map-operation-decomposition/baseline/ag1-card-shield-phases.json';
import before from '../../ai/initiatives/map-operation-decomposition/baseline/ag1-status-phases.json';

const party = [{characterId:'shiroko',variantId:'fixture-shiroko'}, {characterId:'serika',variantId:'fixture-serika'}];
const token = (run: MapRun) => {
  const round=run.activeEncounter!;
  return {nodeId:round.nodeId,round:round.round,draftVersion:round.draftVersion};
};
function open(definition: GameplayMapDef) {
  const owner = new MapRunService({resolve:id=>id===definition.id?definition:null},
    variant=>party.find(row=>row.variantId===variant)?.characterId);
  const start = owner.start(definition.id,party);
  return {owner,run:owner.move(start.runId,'practice',start.step)};
}
function observedRound(owner: MapRunService, run: MapRun) {
  const actions = owner.previewActions(run.runId);
  const plan = owner.previewEncounterCommit(run.runId);
  expect(plan?.canCommit, JSON.stringify(plan?.diagnostics)).toBe(true);
  expect(owner.previewActions(run.runId)).toEqual(actions);
  expect(owner.previewEncounterCommit(run.runId)).toEqual(plan);
  expect(owner.getSnapshot()).toEqual(run);
  const next = owner.commitEncounterRound({runId:run.runId,requestId:'confirmed-'+run.commitVersion,
    expectedStep:run.step,expectedCommitVersion:run.commitVersion,choiceKey:mapEncounterChoiceKey(run.activeEncounter!),draft:token(run)});
  return {next,evidence:{actions,plan,receipt:next.lastEncounterCommit,partyHp:next.partyHp,
    actorResources:next.actorResources,teamResources:next.teamResources,playerCost:next.playerCost,
    round:next.activeEncounter}};
}
function canonical(value: unknown) {
  const names = new Map<string,string>();
  return JSON.parse(JSON.stringify(value).replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,id=>{
    if(!names.has(id))names.set(id,'UUID'+(names.size+1));
    return names.get(id)!;
  }));
}

it('matches original AG-1 source, ability, damage reward, expiry and read-only preview evidence', () => {
  const random = vi.spyOn(Math,'random').mockReturnValue(0.3125);
  const damage = open(gameplayBStatusDamageRewardExampleMap);
  const expiry = open(gameplayBStatusExpiryRewardExampleMap);
  try {
    const selected = damage.owner.setPreparedTarget(damage.run.runId,'shiroko','serika',token(damage.run));
    const d = observedRound(damage.owner,selected);
    expect(d.next.lastEncounterCommit?.executionSequence?.map(row=>row.sourceKind)).toEqual(['partyAction','enemyAction']);
    expect(d.next.lastEncounterCommit?.statusDamageTriggerTrace).toHaveLength(1);
    expect(d.next.actorResources.find(row=>row.characterId==='serika'&&row.resourceId==='focus')?.value).toBe(1);
    const chosen = expiry.owner.setAbilityDraft(expiry.run.runId,'apply-regen',{kind:'partyCharacter',characterId:'serika'},token(expiry.run));
    const first = observedRound(expiry.owner,chosen);
    const second = observedRound(expiry.owner,first.next);
    const third = observedRound(expiry.owner,second.next);
    expect(first.next.lastEncounterCommit?.ability?.playerCostSpent).toBe(1);
    expect(third.next.lastEncounterCommit?.statusExpiryTriggerTrace).toHaveLength(1);
    expect(third.next.actorResources.find(row=>row.characterId==='serika'&&row.resourceId==='focus')?.value).toBe(1);
    const result=canonical([d.evidence,first.evidence,second.evidence,third.evidence]);
    expect(result).toEqual(before);
  } finally { damage.owner.dispose();expiry.owner.dispose();random.mockRestore(); }
});


it('matches original AG-1 two-party CardRef ordering, actual modifier HP and shield/cost settlement', () => {
  const random = vi.spyOn(Math,'random').mockReturnValue(0.3125);
  const cards = open(gameplayBCardModifierExampleMap);
  const shield = open(gameplayBShieldExampleMap);
  try {
    const cardPreview = cards.owner.previewActions(cards.run.runId)!;
    const legal = cardPreview.preparedActions.find(row=>row.characterId==='shiroko')!.legalTargetCards!;
    expect(legal).toHaveLength(1);
    const cardSelected = cards.owner.setPreparedCardTarget(cards.run.runId,'shiroko',legal[0]!,token(cards.run));
    const targetSelected = cards.owner.setPreparedTarget(cardSelected.runId,'serika','shiroko',token(cardSelected));
    const card = observedRound(cards.owner,targetSelected);
    expect(card.next.lastEncounterCommit?.cardEffectModifierReceipts?.[0]).toMatchObject({outcome:'applied',hits:[{modifiedRequestedAmount:4,hpDelta:4}]});
    const shieldSelected = shield.owner.setPreparedTarget(shield.run.runId,'shiroko','serika',token(shield.run));
    const guarded = observedRound(shield.owner,shieldSelected);
    expect(guarded.next.actorResources.find(row=>row.characterId==='shiroko'&&row.resourceId==='focus')?.value).toBe(0);
    expect(guarded.next.partyHp.find(row=>row.characterId==='serika')?.currentHp).toBe(8);
    expect(guarded.next.lastEncounterCommit?.shieldTrace?.length).toBeGreaterThan(0);
    expect(canonical([card.evidence,guarded.evidence])).toEqual(beforeCards);
  } finally { cards.owner.dispose();shield.owner.dispose();random.mockRestore(); }
});
