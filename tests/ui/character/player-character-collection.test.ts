// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';

const A = 'base:init:schale_office';
const B = 'base:init:abydos';
const first = 'Hoshino';
const second = 'HoshinoSwimsuit';
const secret = 'undisclosed-collection-canary';

function setup(enterWorld = true) {
  const pack = structuredClone(defaultDatapack);
  const variant = structuredClone(pack.characterVariants!.find(row=>row.id===second)!);
  pack.characterVariants!.push({...variant,id:secret,displayName:secret,avatar:undefined});
  const alternate = pack.characterVariants!.find(value => value.id === second)!;
  alternate.presentation = { default:{name:'已收录形态',description:''}, additions:[
    {id:'public-alias',label:'玩家别名',override:{name:'临时可见称呼'}},
    {id:'private-alias',label:secret,override:{name:secret},
      availableWhen:{ target:'alwaysTrue',key:'',comparator:'==',value:0 }},
  ] };
  pack.characterPersistConfig = { roster:'init',gacha:'global',equips:'global',chatRead:'init' };
  const game = new GameInstance();
  game.init([pack],{enterDefaultInit:false});
  const commands = createGameCommands(game);
  if (enterWorld) expect(commands.startNewGame(A)).toBe(true);
  const views: UIController[] = [];
  return {
    game, commands,
    mount() {
      const root = document.body.appendChild(document.createElement('main'));
      const ui = new UIController(game,root);
      views.push(ui);
      ui.mount();
      ui.render();
      return ui;
    },
    dispose() { views.forEach(ui=>{ ui.destroy(); ui.root.remove(); }); game.dispose(); },
  };
}

function click(scope: ParentNode, selector: string) {
  const button = scope.querySelector<HTMLButtonElement>(selector);
  expect(button,selector).not.toBeNull();
  button!.click();
}

it('shows current and lifetime values separately via the topbar Collection and remembers the tracker when returning', async () => {
  const fixture = setup();
  const {game,commands} = fixture;
  try {
    game.mutations.acquireCharacter(first,'story');
    game.mutations.acquireCharacter(second,'story');
    commands.addExp(first,110);
    const ui = fixture.mount();
    ui.navigateToService('records');
    ui.render();
    click(ui.root,'#collection-modal');
    const dialog = document.querySelector<HTMLElement>('.app-modal.is-open')!;
    click(dialog,'[data-collection-tab="characters"]');
    click(dialog,'[data-collection-character]');
    click(dialog,'[data-collection-variant="Hoshino"]');
    expect(dialog.querySelector('[data-character-current-level]')?.textContent).toBe('Lv.2');
    expect(dialog.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.2');
    click(dialog,'[data-collection-variant="HoshinoSwimsuit"]');
    expect(dialog.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.1');
    click(dialog,'[data-collection-back]');
    click(dialog,'[data-collection-character]');
    expect(dialog.querySelector('[aria-pressed="true"][data-collection-variant]')?.getAttribute('data-collection-variant')).toBe(second);
    expect(dialog.innerHTML).not.toContain(secret);
    expect(commands.setEntityPresentationSelection('variant:HoshinoSwimsuit','public-alias')).toBe(true);
    await Promise.resolve();
    expect(dialog.textContent).toContain('临时可见称呼');
    expect(commands.clearEntityPresentationSelection('variant:HoshinoSwimsuit')).toBe(true);
    await Promise.resolve();
    expect(dialog.textContent).not.toContain('临时可见称呼');
    expect(dialog.textContent).toContain('已收录形态');
    expect(dialog.innerHTML).not.toContain(secret);
    commands.unlockInit(B);
    expect(commands.parkInit()).toBe(true);
    expect(commands.enterInit(B)).toBe(true);
    await Promise.resolve();
    // Reopening is through the same actual topbar button after the world transition.
    if (!ui.modal.isOpen()) {
      ui.navigateToService('records');
      ui.render();
      click(ui.root,'#collection-modal');
      click(dialog,'[data-collection-tab="characters"]');
      click(dialog,'[data-collection-character]');
      click(dialog,'[data-collection-variant="HoshinoSwimsuit"]');
    }
    expect(dialog.querySelector('[data-character-current-level]')?.textContent).toBe('未持有');
    expect(dialog.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.1');
  } finally { fixture.dispose(); }
});

it('refreshes the surviving real detail host without rendering names of unearned definitions', async () => {
  const fixture = setup();
  const {game,commands} = fixture;
  try {
    game.mutations.acquireCharacter(first,'story');
    const one = fixture.mount();
    const two = fixture.mount();
    for(const ui of [one,two]) {
      ui.openCharacterWorkspace(first);
      ui.render();
      expect(ui.root.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.1');
      expect(ui.root.innerHTML).not.toContain(secret);
    }
    one.destroy();
    commands.addExp(first,110);
    await Promise.resolve();
    expect(two.root.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.2');
  } finally { fixture.dispose(); }
});

function collectionKey(dialog: HTMLElement, key: string, options?: KeyboardEventInit): boolean {
  const active = dialog.querySelector<HTMLButtonElement>('[data-collection-tab][aria-selected="true"]')!;
  active.focus();
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
  active.dispatchEvent(event);
  return event.defaultPrevented;
}

function expectCollectionTab(dialog: HTMLElement, id: string): void {
  const active = dialog.querySelector<HTMLButtonElement>('[data-collection-tab][aria-selected="true"]')!;
  expect(active.dataset.collectionTab).toBe(id);
  expect(dialog.ownerDocument.activeElement).toBe(active);
  expect([...dialog.querySelectorAll('[data-collection-tab][tabindex="0"]')]).toEqual([active]);
  expect(dialog.querySelector('[role="tabpanel"]')?.id).toBe(active.getAttribute('aria-controls'));
}

it('activates visible collection tabs and retains the selected character form', () => {
  const fixture = setup();
  try {
    fixture.game.mutations.acquireCharacter(first,'story');
    fixture.game.mutations.acquireCharacter(second,'story');
    const ui = fixture.mount();
    ui.navigateToService('records');
    ui.render();
    click(ui.root,'#collection-modal');
    const dialog = document.querySelector<HTMLElement>('.app-modal.is-open')!;
    expect(collectionKey(dialog, 'ArrowRight', { ctrlKey: true })).toBe(false);
    expectCollectionTab(dialog, 'stories');
    expect(collectionKey(dialog, 'ArrowRight')).toBe(true);
    expectCollectionTab(dialog, 'groups');
    expect(collectionKey(dialog, 'End')).toBe(true);
    expectCollectionTab(dialog, 'characters');
    click(dialog,'[data-collection-character]');
    click(dialog,`[data-collection-variant="${second}"]`);
    expect(collectionKey(dialog, 'ArrowRight')).toBe(true);
    expectCollectionTab(dialog, 'stories');
    expect(collectionKey(dialog, 'ArrowLeft')).toBe(true);
    expectCollectionTab(dialog, 'characters');
    expect(dialog.querySelector('[data-collection-variant][aria-pressed="true"]')?.getAttribute('data-collection-variant')).toBe(second);
  } finally { fixture.dispose(); }
});

it('keeps the shared collection available but exposes no student category in a character-free game', () => {
  const game = new GameInstance();
  const initId = 'quiet:init:world', areaId = 'quiet:area:room';
  game.init([{
    modName:'quiet',version:'1',name:'Quiet',
    inits:[{id:initId,name:'Quiet',description:'',defaultAreas:[areaId]}],
    areas:[{id:areaId,initId,name:'Room',description:'',defaultSpots:[]}],
    spots:[],enhancements:[],items:[],funcletDefs:[],characters:[],activeStories:[],passiveStories:[],stories:[],
  }],{enterDefaultInit:false});
  const root = document.body.appendChild(document.createElement('main'));
  const ui = new UIController(game,root);
  try {
    expect(createGameCommands(game).startNewGame(initId)).toBe(true);
    ui.mount();
    ui.navigateToService('records');
    ui.render();
    click(ui.root,'#collection-modal');
    const dialog = document.querySelector<HTMLElement>('.app-modal.is-open')!;
    expect(dialog.querySelector('[data-collection-tab="characters"]')).toBeNull();
    expect(dialog.querySelector('[data-collection-tab="stories"]')).not.toBeNull();
    expect(collectionKey(dialog, 'ArrowLeft')).toBe(true);
    expectCollectionTab(dialog, 'equipments');
    expect(collectionKey(dialog, 'ArrowRight')).toBe(true);
    expectCollectionTab(dialog, 'stories');
    expect(collectionKey(dialog, 'End')).toBe(true);
    expectCollectionTab(dialog, 'equipments');
  } finally { ui.destroy(); root.remove(); game.dispose(); }
});

it('opens the same earned role and forms after cold installation of a formal checkpoint', () => {
  const running = setup();
  const cold = setup(false);
  const basis = {ruleVersion:'ui-proof',effectiveDigest:'ui-proof',assetDigest:'ui-proof',materialDigest:'ui-proof'};
  const binding = () => null;
  try {
    running.game.mutations.acquireCharacter(first,'story');
    running.game.mutations.acquireCharacter(second,'story');
    running.commands.addExp(first,110);
    const saved = running.game.captureCurrentCheckpoint(basis,{mode:'paused',savedAt:1,offlineEligible:false},binding);
    if (saved.status !== 'captured') throw Error(JSON.stringify(saved));
    const restore = cold.game.prepareCurrentRestore(JSON.stringify(saved.checkpoint),basis,{kind:'startup',sampledNow:1},binding);
    if (restore.status !== 'ready') throw Error(JSON.stringify(restore));
    cold.game.installCurrentRestore(restore.plan);
    const ui = cold.mount();
    ui.navigateToService('records');
    ui.render();
    click(ui.root,'#collection-modal');
    const dialog = document.querySelector<HTMLElement>('.app-modal.is-open')!;
    click(dialog,'[data-collection-tab="characters"]');
    click(dialog,'[data-collection-character]');
    expect([...dialog.querySelectorAll<HTMLButtonElement>('[data-collection-variant]')].map(button=>button.dataset.collectionVariant))
      .toEqual([first,second]);
    click(dialog,'[data-collection-variant="Hoshino"]');
    expect(dialog.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.2');
    expect(dialog.querySelector('[data-character-current-level]')?.textContent).toBe('Lv.2');
  } finally { cold.dispose(); running.dispose(); }
});
