// @vitest-environment happy-dom
import {measurePageAction} from '../ui/pipeline-measure';
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {Resource} from '../../src/arona-clicker/types/ids';
import {createUIContext} from '../../src/ui/runtime/context';
import {renderNextRecordsPage,refreshNextRecordsPage,bindNextRecordsActions} from '../../src/ui/components/shared/next-records-page';
import {passiveCollectionGroups} from '../../src/ui/components/inventory/collection';
import type {AchievementViewItem} from '../../src/arona-clicker/read-model/achievement-view';

function setup(){
  const game=new GameInstance({gachaRandomUnit:()=>0}),commands=createGameCommands(game);
  game.init([defaultDatapack]);commands.unlockInit('base:init:abydos');commands.startNewGame('base:init:abydos');commands.stop();
  const holder=document.body.appendChild(document.createElement('div'));
  const ctx=()=>createUIContext(game);
  let root:HTMLElement,dispose:()=>void;
  const refresh=()=>refreshNextRecordsPage(root,ctx(),()=>{});
  const mount=()=>{holder.innerHTML=renderNextRecordsPage(ctx());root=holder.firstElementChild as HTMLElement;dispose=bindNextRecordsActions(root,ctx,refresh);};
  mount();
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=root.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const category=(name:string)=>click('[data-next-records-category="'+name+'"]');
  return{game,commands,ctx,q,click,category,refresh,remount(){dispose();mount();},destroy(){dispose();holder.remove();game.dispose();vi.restoreAllMocks();}};
}
it('separates true achievement totals, scope, selected detail and per-category browsing position',()=>{
  const f=setup();
  try{
    const a={id:'proof-a',title:'A',initId:'base:init:abydos',areaId:'base:area:abydos_campus',clue:'组合线索',rewardDescription:'奖励',completed:false} satisfies AchievementViewItem;
    const b={...a,id:'proof-b',initId:'base:init:schale_office',title:'B',completed:true,progress:{current:2,target:4,comparator:'>='}} satisfies AchievementViewItem;
    const read=vi.spyOn(f.game,'getAchievementView').mockReturnValue([a,b]);
    f.refresh();
    expect(f.q('[data-records-count=discovered]').textContent).toBe('2');
    expect(f.q('[data-records-count=completed]').textContent).toBe('1');
    f.category('achievements');
    measurePageAction('records-select',f.q('[data-next-records-part=center]').closest<HTMLElement>('[data-next-records-view]')!,()=>f.click('[data-next-records-select=proof-a]'));
    expect(f.q('[data-next-records-part=right]').textContent).toContain('组合线索');
    expect(f.q('[data-next-records-part=right]').querySelector('[data-achievement-progress]')).toBeNull();
    const center=f.q('[data-next-records-part=center]'),old=f.q('[data-achievement-id=proof-a]');
    center.scrollTop=145;
    f.category('stories');f.category('achievements');
    expect(center.scrollTop).toBe(145);
    expect(f.q('[data-next-records-part=right]').textContent).toContain('组合线索');
    f.click('[data-next-records-scope=current]');
    expect(f.q('[data-achievement-id=proof-a]')).toBeTruthy();
    expect(center.querySelector('[data-achievement-id=proof-b]')).toBeNull();
    f.click('[data-next-records-select=proof-a]');
    read.mockReturnValue([]);f.refresh();
    expect(f.q('[data-achievement-empty]')).toBeTruthy();
    expect(f.q('[data-next-records-part=right]').textContent).not.toContain('组合线索');
    expect(old.isConnected).toBe(false);
  }finally{f.destroy();}
});
it('shows only earned characters, retains form selection and uses the same four actual collection sources',()=>{
  const f=setup();
  try{
    f.category('characters');
    expect(f.q('[data-next-records-part=right]').textContent).toContain('尚未获得角色');
    f.game.mutations.acquireCharacter('Hoshino','story');f.game.mutations.acquireCharacter('HoshinoSwimsuit','story');
    f.refresh();
    const center=f.q('[data-next-records-part=center]');
    expect(center.querySelectorAll('[data-next-records-select]')).toHaveLength(1);
    center.querySelector<HTMLButtonElement>('[data-next-records-select]')!.click();
    f.click('[data-next-records-variant=HoshinoSwimsuit]');
    expect(f.q('[data-character-peak-level]').textContent).toBe('Lv.1');
    f.category('groups');expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(f.game.colorSystem.getAllGroups().length);
    f.category('equipments');expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(f.game.registry.colorEquipments.size);
    f.category('stories');expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(passiveCollectionGroups(f.ctx()).groups.reduce((n,g)=>n+g.entries.length,0));
    f.category('characters');f.remount();
    expect(f.q('[data-next-records-variant][aria-pressed=true]').dataset.nextRecordsVariant).toBe('HoshinoSwimsuit');
  }finally{f.destroy();}
});
it('renders actual checkout and draw receipts in retained order; no fabricated historical copies',()=>{
  const f=setup();
  try{
    f.game.mutations.setSpotLevel('base:spot:abydos_cafe',1);
    f.game.mutations.setResource(Resource.Credit,25);
    const shop=f.game.shopService.quote({shopId:'base:shop:abydos-cafe',spotId:'base:spot:abydos_cafe',lines:[{entryId:'energy-drink',quantity:1}]});
    expect(shop.status).toBe('ready');if(shop.status!=='ready')throw Error(shop.reason);
    expect(f.commands.checkoutShop({accepted:shop.terms}).status).toBe('committed');
    f.game.mutations.changeResource(Resource.Pyroxene,240);
    const pull=f.game.gachaService.quotePull({poolId:'base:gachapool:regular',count:2,via:{kind:'general'}});
    expect(pull.status).toBe('ready');if(pull.status!=='ready')throw Error(pull.reason);
    expect(f.commands.pullGacha({accepted:pull.terms}).status).toBe('committed');
    const history=f.game.getRecentCommerce();
    f.refresh();
    expect(f.q('[data-next-records-recent]').dataset.nextRecordsRecent).toBe(history[history.length-1]?.operationId);
    f.click('[data-next-records-recent]');
    const right=f.q('[data-next-records-part=right]');
    expect(right.textContent).toContain('重复获得');
    expect(right.textContent).toContain('240');
    expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(2);
    f.click('[data-next-records-scope=current]');
    expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(2);
    vi.spyOn(f.game,'getRecentCommerce').mockReturnValue([]);
    f.refresh();
    expect(right.textContent).not.toContain('重复获得');
  }finally{f.destroy();}
});
