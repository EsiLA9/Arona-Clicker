import { afterEach, expect, it, vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import type { PaymentAuthorization } from '../../src/arona-clicker/contracts/economy/payment';
import type { SaveBasis } from '../../src/arona-clicker/contracts/runtime/save-checkpoint';
import { Expr, and, cond } from '../../src/engine/types';
import { ready } from '../../src/arona-clicker/runtime/command-commit';
import { resolveResourceAddress, readResourceAt } from '../../src/arona-clicker/state/resource-balances';
import { paymentRow, resourceAccount } from '../../src/arona-clicker/services/economy/payment-authorization';

const A = 'base:init:schale_office';
const B = 'base:init:millennium';
const WATER = 'proof:resource:water';
const TICKET = 'proof:resource:ticket';
const POND = 'proof:spot:pond';
const FACILITY = 'proof:spot:filter';
const STORY = 'proof:story:collect';
const ENTRY = 'proof:activestory:collect';
const EXPENSIVE = 'proof:init:expensive';
const AFFORDABLE = 'proof:init:affordable';
const basis = { ruleVersion: 'proof', effectiveDigest: 'proof', assetDigest: 'proof', materialDigest: 'proof' } satisfies SaveBasis;
const clock = { mode: 'paused', savedAt: 15, offlineEligible: false } as const;

function rules(withGameplay = false) {
  const pack = structuredClone(defaultDatapack);
  (pack.resourceDefinitions ??= []).push(
    { resourceId: WATER, label: '水滴' },
    { resourceId: TICKET, wallet: 'Global', label: '券' },
  );
  if (withGameplay) {
    const first = pack.inits.find(row => row.id === A)!;
    const second = pack.inits.find(row => row.id === B)!;
    first.enterEffects = [{ first: true, effects: [{ op: 'addResource', target: TICKET, value: 1 }] }];
    second.enterEffects = [{ first: true, effects: [{ op: 'addResource', target: WATER, value: 99 }] }];
    const areaId = first.defaultAreas[0];
    const area = pack.areas.find(row => row.id === areaId)!;
    area.defaultSpots.push(POND);
    pack.stories.push({ id: STORY, name: '接水', startContext: { type: 'area', areaId }, stages: { pick: { advance: 'input' } },
      nodes: [
        { id: 'collect', type: 'click', stageId: 'pick', interaction: { kind: 'button', text: '接水' } },
        { id: 'deliver', type: 'operation', action: { kind: 'state', effects: [
          { op: 'addResource', resourceId: WATER, amount: 2 },
          { op: 'addResource', resourceId: TICKET, amount: 3 },
        ] } },
        { id: 'done', type: 'talklet', stageId: 'pick', content: { kind: 'narration', text: '水接好了。' } },
      ],
    });
    pack.activeStories.push({ id: ENTRY, storyId: STORY, availableInits: [A], activation: { kind: 'active' },
      triggerCondition: and(), completionReward: { first: [{ op: 'addResource', target: WATER, value: 1 }] },
    });
    pack.spots.push(
      { id: POND, areaId, name: '池塘', description: '', purchaseOptions: [], tags: [],
        functionalities: [{ id: 'water', kind: 'flow', resource: WATER, amount: 8 }] },
      { id: FACILITY, areaId, name: '过滤器', description: '', tags: [], purchaseOptions: [8, 9].map(amount => ({
        id: 'filter-' + amount,
        condition: and(cond('resource', TICKET, '>=', 1)),
        costs: [
          { type: 'resource', resourceId: WATER, amount: Expr.const(amount) },
          { type: 'resource', resourceId: TICKET, amount: Expr.const(1) },
        ],
      })) },
    );
    for (const [id, amount] of [[EXPENSIVE, 9], [AFFORDABLE, 8]] as const) {
      pack.inits.push({ id, name: id, description: '', defaultAreas: [],
        purchaseCost: [{ resourceId: WATER, amount }, { resourceId: TICKET, amount: 1 }] });
    }
  }
  return pack;
}
const games: GameInstance[] = [];
afterEach(() => {
  for (const game of games.splice(0)) game.dispose();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function create(enterDefaultInit = true, withGameplay = false) {
  const game = new GameInstance();
  games.push(game);
  game.init([rules(withGameplay)], { enterDefaultInit });
  return { game, commands: createGameCommands(game) };
}

it('rejects settlement evidence from A even if B has precisely the same balance', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const { game, commands } = create();
  expect(commands.startNewGame(A)).toBe(true);
  game.mutations.setResource(WATER, 8);
  const address = resolveResourceAddress(game.registry, WATER, game.state)!;
  const row = paymentRow({
    account: resourceAccount(game.registry, WATER), lineId: 'proof', quantity: 1, flow: 'debit', origin: 'price',
  }, 2);
  let oldPayment!: PaymentAuthorization;
  const authorization = game.mutations.commandCommit.execute('proof.preflightA', () => {
    oldPayment = game.mutations.authorizePayment([row], game.mutations.stateForRules());
    return ready('quoted');
  });
  expect(authorization.status).toBe('committed');
  expect(oldPayment.payable).toBe(true);
  expect(commands.resumeInit(B)).toBe(true);
  game.mutations.setResource(WATER, 8);
  expect(() => readResourceAt(address, game.state)).toThrow('ResourceAddressOwnerMismatch');
  const outcome = game.mutations.commandCommit.execute('proof.outOfWorld', () => {
    game.mutations.applyAuthorizedPayment(oldPayment);
    return ready('paid');
  });
  expect(outcome.status).toBe('rejected');
  expect(game.state.resources[WATER]).toBe(8);
  expect(game.state.initSnapshots?.[A]?.resources[WATER]).toBe(8);
});


it('produces a custom resource, refuses 9+1 with A=8/B=99, settles 8+1 once, and cold-restores both wallets', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const { game, commands } = create(false, true);
  expect(commands.startNewGame(A)).toBe(true);
  expect(commands.tick()).toMatchObject({ status: 'committed' });
  expect(game.getView().resources).toMatchObject({ [WATER]: 8, [TICKET]: 1 });
  const offerA = commands.quoteInit(AFFORDABLE);
  if (offerA.status !== 'ready') throw Error(JSON.stringify(offerA));
  expect(commands.resumeInit(B)).toBe(true);
  expect(game.getView().resources).toMatchObject({ [WATER]: 99, [TICKET]: 1 });
  expect(commands.purchaseInit({ accepted: offerA.terms })).toMatchObject({
    status: 'rejected', reason: 'StaleCommerceBinding',
  });
  expect(commands.resumeInit(A)).toBe(true);
  const before = structuredClone(game.state);
  const stats = game.statsService.getSnapshot();
  expect(commands.quoteInit(EXPENSIVE)).toMatchObject({
    status: 'blocked', reason: 'InsufficientFunds', payment: {
      accounts: [{ account: { id: WATER, scope: 'init' }, rawBefore: 8, missing: { units: '1000000' } },
        { account: { id: TICKET, scope: 'global' }, rawBefore: 1, missing: { units: '0' } }],
    },
  });
  expect(game.state).toEqual(before);
  expect(game.statsService.getSnapshot()).toEqual(stats);

  const offer = commands.quoteInit(AFFORDABLE);
  if (offer.status !== 'ready') throw Error(JSON.stringify(offer));
  let notifications = 0;
  game.eventBus.observe('initUnlocked', () => { notifications++; throw Error('test observation failure'); });
  const settled = commands.purchaseInit({ accepted: offer.terms });
  expect(settled).toMatchObject({
    status: 'committed', replayed: false, notificationWarnings: [expect.anything()],
    result: { ledger: [
      { account: { id: WATER, scope: 'init' }, charged: { units: '8000000' }, after: { units: '0' } },
      { account: { id: TICKET, scope: 'global' }, charged: { units: '1000000' }, after: { units: '0' } },
    ] },
  });
  expect(commands.purchaseInit({ accepted: offer.terms })).toMatchObject({ status: 'committed', replayed: true });
  expect(notifications).toBe(1);
  expect(game.getView().resources).toMatchObject({ [WATER]: 0, [TICKET]: 0 });
  expect(game.state.unlockedInits).toContain(AFFORDABLE);
  expect(game.state.unlockedInits).not.toContain(EXPENSIVE);
  expect(game.state.initSnapshots?.[B]?.resources[WATER]).toBe(99);

  const saved = game.captureCurrentCheckpoint(basis, clock, () => null);
  if (saved.status !== 'captured') throw Error(JSON.stringify(saved));
  expect(saved.checkpoint.global.resources).toEqual({ [TICKET]: 0 });
  expect(saved.checkpoint.worlds.find(row => row.initId === A)?.facts.resources[WATER]).toBe(0);
  const cold = create(false, true);
  const after = cold.game.prepareCurrentRestore(JSON.stringify(saved.checkpoint), basis, { kind: 'startup', sampledNow: 15 }, () => null);
  if (after.status !== 'ready') throw Error(JSON.stringify(after));
  cold.game.installCurrentRestore(after.plan);
  expect(cold.game.getView().resources).toMatchObject({ [WATER]: 0, [TICKET]: 0 });
  expect(cold.commands.resumeInit(B)).toBe(true);
  expect(cold.game.getView().resources).toMatchObject({ [WATER]: 99, [TICKET]: 0 });
  expect(cold.commands.resumeInit(A)).toBe(true);
  expect(cold.game.getView().resources).toMatchObject({ [WATER]: 0, [TICKET]: 0 });
  expect(cold.commands.purchaseInit({ accepted: offer.terms })).toMatchObject({ status: 'rejected', reason: 'StaleCommerceBinding' });
});

it('a facility price uses both resolved wallets and publishes only with the installed level', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const { game, commands } = create(false, true);
  expect(commands.startNewGame(A)).toBe(true);
  expect(commands.tick()).toMatchObject({ status: 'committed' });
  const previous = structuredClone(game.state);
  expect(commands.unlockSpot(FACILITY, 'filter-9')).toMatchObject({ status: 'rejected' });
  expect(game.state).toEqual(previous);
  const rule = vi.fn(() => {
    const draft = game.mutations.stateForRules();
    expect(draft.spotLevels[FACILITY]).toBe(1);
    expect(draft.resources[WATER]).toBe(0);
    expect(draft.globalResources?.[TICKET]).toBe(0);
  });
  const off = game.eventBus.on('resourceChanged', rule);
  expect(commands.unlockSpot(FACILITY, 'filter-8')).toMatchObject({ status: 'committed' });
  off();
  expect(rule).toHaveBeenCalledTimes(2);
  expect(game.state.spotLevels[FACILITY]).toBe(1);
});

it('formal checkpoint capture rejects a non-owning wallet without mutating either balance', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const { game, commands } = create(false, true);
  expect(commands.startNewGame(A)).toBe(true);
  const temporary = game.captureSaveData();
  temporary.playerState.resources[TICKET] = 99;
  expect(() => game.load(temporary)).toThrow(/belongs to a different account/);
  expect(game.state.resources[TICKET]).toBeUndefined();
  game.state.resources[TICKET] = 99; // deliberate bypass; equivalent to a wallet projection bug
  expect(game.getView().resources[TICKET]).toBe(1);
  expect(game.captureCurrentCheckpoint(basis, clock, () => null)).toMatchObject({
    status: 'rejected', issue: { code: 'resource-scope' },
  });
  expect(game.state.resources[TICKET]).toBe(99);
  expect(game.state.globalResources?.[TICKET]).toBe(1);
});


it('consumes a command authorization once even when its net wallet balance stays the same', () => {
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const { game, commands } = create(false, true);
  expect(commands.startNewGame(A)).toBe(true);
  const account = resourceAccount(game.registry, TICKET);
  const row = { account, lineId: 'proof', quantity: 1 } as const;
  const stats = game.statsService.getSnapshot();
  const answer = game.mutations.commandCommit.execute('proof.singleUse', () => {
    const payment = game.mutations.authorizePayment([
      paymentRow({ ...row, origin: 'price', flow: 'debit' }, 1),
      paymentRow({ ...row, origin: 'offer', flow: 'grant' }, 1),
    ], game.mutations.stateForRules());
    game.mutations.applyAuthorizedPayment(payment);
    game.mutations.applyAuthorizedPayment(payment);
    return ready('paid twice');
  });
  expect(answer).toMatchObject({ status: 'rejected', diagnostic: { message: 'PaymentNotPrepared' } });
  expect(game.state.globalResources?.[TICKET]).toBe(1);
  expect(game.statsService.getSnapshot()).toEqual(stats);
});


it('authored click effects and the completion reward credit the declared wallets, once', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  const { game, commands } = create(false, true);
  expect(commands.startNewGame(A)).toBe(true);
  expect(commands.startCardStory(ENTRY, null)).toMatchObject({ success: true });
  const view = game.story.getPlaybackView(null);
  expect(view.phase).toBe('input');
  expect(game.state.resources[WATER]).toBeUndefined();
  expect(game.state.globalResources?.[TICKET]).toBe(1);
  expect(commands.submitStoryInput(null, view.token!)).toMatchObject({ success: true });
  expect(game.state.resources[WATER]).toBe(2);
  expect(game.state.globalResources?.[TICKET]).toBe(4);
  commands.submitStoryInput(null, view.token!);
  expect(game.state.resources[WATER]).toBe(2);
  for (let i = 0; i < 12 && ['operation', 'typing', 'thinking'].includes(game.story.getPlaybackView(null).phase); i++) {
    vi.advanceTimersToNextTimer();
  }
  const ending = game.story.getPlaybackView(null);
  expect(ending.phase).toBe('continue');
  expect(commands.continueStory(null, ending.token!)).toMatchObject({ settlement: { status: 'committed' } });
  expect(game.state.resources[WATER]).toBe(3);
  commands.continueStory(null, ending.token!);
  expect(game.state.resources[WATER]).toBe(3);
  expect(game.state.globalResources?.[TICKET]).toBe(4);
});

it('0610 separates click 6, paid 6, production 8, reward 2, paid 8; B production does not fund A', () => {
  vi.spyOn(console,'debug').mockImplementation(() => {});
  const { game, commands } = create(false);
  expect(commands.startNewGame(A)).toBe(true);
  const m = game.mutations;
  const commit = (label: string, op: () => void) => m.commandCommit.execute(label, () => { op(); return ready(true); });
  const debit = (n: number) => commit('buy', () => m.applyAuthorizedPayment(m.authorizePayment([
    paymentRow({ account:resourceAccount(game.registry,WATER), lineId:'sample', quantity:1, flow:'debit', origin:'price' }, n),
  ], m.stateForRules())));
  const metric = (scope: string, kind: string) => game.statsService.evaluate('$'+scope+kind+'Amount '+WATER);
  expect(commit('click',()=>m.creditClickedResource(WATER,6)).status).toBe('committed');
  expect(debit(6).status).toBe('committed');
  expect(commit('production',()=>m.produceResource(WATER,8)).status).toBe('committed');
  expect(commit('gift',()=>m.applyEffect({op:'addResource',target:WATER,value:2})).status).toBe('committed');
  expect(debit(8).status).toBe('committed');
  expect(debit(3).status).toBe('rejected');
  expect(commit('zero',()=>m.applyEffect({op:'addResource',target:WATER,value:0})).status).toBe('committed');
  expect(game.state.resources[WATER]).toBe(2);
  expect(['Inflow','Clicked','Produced','Rewarded','Consumed'].map(k=>metric('CurrentRun',k))).toEqual([16,6,8,2,14]);
  expect(commands.resumeInit(B)).toBe(true);
  expect(commit('production',()=>m.produceResource(WATER,3)).status).toBe('committed');
  expect(game.state.resources[WATER]).toBe(3);
  expect(metric('Global','Produced')).toBe(11);
  expect(commands.resumeInit(A)).toBe(true);
  expect(game.state.resources[WATER]).toBe(2);
  expect(metric('CurrentRun','Produced')).toBe(8);
});
