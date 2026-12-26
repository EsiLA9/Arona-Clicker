// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { Resource } from '../../src/arona-clicker/types/ids';
import { Expr, value } from '../../src/engine/types';
import { UIController } from '../../src/ui/controller/controller';
import { renderNextShopPage } from '../../src/ui/components/inventory/next-shop-page';
import { ShopSession } from '../../src/ui/pages/shop-session';
import { createUIContext } from '../../src/ui/runtime/context';

const controllers: { game: GameInstance; ui: UIController }[] = [];
afterEach(() => {
  for (const { ui, game } of controllers.splice(0)) { ui.destroy(); game.dispose(); }
  document.body.replaceChildren();
  vi.restoreAllMocks();
});
const spot = 'base:spot:abydos_cafe';
const shop = 'base:shop:abydos-cafe';
const dynamic = 'receipt-proof';
function mount(random?: NonNullable<ConstructorParameters<typeof GameInstance>[0]>['gachaRandomUnit']) {
  const pack = structuredClone(defaultDatapack);
  (pack.resourceDefinitions ??= []).push({ resourceId: "test:resource:price", label: "Price source" });
  pack.shops![0].entries.push({
    id: dynamic, name: '结算证据', price: { unitCosts: [
      { type: 'resource', resourceId: Resource.Credit, amount: Expr.val(value('res', { resource: 'test:resource:price' })) },
    ] }, offer: { type: 'resource', resourceId: Resource.Credit, amount: Expr.const(2) },
  });
  (pack.triggerDefs ??= []).push({ id:'base:trigger:feedback-proof', once:false,
    on:{kind:'shop',shopId:shop,entryId:dynamic}, effects:[{ op:'addResource',target:Resource.Credit,value:1 }] });
  const game = new GameInstance({ gachaRandomUnit: random });
  game.init([pack]);
  const commands = createGameCommands(game);
  commands.unlockInit('base:init:abydos');
  expect(commands.startNewGame(random ? 'base:init:schale_office' : 'base:init:abydos')).toBe(true);
  game.mutations.setSpotLevel(spot, 1);
  game.mutations.setResource(Resource.Credit, 25);
  game.mutations.setResource('test:resource:price', 5);
  const root = document.body.appendChild(document.createElement('main'));
  const ui = new UIController(game, root);
  controllers.push({ ui, game });
  ui.started = true;
  ui.render();
  const find = (selector: string, from: ParentNode = root) => {
    const node = from.querySelector<HTMLButtonElement>(selector);
    expect(node, selector).not.toBeNull();
    return node!;
  };
  return { ui, game, root, find };
}
function add(ui: UIController, find: ReturnType<typeof mount>['find']) {
  ui.openSpotShop(spot);
  find(`[data-next-shop-select="${dynamic}"]`).click();
  find(`[data-next-shop-add="${dynamic}"]`).click();
  find('[data-next-shop-basket]').click();
  const shown = ui.panelState.workspace;
  if (shown?.type !== 'shop') throw Error('No actual shop mounted');
  return shown;
}

it('rejects an unseen re-quote, keeps selection and shows the actual charge, grant and rule write once', () => {
  const { ui, game, root, find } = mount();
  const workspace = add(ui, find);
  const old = find('[data-next-shop-checkout]');
  game.mutations.setResource('test:resource:price', 9);
  // Build a fresh non-mounted frame. It is not the terms signed by old.
  renderNextShopPage(createUIContext(game), ui.panelState);
  expect(old.isConnected).toBe(true);
  old.click();
  expect(game.state.resources[Resource.Credit]).toBe(25);
  expect(game.getRecentCommerce()).toHaveLength(0);
  expect(workspace.session.lines()).toEqual([{entryId:dynamic,quantity:1}]);
  expect(root.textContent).toContain('报价已变化');
  const observer = vi.fn(() => { throw Error('optional observation failed'); });
  game.eventBus.observe('shopPurchased', observer);
  const fresh = find('[data-next-shop-checkout]');
  fresh.click(); fresh.click();
  expect(game.state.resources[Resource.Credit]).toBe(19);
  expect(observer).toHaveBeenCalledTimes(1);
  expect(workspace.session.lines()).toEqual([]);
  expect(workspace.feed.filter(row=>row.kind==='checkout')).toHaveLength(1);
  expect(root.querySelector('.next-shop-notice')?.textContent).toMatch(/实付 9.*获得 2.*规则结算 \+1.*交易已入账/);
  expect(game.getRecentCommerce()).toMatchObject([{display:{kind:'shop.checkout',ledger:[{
    charged:{units:'9000000'}, delivered:{units:'2000000'}, after:{units:'19000000'},
  }]}}]);
});

it('reports the actual missing balance without granting anything or dropping the cart', () => {
  const { ui, game, root, find } = mount();
  const workspace = add(ui, find);
  const checkout = find('[data-next-shop-checkout]');
  game.mutations.setResource(Resource.Credit, 3);
  checkout.click();
  expect(root.textContent).toMatch(/余额不足.*缺 2/);
  expect(game.state.resources[Resource.Credit]).toBe(3);
  expect(game.getRecentCommerce()).toHaveLength(0);
  expect(workspace.session.lines()).toEqual([{entryId:dynamic,quantity:1}]);
});

it('does not clear or notify a replacement shop opened during receipt delivery', () => {
  const { ui, game, root, find } = mount();
  const old = add(ui, find);
  const replacement = { ...old, session:new ShopSession(), feed:[] };
  replacement.session.setQuantity(dynamic, 1);
  const replace = vi.fn(() => {
    // Deterministic insertion of a new presentation owner after the actual business commit.
    // No second modal/theme command is allowed to re-enter the ongoing business notification.
    ui.panelState.workspace = replacement;
  });
  game.eventBus.observe('shopPurchased', replace);
  find('[data-next-shop-checkout]').click();
  expect(replace).toHaveBeenCalledTimes(1);
  expect(ui.panelState.workspace === replacement).toBe(true);
  expect(replacement.session.lines()).toEqual([{ entryId:dynamic, quantity:1 }]);
  expect(replacement.feed).toHaveLength(0);
  expect(root.querySelector('.next-shop-notice')).toBeNull();
  expect(game.state.resources[Resource.Credit]).toBe(23);
  expect(game.getRecentCommerce()).toHaveLength(1);
});

it('reports only two completed pulls and their real spend when the third draw faults', () => {
  const { ui, game, find } = mount((_seed, cursor) => {
    if (cursor === 4) throw Error('controlled third pull rule fault');
    return 0;
  });
  const pool = defaultDatapack.gachaPools![0];
  game.mutations.setResource(pool.currency, pool.costPerPull * 20);
  const before = game.state.globalResources?.[pool.currency] ?? game.state.resources[pool.currency];
  ui.openNextGacha();
  find(`[data-next-gacha-pool="${pool.id}"]`).click();
  const ten = find('[data-next-gacha-pull="10"]');
  ten.click(); ten.click();
  expect(game.gachaService.countersOf(pool.id).pulls).toBe(2);
  const after = game.state.globalResources?.[pool.currency] ?? game.state.resources[pool.currency];
  expect(after).toBe(before - 2 * pool.costPerPull);
  expect(game.getRecentCommerce()).toMatchObject([{display:{
    kind:'gacha.pull', requested:10, pulls:[expect.objectContaining({cursorAfter:2}), expect.objectContaining({cursorAfter:4})],
  }}]);
  expect(document.body.textContent).toContain('已确认 2/10 抽');
  expect(document.body.textContent).toContain('第 3 抽停止');
  expect(document.body.textContent).toContain('实付 ' + 2 * pool.costPerPull);
});

it('uses exactly the star quote displayed by the same mounted button when fragments or the next tier update', () => {
  const { ui, game, root, find } = mount();
  const variant = defaultDatapack.characterVariants!.find(row=>row.curve)!;
  const [first,second] = defaultDatapack.cultivateCurves!.find(row=>row.id===variant.curve)!.starCost!;
  expect(first).toBeGreaterThan(0);
  expect(second).toBeGreaterThan(0);
  game.mutations.acquireCharacter(variant.id,'event');
  ui.openCharacterWorkspace(variant.id);
  ui.render();
  ui.bindEvents();
  const button = find('[data-breakthrough]');
  const shown = () => root.querySelector('[data-cultivation-field="breakthrough"]')?.textContent;
  expect(button.disabled).toBe(true);
  expect(shown()).toContain('0 / ' + first);
  game.mutations.acquireCharacter(variant.id,'event',{shards:first+second});
  expect(find('[data-breakthrough]')).toBe(button);
  expect(button.disabled).toBe(false);
  expect(shown()).toContain((first+second) + ' / ' + first);
  const steps: number[] = [];
  game.eventBus.observe('characterProgressChanged',event=>{
    if (event.domain !== 'star' || event.variantId !== variant.id) return;
    steps.push(event.after!);
    button.click(); // an observer cannot submit the next offer while this click is settling
  });
  button.click();
  expect(game.state.roster?.[variant.id]?.stars).toBe(1);
  expect(shown()).toContain(second + ' / ' + second);
  expect(find('[data-breakthrough]')).toBe(button);
  expect(button.disabled).toBe(false);
  button.click();
  expect(game.state.roster?.[variant.id]?.stars).toBe(2);
  expect(game.state.fragments?.[variant.id] ?? 0).toBe(0);
  expect(button.disabled).toBe(true);
  button.click();
  expect(steps).toEqual([1,2]);
  expect(game.getRecentCommerce()).toMatchObject([{display:{kind:'character.breakthrough',starsBefore:1,starsAfter:2,spentFragments:second}}]);
});

it('refuses a changed star price that the mounted inspector has not shown', () => {
  const { ui, game, find } = mount();
  const variant = defaultDatapack.characterVariants!.find(row=>row.curve)!;
  const curve = game.registry.cultivateCurves.get(variant.curve!)!;
  const [first,...rest] = curve.starCost!;
  const balance = first + 20;
  game.mutations.acquireCharacter(variant.id,'event');
  game.mutations.acquireCharacter(variant.id,'event',{shards:balance});
  ui.openCharacterWorkspace(variant.id);
  ui.render();
  const oldButton = find('[data-breakthrough]');
  const rules = new Map(game.registry.cultivateCurves);
  rules.set(curve.id,{...curve, starCost:[first+1,...rest]});
  vi.spyOn(game.registry,'cultivateCurves','get').mockReturnValue(rules);
  oldButton.click();
  expect(game.state.roster?.[variant.id]?.stars).toBe(0);
  expect(game.state.fragments?.[variant.id]).toBe(balance);
  expect(document.body.textContent).toContain('报价已变化');
  expect(game.getRecentCommerce()).toHaveLength(0);
  find('[data-breakthrough]').click();
  expect(game.state.roster?.[variant.id]?.stars).toBe(1);
  expect(game.state.fragments?.[variant.id]).toBe(balance-first-1);
});
