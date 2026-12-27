// @vitest-environment happy-dom
import {tripCardRank,tripRankedActions} from '../../../src/arona-clicker/contracts/map/field-trip-rank';
import {fieldTripEffectText} from '../../../src/arona-clicker/contracts/map/field-trip';
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {createGameCommands} from '../../../src/arona-clicker/runtime/runtime-commands';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack,GAMEPLAY_B_MAP_SPOT_ID} from '../../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import {RUINS_TRIP_ID,ruinsFieldTrip} from '../../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import {UIController} from '../../../src/ui/controller/controller';
import {resolveAppRoute} from '../../../src/ui/workspace/app-route';
import type {SurfaceStyleLoader} from '../../../src/ui/utilities/surface-styles';
import {RUINS_TRIP_ENTRY} from '../../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import '../../../src/ui/runtime/service-definitions';

function setup(short=false,loader?:SurfaceStyleLoader){
  const game=new GameInstance();
  const pack=structuredClone(gameplayBMapDatapack);
  // Keep a real first scene alive for at least three rounds; no UI fixture or fake command service.
  const map=pack.maps!.find(m=>m.id===RUINS_TRIP_ID)!;
  const gate=map.fieldTrip!.locations[0].scenes[0].units[0].unit!;
  (gate as {hp:number}).hp=1000;
  if(short){
    const scene=map.fieldTrip!.locations[0].scenes[0];
    (scene.goal as {limit:number}).limit=1;
  }
  game.init([structuredClone(defaultDatapack),pack],{enterDefaultInit:false});
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  game.storyService.resetPlayback();
  const commands=createGameCommands(game);
  commands.unlockSpot(GAMEPLAY_B_MAP_SPOT_ID);
  game.mutations.acquireCharacter("base:variant:shiroko",'event');
  game.mutations.acquireCharacter("base:variant:serika",'event');
  const root=document.body.appendChild(document.createElement('div'));
  const ui=new UIController(game,root,loader);
  ui.mount();ui.commands.stop();ui.render();
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=root.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const all=<T extends HTMLElement=HTMLElement>(selector:string)=>[...root.querySelectorAll<T>(selector)];
  const go=()=>{
    click('[data-next-spot-focus="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');
    click('[data-map-entry-open="'+RUINS_TRIP_ID+'"]');
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map-entry',mapId:RUINS_TRIP_ID});
    expect(game.mapRun.getFieldTrip()).toBeNull();
    click('[data-trip-start]');
    const run=game.mapRun.getFieldTrip()!;
    expect(run).toBeTruthy();expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:run.runId});
    expect(q('[data-field-trip-page]').querySelectorAll('.trip-layout > .next-area-column')).toHaveLength(3);
    return run;
  };
  return {game,root,ui,q,all,click,go,clean:()=>{ui.destroy();game.dispose();root.remove();localStorage.clear();vi.restoreAllMocks();}};
}

it('real Spot departure, three rounds preserve the same flow root/first message, skip never issues another command, return retains current journey',()=>{
  const {game,ui,q,all,click,go,clean}=setup();
  try{
    const opened=go(),page=q('[data-field-trip-page]'),flow=q('[data-trip-flow]'),first=q('[data-flow-entry-key]');
    expect(all('[data-trip-click]')).toHaveLength(1);
    // Isolate UI playback from browser animation timers; rendering still uses real committed receipts.
    vi.spyOn(window,'matchMedia').mockReturnValue({matches:false} as MediaQueryList);
    // Happy DOM does not calculate layout; supply scroll geometry only, not game state.
    Object.defineProperty(flow,'clientHeight',{configurable:true,value:100});
    Object.defineProperty(flow,'scrollHeight',{configurable:true,get:()=>200+flow.querySelectorAll('[data-flow-entry-key]').length*60});
    vi.spyOn(flow,'getBoundingClientRect').mockReturnValue({top:0,bottom:100} as DOMRect);
    vi.spyOn(first,'getBoundingClientRect').mockImplementation(()=>({top:-flow.scrollTop,bottom:60-flow.scrollTop} as DOMRect));
    flow.scrollTop=42;
    for(let n=0;n<3;n++){
      const old=game.mapRun.getFieldTrip()!;
      click('[data-trip-click]');
      const settled=game.mapRun.getFieldTrip()!;
      expect(settled.revision).toBe(old.revision+1);
      // A second click while the first receipt is being performed skips display only.
      click('[data-trip-click]');
      expect(game.mapRun.getFieldTrip()).toEqual(settled);
      // A generic retained-page refresh may occur during normal ticks or formatting updates.
      ui.render();
      expect(q('[data-field-trip-page]')).toBe(page);
      expect(q('[data-trip-flow]')).toBe(flow);
      expect(q('[data-flow-entry-key]')).toBe(first);
      expect(flow.scrollTop).toBe(42);
      const keys=all('[data-flow-entry-key]').map(el=>el.dataset.flowEntryKey);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(game.mapRun.getFieldTrip()!.round).toBeGreaterThan(opened.round);
    const snapshot=game.mapRun.getFieldTrip()!;
    click('[data-trip-return]');
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map-entry',mapId:RUINS_TRIP_ID});
    expect(game.mapRun.getFieldTrip()).toEqual(snapshot);
    click('[data-trip-resume]');
    expect(game.mapRun.getFieldTrip()).toEqual(snapshot);
    click('[data-trip-return]');click('[data-map-entry-leave]');
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:'base:area:schale_main'});
  }finally{clean();}
});

it('large card keeps its slot, hover is read-only, legal drag and swap cancellation use only current-hand writes',()=>{
  const {game,root,ui,q,click,go,clean}=setup();
  try{
    const before=go();
    const card=before.hand.find(row=>row.replacements.length>0)!;
    expect(card).toBeTruthy();
    const findCard=()=>[...root.querySelectorAll<HTMLElement>('[data-trip-card]')].find(el=>el.dataset.tripCard===card.id)!;
    const button=findCard();const slot=button.parentElement!;
    button.click();
    expect(slot.dataset.expanded).toBe('true');expect(findCard()).toBe(button);
    button.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerId:1}));
    expect(game.mapRun.getFieldTrip()).toEqual(before);
    const dock=q('[data-trip-click]');
    const hit=vi.spyOn(document,'elementFromPoint').mockReturnValue(dock);
    button.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1,clientX:10,clientY:10}));
    button.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:30,clientY:30}));
    button.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,clientX:30,clientY:30}));
    expect(q('[data-trip-swap]').hidden).toBe(false);
    expect(game.mapRun.getFieldTrip()).toEqual(before);
    // Drag's synthetic click cannot be mistaken for the choose or advance command.
    vi.spyOn(performance,'now').mockReturnValue(1000000000);
    click('[data-trip-swap-cancel]');
    expect(q('[data-trip-swap]').hidden).toBe(true);
    expect(game.mapRun.getFieldTrip()).toEqual(before);
    // Drop again and select an actual alternative. No settlement, charge or random redraw occurs.
    hit.mockReturnValue(dock);
    button.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:3,clientX:10,clientY:10}));
    button.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:3,clientX:30,clientY:30}));
    button.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:3,clientX:30,clientY:30}));
    vi.spyOn(performance,'now').mockReturnValue(1000001000);
    const option=q<HTMLButtonElement>('[data-trip-swap-choice]');
    const actionId=option.dataset.tripSwapChoice;option.click();
    const current=game.mapRun.getFieldTrip()!;
    expect(current.hand.find(row=>row.id===card.id)?.actionId).toBe(actionId);
    expect(current.round).toBe(before.round);expect(current.actors).toEqual(before.actors);
    expect(current.rngCursor).toBe(before.rngCursor);
    const other=current.hand.find(row=>row.retarget&&row.targets.length>1);
    expect(other).toBeTruthy();
    if(other){
      const cardNode=[...root.querySelectorAll<HTMLElement>('[data-trip-card]')].find(el=>el.dataset.tripCard===other.id)!;
      const targetId=other.targets.find(id=>id!==other.targetId)!;
      const targetNode=[...root.querySelectorAll<HTMLElement>('[data-trip-actor],[data-trip-card]')].find(el=>(el.dataset.tripActor??el.dataset.tripCard)===targetId)!;
      hit.mockReturnValue(targetNode);
      cardNode.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:2,clientX:12,clientY:12}));
      cardNode.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:2,clientX:48,clientY:48}));
      const ghost=document.querySelector('.trip-ghost');
      expect(ghost).not.toBeNull();
      game.tick();ui.render();
      expect(document.querySelector('.trip-ghost')).toBe(ghost);
      expect(game.mapRun.getFieldTrip()?.revision).toBe(current.revision);
      cardNode.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:2,clientX:48,clientY:48}));
      const aimed=game.mapRun.getFieldTrip()!;
      expect(aimed.hand.find(row=>row.id===other.id)?.targetId).toBe(targetId);
      expect(aimed.round).toBe(current.round);
      expect(aimed.actors).toEqual(current.actors);
      expect(aimed.rngCursor).toBe(current.rngCursor);
      expect(document.querySelector('.trip-ghost,.trip-guide')).toBeNull();
    }
  }finally{clean();}
});

it('the existing character details can enter shared cultivation, show actual source cards, and return to story',async()=>{
  const {game,ui,q,click,clean}=setup();
  try{
    expect(ui.openCharacterWorkspace("base:variant:shiroko")).toBe(true);ui.render();
    const seat=game.mapRun.getFieldTripParty(RUINS_TRIP_ID).find(row=>row.variantId==="base:variant:shiroko")!;
    const cardMarkup=q('.trip-browse');
    const training=q('[data-next-training-page]');
    expect(ui.gamePageRenderer).toBe('next');
    expect(training.querySelectorAll('.training-layout>.next-area-column')).toHaveLength(3);
    expect(training.querySelectorAll('.training-attribute-list [data-stat]')).toHaveLength(6);
    expect(training.textContent).toContain('本次路线的基础模板');
    const filter=q<HTMLSelectElement>('[data-training-kind-filter]');
    const rankFilter=q<HTMLSelectElement>('[data-training-row-filter]');
    expect(cardMarkup.querySelector('[data-training-card-row="front"]')).toBeTruthy();
    expect(cardMarkup.querySelector('[data-training-card-row="back"]')).toBeTruthy();
    expect(cardMarkup.querySelector('[data-training-card-row="any"]')).toBeTruthy();
    const theme=q<HTMLSelectElement>('[data-training-theme]');
    expect([...theme.options].map(option=>option.value)).toEqual(['','探索','战斗','交流','支援','休息']);
    expect(theme.textContent).toContain('校园辩论');
    const choose=(id:string)=>{theme.value=id;theme.dispatchEvent(new Event('change',{bubbles:true}));};
    const savedRoster=JSON.stringify(game.state.roster);
    choose('交流');
    expect(q('[data-ui-key="observe"] .trip-card-name').textContent).toBe('观察反应');
    expect(q('[data-ui-key="aim-shot"]').hidden).toBe(true);
    choose('战斗');
    expect(q('[data-ui-key="observe"] .trip-card-name').textContent).toBe('观察敌情');
    expect(q('[data-ui-key="observe"] > .training-card-memo .training-card-themes').textContent).toBe('作战');
    expect(q('[data-ui-key="observe"] .trip-card-info').textContent).toBe('对方单体');
    expect(q('[data-ui-key="observe"] .trip-card-heading .training-affinity').textContent).toContain('感知');
    q('[data-ui-key="observe"]').click();
    const zoom=q('.training-zoom'),preview=q('[data-preview-level]');
    expect(zoom.hidden).toBe(false);
    expect(zoom.querySelector('.trip-card-band b')?.textContent).toBe('B');
    expect(zoom.querySelector('.trip-card-heading .training-affinity')?.textContent).toContain('感知');
    expect(zoom.style.getPropertyValue('--tilt')).toMatch(/deg$/);
    expect(zoom.querySelectorAll('button[data-turn] svg,button[data-close-preview] svg')).toHaveLength(3);
    expect(zoom.querySelector('.training-fusion [data-stat="3"][data-weight="100"]')).toBeTruthy();
    expect(zoom.querySelector('[data-training-affinity-total]')?.textContent).toBe('400');
    for(const grade of ['A','S','SS','SSS']){
      preview.click();
      expect(preview.dataset.grade).toBe(grade);
      expect(zoom.querySelector('.trip-card-band b')?.textContent).toBe(grade);
      if(grade==='A'){
        game.tick();ui.render();
        expect(q('.training-zoom')).toBe(zoom);
        expect(zoom.hidden).toBe(false);
        expect(preview.dataset.grade).toBe('A');
        expect(q('[data-ui-key="observe"]').getAttribute('aria-expanded')).toBe('true');
      }
    }
    const observe=ruinsFieldTrip.cards.find(c=>c.id==='observe')!;
    expect(zoom.querySelector('.trip-card-effect')?.textContent).toBe(fieldTripEffectText(tripRankedActions(observe,8)));
    q('[data-turn="1"] svg path').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    expect(zoom.querySelector('.trip-card-band b')?.textContent).toBe('SSS');
    expect(zoom.textContent).toContain('观察反应');
    for(const grade of ['F','E','D','C','B']){
      preview.click();
      expect(zoom.querySelector('.trip-card-band b')?.textContent).toBe(grade);
    }
    q('[data-close-preview] svg path').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    expect(zoom.hidden).toBe(true);
    expect(theme.value).toBe('战斗');
    q('[data-ui-key="aim-shot"]').click();
    expect(preview.getAttribute('aria-disabled')).toBe('false');
    expect([...zoom.querySelectorAll<HTMLElement>('.training-fusion [data-weight]')].map(el=>[el.dataset.stat,el.dataset.weight])).toEqual([['3','75'],['2','25']]);
    for(const grade of ['F','E','D','C','B']){
      preview.click();
      expect(zoom.querySelector('.trip-card-band b')?.textContent).toBe(grade);
    }
    q('[data-close-preview]').click();
    choose('休息');
    q('[data-ui-key="rest"]').click();
    expect(preview.getAttribute('aria-disabled')).toBe('true');
    const fixed=zoom.querySelector('.trip-card-effect')?.textContent;
    preview.click();
    expect(zoom.querySelector('.trip-card-effect')?.textContent).toBe(fixed);
    expect(zoom.querySelector('.trip-card-band b')?.textContent).toBe('B');
    q('[data-close-preview]').click();
    expect(JSON.stringify(game.state.roster)).toBe(savedRoster);
    choose('');
    rankFilter.value='front';
    const size=q<HTMLInputElement>('input[name="training-card-size"][value="large"]');
    filter.value='skill';size.checked=true;
    ui.render();
    expect(q('[data-next-training-page]')).toBe(training);
    expect(q('[data-training-kind-filter]')).toBe(filter);
    expect(filter.value).toBe('skill');expect(q('[data-training-row-filter]')).toBe(rankFilter);expect(rankFilter.value).toBe('front');
    expect(size.checked).toBe(true);
    expect(cardMarkup.querySelectorAll('.trip-browse-tile').length).toBe(seat.cards!.length);
    expect(cardMarkup.textContent).toContain('普通行动');
    expect(cardMarkup.querySelectorAll('.trip-card-face .trip-card-effect').length).toBeGreaterThan(0);
    expect(q("[data-character-owner=\"base:variant:shiroko\"] .gear-slots")).toBeTruthy();
    expect(q("[data-character-cultivation=\"base:variant:shiroko\"]")).toBeTruthy();
    // A real mounted cultivation page, only used for an optional static evidence gallery.
    if(process.env.AC_TRIP_SNAPSHOTS){
      filter.value='';size.checked=false;
      const small=q<HTMLInputElement>('input[name="training-card-size"][value="small"]');small.checked=true;
      rankFilter.value='';rankFilter.dispatchEvent(new Event('change',{bubbles:true}));q('[data-training-card-row="front"]').click();
      const {mkdir,writeFile}=await import('node:fs/promises'),{join}=await import('node:path');
      const dir=process.env.AC_TRIP_SNAPSHOTS;await mkdir(dir,{recursive:true});
      await writeFile(join(dir,'08-cultivation.html'),training.outerHTML);
    }
    click('[data-character-story]');
    expect(ui.panelState.workspace).toMatchObject({type:'contacts',conversationVariantId:"base:variant:shiroko"});
    expect(ui.gamePageRenderer).toBe('next');
    expect(cardMarkup.isConnected).toBe(false);
  }finally{clean();}
});

it('terminal return first obtains navigation permission, clears only this journey, and permits a new departure',()=>{
  const {game,ui,click,go,clean}=setup(true);
  try{
    const opened=go();vi.spyOn(window,'matchMedia').mockReturnValue({matches:true} as MediaQueryList);
    click('[data-trip-click]');
    const terminal=game.mapRun.getFieldTrip()!;
    expect(terminal.phase).toBe('lost');
    const reject=vi.spyOn(ui.editor.workbench,'leaveForNavigation').mockReturnValue(false);
    click('[data-trip-click]');
    expect(game.mapRun.getFieldTrip()).toEqual(terminal);
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:opened.runId});
    reject.mockRestore();
    click('[data-trip-click]');
    expect(game.mapRun.getFieldTrip()).toBeNull();
    expect(game.save().mapRun).toBeUndefined();
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:'base:area:schale_main'});
    click(`[data-map-entry-open="${RUINS_TRIP_ID}"]`);
    click('[data-trip-start]');
    const second=game.mapRun.getFieldTrip()!;
    expect(second.runId).not.toBe(opened.runId);
    expect(second.items).toEqual([]);expect(second.round).toBe(1);
    expect(second.hand.every(card=>!terminal.hand.some(old=>old.id===card.id))).toBe(true);
  }finally{clean();}
});

it('loads one lazy encounter surface before the Spot route, and a programmatic cold mount retains its root while loading',async()=>{
  let ready=false,finish!:()=>void;
  const pending=new Promise<void>(resolve=>{finish=()=>{ready=true;resolve();};});
  const loader:SurfaceStyleLoader=vi.fn(surface=>surface==='field-trip'&&!ready?pending:undefined);
  const h=setup(false,loader);
  try{
    h.click('[data-next-spot-focus="'+GAMEPLAY_B_MAP_SPOT_ID+'"]');
    h.click(`[data-map-entry-open="${RUINS_TRIP_ID}"]`);
    expect(resolveAppRoute(h.ui.panelState).kind).toBe('area');
    expect(h.root.querySelector('[data-field-trip-entry]')).toBeNull();
    finish();await pending;await Promise.resolve();
    expect(resolveAppRoute(h.ui.panelState).kind).toBe('map-entry');
    expect(h.q('[data-field-trip-entry]').hasAttribute('data-trip-style-loading')).toBe(false);
    expect(loader).toHaveBeenCalledWith('field-trip');
  }finally{h.clean();}
  let resolveCold!:()=>void;
  const cold=new Promise<void>(resolve=>{resolveCold=resolve;});
  const c=setup(false,surface=>surface==='field-trip'?cold:undefined);
  try{
    expect(c.ui.gameplayPage.enterMapEntry({mapId:RUINS_TRIP_ID,spotId:GAMEPLAY_B_MAP_SPOT_ID,functionalityId:RUINS_TRIP_ENTRY})).toBe(true);
    c.ui.render();
    const root=c.q('[data-field-trip-entry]');
    expect(root.hasAttribute('data-trip-style-loading')).toBe(true);
    c.click('[data-trip-start]');
    expect(c.game.mapRun.getFieldTrip()).toBeNull();
    resolveCold();await cold;await Promise.resolve();
    expect(c.q('[data-field-trip-entry]')).toBe(root);
    expect(root.hasAttribute('data-trip-style-loading')).toBe(false);
    expect(c.root.querySelector('[data-trip-style-status]')).toBeNull();
    c.click('[data-trip-start]');
    expect(c.game.mapRun.getFieldTrip()).not.toBeNull();
  }finally{c.clean();}
});

it('Next training uses actual gear slots, charges real materials and the departure reads the equipped card source',()=>{
  const {game,ui,q,click,clean}=setup();
  try{
    const variantId="base:variant:shiroko",slot=game.gearSystem.viewOf(game.state,variantId).find(row=>row.gearId==='base:gear:attack-hat')!;
    expect(slot).toBeTruthy();expect(slot.equipped).toBe(false);
    const seat=()=>game.mapRun.getFieldTripParty(RUINS_TRIP_ID,variantId).find(row=>row.variantId===variantId)!;
    expect(seat().cards).not.toContain('quick-shot');
    for(const line of slot.equipCost)game.mutations.addItem(line.itemId,line.amount);
    expect(ui.openCharacterWorkspace(variantId)).toBe(true);ui.render();
    const gear=()=>q('.trip-gear-console');
    expect(gear().querySelectorAll('.trip-gear-choice')).toHaveLength(game.gearSystem.slotsOf(variantId).length);
    expect(gear().textContent).toContain('装配后提供行动来源');
    const detail=gear().querySelector<HTMLDetailsElement>('[data-ui-key="gear:'+slot.slotIndex+'"]')!;
    detail.open=true;
    const equip=gear().querySelector<HTMLButtonElement>('[data-gear-equip="'+slot.slotIndex+'"]')!;
    expect(equip.disabled).toBe(false);
    const costs=slot.equipCost.map(line=>[line.itemId,game.state.inventory[line.itemId]??0,line.amount] as const);
    equip.click();
    expect(game.gearSystem.viewOf(game.state,variantId).find(row=>row.slotIndex===slot.slotIndex)?.equipped).toBe(true);
    for(const [id,owned,amount] of costs)expect(game.state.inventory[id]??0).toBe(owned-amount);
    expect(gear().querySelector('.trip-gear-owned')?.textContent).toContain(slot.gearName);
    expect(gear().querySelector<HTMLDetailsElement>('[data-ui-key="gear:'+slot.slotIndex+'"]')?.open).toBe(true);
    expect(seat().cards).toContain('quick-shot');
    expect(seat().sources?.['quick-shot']).toContain(slot.gearName);
    expect(q('.trip-browse').textContent).toContain('快速射击');
  }finally{clean();}
});

it('weights the card attributes before determining its preview grade',()=>{
  const card=(id:string)=>ruinsFieldTrip.cards.find(c=>c.id===id)!;
  expect(tripCardRank(card('quick-shot'),[0,0,600,300,0,0])).toMatchObject({value:510,grade:'A'});
  expect(tripCardRank(card('quick-shot'),[0,0,300,600,0,0])).toMatchObject({value:390,grade:'C'});
  expect(tripCardRank(card('aim-shot'),[0,0,499,500,0,0])).toMatchObject({value:499,grade:'B'});
  expect(tripCardRank(card('aim-shot'),[0,0,500,500,0,0])).toMatchObject({value:500,grade:'B',maxIndex:4});
  expect(tripCardRank(card('observe'),[0,0,0,1200,0,0]).grade).toBe('SSS');
  expect(tripCardRank(card('drone-shot'),[400,400,400,400,400,400]).grade).toBe('');
});
