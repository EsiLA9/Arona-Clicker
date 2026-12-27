// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';

const A = 'base:init:schale_office';
const B = 'base:init:abydos';
const first = "base:variant:hoshino";
const second = "base:variant:hoshino_swimsuit";
const secret = 'base:variant:undisclosed_collection_canary';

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

function openCollection(ui:UIController):HTMLElement {
  ui.navigateToService('records');
  ui.render();
  const page=ui.root.querySelector<HTMLElement>('[data-game-page="records"]')!;
  expect(page).toBeTruthy();
  click(page,'[data-next-records-part="left"] [data-next-records-category="characters"]');
  return page;
}
function selectRole(page:HTMLElement,game:GameInstance) {
  const id=game.registry.characterVariants.get(first)!.proto;
  click(page,`[data-next-records-select="${id}"]`);
}
const selectVariant=(page:HTMLElement,id:string)=>click(page,`[data-next-records-variant="${id}"]`);
const right=(page:HTMLElement)=>page.querySelector<HTMLElement>('[data-next-records-part="right"]')!;

it('shows current and lifetime values separately in Next Records and remembers the selected form', async () => {
  const fixture=setup();
  const {game,commands}=fixture;
  try {
    game.mutations.acquireCharacter(first,'story');
    game.mutations.acquireCharacter(second,'story');
    commands.addExp(first,110);
    const ui=fixture.mount();
    let page=openCollection(ui);
    selectRole(page,game);
    selectVariant(page,first);
    expect(right(page).querySelector('[data-character-current-level]')?.textContent).toBe('Lv.2');
    expect(right(page).querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.2');
    selectVariant(page,second);
    expect(right(page).querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.1');
    click(page,'[data-next-records-category="stories"]');
    click(page,'[data-next-records-category="characters"]');
    expect(right(page).querySelector('[aria-pressed="true"][data-next-records-variant]')?.getAttribute('data-next-records-variant')).toBe(second);
    expect(page.innerHTML).not.toContain(secret);
    expect(commands.setEntityPresentationSelection('variant:base:variant:hoshino_swimsuit','public-alias')).toBe(true);
    await Promise.resolve();ui.flushUIUpdates();
    expect(right(page).textContent).toContain('临时可见称呼');
    expect(commands.clearEntityPresentationSelection('variant:base:variant:hoshino_swimsuit')).toBe(true);
    await Promise.resolve();ui.flushUIUpdates();
    expect(right(page).textContent).not.toContain('临时可见称呼');
    expect(right(page).textContent).toContain('已收录形态');
    expect(page.innerHTML).not.toContain(secret);
    commands.unlockInit(B);
    expect(commands.parkInit()).toBe(true);
    expect(commands.enterInit(B)).toBe(true);
    await Promise.resolve();ui.flushUIUpdates();
    page=openCollection(ui);
    selectRole(page,game);
    selectVariant(page,second);
    expect(right(page).querySelector('[data-character-current-level]')?.textContent).toBe('未持有');
    expect(right(page).querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.1');
    expect(page.innerHTML).not.toContain(secret);
  } finally { fixture.dispose(); }
});

it('refreshes a surviving actual Next Records host without rendering names of unearned definitions', async () => {
  const fixture=setup();
  const {game,commands}=fixture;
  try {
    game.mutations.acquireCharacter(first,'story');
    const one=fixture.mount();
    const two=fixture.mount();
    for(const ui of [one,two]) {
      const page=openCollection(ui);
      selectRole(page,game);
      expect(right(page).querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.1');
      expect(page.innerHTML).not.toContain(secret);
    }
    one.destroy();
    commands.addExp(first,110);
    await Promise.resolve();two.flushUIUpdates();
    expect(two.root.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.2');
    expect(two.root.innerHTML).not.toContain(secret);
  } finally { fixture.dispose(); }
});

it('keeps Next Records available but exposes no student category in a character-free game', () => {
  const game=new GameInstance();
  const initId='quiet:init:world',areaId='quiet:area:room';
  game.init([{
    modName:'quiet',version:'1',name:'Quiet',
    inits:[{id:initId,name:'Quiet',description:'',defaultAreas:[areaId]}],
    areas:[{id:areaId,initId,name:'Room',description:'',defaultSpots:[]}],
    spots:[],enhancements:[],items:[],funcletDefs:[],characters:[],activeStories:[],passiveStories:[],stories:[],
  }],{enterDefaultInit:false});
  const root=document.body.appendChild(document.createElement('main'));
  const ui=new UIController(game,root);
  try {
    expect(createGameCommands(game).startNewGame(initId)).toBe(true);
    ui.mount();
    ui.navigateToService('records');ui.render();
    const page=root.querySelector<HTMLElement>('[data-game-page="records"]')!;
    expect(page).toBeTruthy();
    expect(page.querySelector('[data-next-records-category="characters"]')).toBeNull();
    click(page,'[data-next-records-category="stories"]');
    expect(page.querySelector('[data-next-records-category="stories"][aria-pressed="true"]')).toBeTruthy();
    click(page,'[data-next-records-category="equipments"]');
    expect(page.querySelector('[data-next-records-category="equipments"][aria-pressed="true"]')).toBeTruthy();
    expect(page.querySelector('[data-next-records-category="characters"]')).toBeNull();
  } finally { ui.destroy();root.remove();game.dispose(); }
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
    const page = openCollection(ui);
    selectRole(page,cold.game);
    expect([...page.querySelectorAll<HTMLButtonElement>('[data-next-records-variant]')].map(button=>button.dataset.nextRecordsVariant))
      .toEqual([first,second]);
    click(page,"[data-next-records-variant=\"base:variant:hoshino\"]");
    expect(page.querySelector('[data-character-peak-level]')?.textContent).toBe('Lv.2');
    expect(page.querySelector('[data-character-current-level]')?.textContent).toBe('Lv.2');
  } finally { cold.dispose(); running.dispose(); }
});
