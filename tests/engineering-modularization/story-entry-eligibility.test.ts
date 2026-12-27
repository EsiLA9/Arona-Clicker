import { expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import type { ActiveStoryEntry, PassiveStoryEntry } from '../../src/data-services/contracts/story-entry';
import type { StoryDef } from '../../src/data-services/contracts/story';
import { and } from '../../src/engine/types';
import { checkStartEligibility, resolveStartDocument, type StartEligibilityFacts } from '../../src/arona-clicker/services/story/story-entry-eligibility';
import { availableInInit } from '../../src/arona-clicker/services/story/story-entry-facts';

const root: StoryDef = { id: 'fixture:story:root', name: 'Fixture', startContext: { type: 'chara', characterId: "base:variant:shiroko" },
  nodes: [{ type: 'talklet', id: 'read', content: { kind: 'narration', text: 'read' } }] };
const active: ActiveStoryEntry = { id: 'fixture:activestory:one', storyId: root.id, availableInits: ['fixture:init:current'],
  activation: { kind: 'active' }, triggerCondition: and(), travelToStartContext: true };
const repeatable: PassiveStoryEntry = { ...active, id: 'fixture:passivestory:one', activation: { kind: 'random', weight: 1, repeatable: true } };
const facts = (): StartEligibilityFacts => ({
  activeInit: () => 'fixture:init:current', meetsTrigger: () => true, meetsActivation: () => true,
  completedEntry: () => false, blockedByNestedRun: () => false, isKizunaEntry: () => false,
  occupancy: () => undefined, causeHandoffCount: () => 0,
});

it('explains the real start gate in order without consulting later facts for a denied Init or type', () => {
  const reads = facts();
  const condition = vi.spyOn(reads, 'meetsTrigger');
  const completed = vi.spyOn(reads, 'completedEntry');
  reads.activeInit = () => 'wrong-world';
  expect(availableInInit(active, reads.activeInit())).toBe(false);
  expect(checkStartEligibility({ entry: active, root }, 'active', null, undefined, false, reads)).toMatchObject({ error: { error: 'ConditionNotMet' } });
  expect(condition).not.toHaveBeenCalled();
  expect(completed).not.toHaveBeenCalled();
  const catalog = { entries: new Map([[active.id, active]]), documents: new Map([[root.id, root]]), areas: [] };
  expect(resolveStartDocument(catalog, active.id, 'passive')).toMatchObject({ error: { error: 'WrongStoryType' } });
  expect(resolveStartDocument(catalog, active.id, 'active')).toMatchObject({ entry: active, root });
});

it('retains intentional card/replay bypasses without bypassing nested-run or continuation occupancy', () => {
  const reads = facts();
  reads.activeInit = () => 'wrong-world';
  reads.completedEntry = () => true;
  const card = { force: true, replaceAny: true, skipConditions: true };
  expect(checkStartEligibility({ entry: active, root }, 'active', null, card, false, reads)).toEqual({ contextOwner: "base:variant:shiroko", handoffCount: 0 });
  reads.blockedByNestedRun = () => true;
  expect(checkStartEligibility({ entry: active, root }, 'active', null, card, false, reads)).toMatchObject({ error: { error: 'AlreadyActive' } });
  reads.blockedByNestedRun = () => false;
  reads.occupancy = () => ({ continuationWait: true, type: 'passive', blocksInteraction: false });
  expect(checkStartEligibility({ entry: active, root }, 'active', null, card, false, reads)).toMatchObject({ error: { error: 'AlreadyActive' } });
  expect(checkStartEligibility({ entry: active, root }, 'active', null, { skipConditions: true }, true, reads)).toEqual({ contextOwner: "base:variant:shiroko", handoffCount: 0 });
});

it('does not reject a completed repeatable random Entry but still enforces the chain limit', () => {
  const reads = facts();
  reads.completedEntry = () => true;
  expect(checkStartEligibility({ entry: active, root }, 'active', null, undefined, false, reads)).toMatchObject({ error: { error: 'AlreadyCompleted' } });
  expect(checkStartEligibility({ entry: repeatable, root }, 'passive', null, undefined, false, reads)).toEqual({ contextOwner: "base:variant:shiroko", handoffCount: 0 });
  reads.causeHandoffCount = () => 65;
  expect(checkStartEligibility({ entry: repeatable, root }, 'passive', null, undefined, false, reads)).toMatchObject({ error: { error: 'PlaybackFailed', detail: 'StoryHandoffLimitExceeded' } });
});

it('checks the activation again even when the independent trigger passes', () => {
  const reads = facts();
  reads.meetsActivation = () => false;
  expect(checkStartEligibility({entry:active,root},'active',null,undefined,false,reads)).toMatchObject({error:{error:'ConditionNotMet'}});
  expect(checkStartEligibility({entry:active,root},'active',null,{force:true},false,reads)).toMatchObject({error:{error:'ConditionNotMet'}});
  expect(checkStartEligibility({entry:active,root},'active',null,{force:true,skipConditions:true},false,reads)).toMatchObject({handoffCount:0});
});

it.each(['level-first','read-first'] as const)('keeps rooftop Lv.1 AND the original drink-reading condition: %s', order => {
  const owner = 'base:variant:shiroko';
  const drink = 'base:story:shiroko_drink_invite';
  const rooftop = 'base:passivestory:shiroko_rooftop_invite';
  const readEntry = 'fixture:activestory:read-drink';
  const world = 'base:init:schale_office';
  const data = structuredClone(defaultDatapack);
  // Preserve the actual Base declarations under test; a one-line body supplies a real completed receipt without the long invitation.
  const document = data.stories!.find(story=>story.id===drink)!;
  const actual = data.passiveStories!.find(entry=>entry.id===rooftop)!;
  expect(actual.activation).toEqual({kind:'affection',when:{kind:'level',level:1}});
  expect(actual.triggerCondition).toMatchObject({type:'AND',conditions:[{target:'hasReadStory',key:drink,comparator:'==',value:1}]});
  data.stories = data.stories!.map(story=>story.id===drink ? {...document,nodes:[{type:'talklet',id:'read',content:{kind:'narration',text:'read drink invitation'}}]} : story);
  data.activeStories!.push({id:readEntry,storyId:drink,availableInits:[world],activation:{kind:'active'},triggerCondition:and()});
  const make = () => {
    const game = new GameInstance();
    game.init([data],{enterDefaultInit:false});
    return game;
  };
  const game = make();
  let reopened: GameInstance | undefined;
  try {
    expect(game.inits.startNewGame(world)).toBe(true);
    game.story.resetPlayback();
    const ready = () => game.story.startStory(rooftop,'passive',owner);
    const level = () => game.mutations.acquireCharacter(owner,'story');
    const read = () => {
      expect(game.story.startActiveStory(readEntry,null).success).toBe(true);
      expect(game.story.continueStory(null,game.story.getPlaybackView(null).token!).success).toBe(true);
      expect(game.story.hasCompletedEntry(readEntry)).toBe(true);
    };
    expect(ready()).toMatchObject({success:false,error:'ConditionNotMet'});
    if (order==='level-first') level(); else read();
    expect(ready()).toMatchObject({success:false,error:'ConditionNotMet'});
    const save = game.save();
    reopened = make(); reopened.load(save,{strictResume:true});
    expect(reopened.story.startStory(rooftop,'passive',owner)).toMatchObject({success:false,error:'ConditionNotMet'});
    if (order==='level-first') read(); else level();
    expect(ready()).toMatchObject({success:true});
  } finally {
    reopened?.dispose();
    game.dispose();
  }
});
