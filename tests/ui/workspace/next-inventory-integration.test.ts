// @vitest-environment happy-dom
import {createNextScrollMemory,takeNextScrollTop,restoreNextScrollTop} from '../../../src/ui/workspace/next-scroll';
import { describe,expect,it,vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { and,cond } from '../../../src/engine/types';
import { UIController } from '../../../src/ui/controller/controller';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';
const main='base:area:schale_main',printer='base:spot:credit_printer',drink='base:item:energy_drink',note='base:item:field_note',blocked='base:item:premium_drink',credit='base:resource:credit';
function setup(){
  localStorage.clear();
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  pack.items.find(item=>item.id===blocked)!.useCondition=and(cond('resource',credit,'>=',1000000));
  pack.items.find(item=>item.id===note)!.icon='base:background(pic):hoshino';
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
  ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=host.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const open=()=>click('[data-next-game-hud] [data-service="inventory"]');
  const back=()=>click('[data-next-game-hud] [data-service="game"]');
  const use=(id:string)=>click('[data-inventory-use="'+id+'"]');
  const choose=(id:string)=>click('[data-inventory-select="'+id+'"]');
  const grant=(id:string,n=1)=>expect(game.items.giveItem(id,n)).toMatchObject({status:'committed'});
  const confirm=()=>{const button=document.querySelector<HTMLButtonElement>('[data-modal-action="confirm-inventory-use"]');expect(button).not.toBeNull();button!.click();};
  const clean=()=>{ui.destroy();game.dispose();host.remove();localStorage.clear();};
  return {game,host,ui,q,click,open,back,use,choose,grant,confirm,clean};
}
describe('Next inventory formal integration',()=>{
  it('commits the independent Next screen only inside one native update boundary',()=>{
    const {host,ui,q,open,clean}=setup();
    const internals=(ui as unknown as {screenTransition:{screenMotion?:{pending:boolean;updating:boolean;runWave:(origin:unknown,project:()=>void)=>boolean;dispose:()=>void;cancel:()=>void};nextScreenOrigin?:{x:number;y:number;source:HTMLElement}}}).screenTransition;
    try{
      const source=q('[data-next-area-page]');
      let commit:(()=>void)|undefined;
      const motion={pending:false,updating:false,runWave:vi.fn((_origin:unknown,project:()=>void)=>{motion.pending=true;commit=project;return true;}),dispose:()=>{},cancel:()=>{}};
      internals.screenMotion=motion;internals.nextScreenOrigin={x:100,y:80,source};
      open();
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'service',page:'inventory'});
      expect(motion.runWave).toHaveBeenCalledTimes(1);
      expect(host.querySelector('[data-next-area-page]')).toBe(source);
      expect(host.querySelector('[data-next-inventory-page]')).toBeNull();
      ui.render();
      expect(host.querySelector('[data-next-area-page]')).toBe(source);
      motion.pending=false;motion.updating=true;commit!();motion.updating=false;
      expect(source.isConnected).toBe(false);
      expect(q('[data-next-inventory-page]')).toBeTruthy();
      expect(motion.runWave).toHaveBeenCalledTimes(1);
    }finally{clean();}
  });
  it('keeps a focused Area source and an independent records origin, with one HUD and retained inventory scroll/select',()=>{
    const {game,host,ui,q,click,open,back,grant,choose,clean}=setup();
    try{
      grant(drink);grant(note);
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      click('[data-next-area-right-tab="enh"]');
      q('[data-next-area-right-scroll]').scrollTop=87;
      open();expect(resolveAppRoute(ui.panelState)).toEqual({kind:'service',page:'inventory'});
      expect(q('[data-next-inventory-page]')).toBeTruthy();
      expect(host.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
      choose(note);q('[data-next-inventory-scroll]').scrollTop=211;
      q('[data-next-inventory-detail]').scrollTop=45;
      choose(drink);expect(q('[data-next-inventory-detail]').scrollTop).toBe(0);
      q('[data-next-inventory-detail]').scrollTop=23;choose(note);expect(q('[data-next-inventory-detail]').scrollTop).toBe(45);
      q<HTMLDetailsElement>('[data-next-inventory-secondary]').open=true;
      back();
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:main});expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(ui.panelState.rightTab).toBe('enh');expect(q('[data-next-area-right-scroll]').scrollTop).toBe(87);
      open();expect(ui.panelState.inventoryWorkspace?.selectedItemId).toBe(note);
      expect(q('[data-next-inventory-scroll]').scrollTop).toBe(211);
      expect(q('[data-next-inventory-detail]').scrollTop).toBe(45);
      expect(q<HTMLDetailsElement>('[data-next-inventory-secondary]').open).toBe(true);
      back();ui.navigateToService('records');ui.render();
      open();back();
      expect(resolveAppRoute(ui.panelState)).toEqual({kind:'service',page:'records'});
      expect(host.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
      ui.requestThemePipeline(false);ui.navigateToService('inventory');ui.render();
      expect(ui.gamePageRenderer).toBe('legacy');expect(host.querySelector('[data-next-inventory-page]')).toBeNull();
      expect(host.querySelector('[data-inventory-list]')).not.toBeNull();
    }finally{clean();}
  });
  it('keeps keyed cells, caret, item ownership and a real single consumable command',()=>{
    const {game,host,ui,q,open,back,grant,choose,use,confirm,clean}=setup();
    try{
      grant(drink,2);grant(note);grant(blocked);
      open();const page=q('[data-next-inventory-page]'),navigation=ui.panelState.workspaceNavigation;
      const noteCell=q('[data-inventory-item-id="'+note+'"]');
      const picture=noteCell.querySelector('[data-next-image-entity="item:'+note+'"]');
      expect(picture).not.toBeNull();
      choose(note);expect(q<HTMLButtonElement>('[data-inventory-use="'+note+'"]').disabled).toBe(true);
      choose(blocked);expect(q<HTMLButtonElement>('[data-inventory-use="'+blocked+'"]').disabled).toBe(true);
      choose(drink);
      const before=game.state.inventory[drink],balance=game.getView().resources[credit]??0;
      expect(before).toBe(2);
      const command=vi.spyOn(game.items,'useItem');
      choose(drink);expect(command).not.toHaveBeenCalled();
      expect(ui.panelState.workspaceNavigation).toBe(navigation);
      use(drink);expect(game.state.inventory[drink]).toBe(2);confirm();
      expect(command).toHaveBeenCalledTimes(1);expect(game.state.inventory[drink]).toBe(1);
      expect(game.getView().resources[credit]).toBe(balance+25);
      expect(q('[data-next-inventory-page]')).toBe(page);expect(q('[data-inventory-item-id="'+note+'"]')).toBe(noteCell);
      expect(noteCell.querySelector('[data-next-image-entity="item:'+note+'"]')).toBe(picture);
      const search=q<HTMLInputElement>('[data-inventory-query]');
      search.focus();search.value='energy';search.setSelectionRange(3,3);search.dispatchEvent(new Event('input',{bubbles:true}));
      expect(q('[data-inventory-query]')).toBe(search);expect(document.activeElement).toBe(search);expect(search.selectionStart).toBe(3);
      expect(ui.panelState.inventoryWorkspace?.selectedItemId).toBe(drink);
      expect(ui.panelState.workspaceNavigation).toBe(navigation);
      use(drink);confirm();expect(command).toHaveBeenCalledTimes(2);expect(game.state.inventory[drink]??0).toBe(0);
      expect(host.querySelector('[data-inventory-select="'+drink+'"]')).toBeNull();expect(ui.panelState.inventoryWorkspace?.selectedItemId).toBeNull();
      q<HTMLButtonElement>('[data-next-inventory-grid] [data-inventory-clear]').click();
      expect(ui.panelState.inventoryWorkspace?.query).toBe('');
      const owned=q<HTMLInputElement>('[data-inventory-owned-only]');
      expect(owned.checked).toBe(true);owned.click();
      expect(ui.panelState.inventoryWorkspace?.ownedOnly).toBe(false);expect(owned.checked).toBe(false);
      search.value='zzzz!';search.dispatchEvent(new Event('input',{bubbles:true}));
      q<HTMLButtonElement>('[data-next-inventory-grid] [data-inventory-clear]').click();
      expect(ui.panelState.inventoryWorkspace?.ownedOnly).toBe(true);
      expect(q('[data-inventory-owned-only]')).toBe(owned);expect(owned.checked).toBe(true);
      expect(search.value).toBe('');choose(blocked);
      game.mutations.changeResource(credit,1000000,'adjustment');ui.render();
      expect(q<HTMLButtonElement>('[data-inventory-use="'+blocked+'"]').disabled).toBe(false);
      use(blocked);game.mutations.changeResource(credit,-1000000,'adjustment');confirm();
      expect(command).toHaveBeenCalledTimes(2);expect(game.state.inventory[blocked]).toBe(1);
      back();
    }finally{clean();}
  });
});
it('defers a plain scroll until content has enough height, then refuses late restoration after user input',async()=>{
  const node=document.body.appendChild(document.createElement('div'));
  let height=120;
  Object.defineProperties(node,{clientHeight:{get:()=>120},scrollHeight:{get:()=>height}});
  try{
    restoreNextScrollTop(node,180);
    expect(node.scrollTop).toBe(0);
    expect(takeNextScrollTop(node)).toBe(180);
    restoreNextScrollTop(node,180);
    height=450;node.dispatchEvent(new Event('load'));
    await vi.waitFor(()=>expect(node.scrollTop).toBe(180));
    height=120;node.scrollTop=0;restoreNextScrollTop(node,180);
    node.dispatchEvent(new WheelEvent('wheel',{deltaY:20}));node.scrollTop=35;
    height=450;node.dispatchEvent(new Event('load'));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(undefined))));
    expect(node.scrollTop).toBe(35);
    const positions=createNextScrollMemory<object>(),page={};
    positions(page,'world-before').set('same-item',180);
    expect(positions(page,'world-after').has('same-item')).toBe(false);
  }finally{takeNextScrollTop(node);node.remove();}
});

it('does not restore old inventory offsets when the actual active world changes while its page is open',()=>{
  const {game,ui,q,open,grant,choose,clean}=setup();
  try{
    grant(note);grant(drink);open();choose(note);
    q('[data-next-inventory-scroll]').scrollTop=207;q('[data-next-inventory-detail]').scrollTop=64;
    const next='base:init:theme_showcase';ui.commands.unlockInit(next);expect(ui.commands.startNewGame(next)).toBe(true);game.storyService.resetPlayback();ui.render();
    expect(game.state.activeInit).toBe(next);
    if(!ui.isNextPageMounted('service:inventory'))open();
    expect(q('[data-next-inventory-scroll]').scrollTop).toBe(0);expect(q('[data-next-inventory-detail]').scrollTop).toBe(0);
  }finally{clean();}
});
