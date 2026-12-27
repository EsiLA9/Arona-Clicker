// @vitest-environment happy-dom
import {measurePageAction} from '../ui/pipeline-measure';
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {Resource} from '../../src/arona-clicker/types/ids';
import {createUIContext,createNextUIContext} from '../../src/ui/runtime/context';
import {renderNextRecordsPage,refreshNextRecordsPage,bindNextRecordsActions,nextRecordsVisualModel} from '../../src/ui/components/shared/next-records-page';
import type { NextPagePart, NextPageRefresh } from '../../src/ui/workspace/game-page-contracts';
import {passiveCollectionGroups} from '../../src/ui/components/inventory/collection';
import {NextAreaVisualRuntime} from '../../src/ui/workspace/next-area-visual';
import {zipPathOf,isZipPicSrc} from '../../src/data-services/contracts/pic';
import type {NextPageVisualModel} from '../../src/ui/components/world/next-visual-layers';
import type {AchievementViewItem} from '../../src/arona-clicker/read-model/achievement-view';

function setup(pack=defaultDatapack){
  const game=new GameInstance({gachaRandomUnit:()=>0}),commands=createGameCommands(game);
  game.init([pack]);commands.unlockInit('base:init:abydos');commands.startNewGame('base:init:abydos');commands.stop();
  const holder=document.body.appendChild(document.createElement('div'));
  const nameOf=vi.fn(createUIContext(game).nameOf);
  const ctx=()=>({...createUIContext(game),nameOf});
  let root:HTMLElement,dispose:()=>void;
  let latest:NextPageVisualModel|undefined;
  const refresh=(parts?:readonly NextPagePart[],reason?:NextPageRefresh['reason'])=>latest=refreshNextRecordsPage(root,ctx(),{parts,reason,beforeRemove:()=>{}});
  const mount=()=>{holder.innerHTML=renderNextRecordsPage(ctx());root=holder.firstElementChild as HTMLElement;dispose=bindNextRecordsActions(root,ctx,refresh);};
  mount();
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=root.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const category=(name:string)=>click('[data-next-records-category="'+name+'"]');
  const assertFull=()=>{
    const box=document.createElement('div');box.innerHTML=renderNextRecordsPage(ctx());
    for(const name of ['left','center','right'])expect(q('[data-next-records-part="'+name+'"]').outerHTML.replace(/av-(?:grad|radial)-\d+/g,'av-grad-N')).toBe(box.querySelector('[data-next-records-part="'+name+'"]')!.outerHTML.replace(/av-(?:grad|radial)-\d+/g,'av-grad-N'));
  };
  return{game,commands,ctx,q,click,category,refresh,nameOf,assertFull,visual:()=>latest,remount(){dispose();mount();},destroy(){dispose();holder.remove();game.dispose();vi.restoreAllMocks();}};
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
    const prior=f.q('[data-achievement-id=proof-b]'),left=f.q('[data-next-records-part=left]').firstElementChild;
    f.nameOf.mockClear();read.mockClear();
    measurePageAction('records-select',f.q('[data-next-records-part=center]').closest<HTMLElement>('[data-next-records-view]')!,()=>f.click('[data-next-records-select=proof-a]'));
    expect(f.q('[data-achievement-id=proof-b]')).toBe(prior);
    expect(f.q('[data-next-records-part=left]').firstElementChild).toBe(left);
    expect(f.nameOf).not.toHaveBeenCalled();expect(read).toHaveBeenCalledTimes(1);
    expect(f.q('[data-next-records-select=proof-a]').getAttribute('aria-pressed')).toBe('true');
    f.assertFull();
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
    f.game.mutations.acquireCharacter("base:variant:hoshino",'story');f.game.mutations.acquireCharacter("base:variant:hoshino_swimsuit",'story');
    f.refresh();
    const center=f.q('[data-next-records-part=center]');
    expect(center.querySelectorAll('[data-next-records-select]')).toHaveLength(1);
    center.querySelector<HTMLButtonElement>('[data-next-records-select]')!.click();
    f.assertFull();
    f.click('[data-next-records-variant="base:variant:hoshino_swimsuit"]');
    f.assertFull();
    expect(f.q('[data-character-peak-level]').textContent).toBe('Lv.1');
    f.category('groups');expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(f.game.colorSystem.getAllGroups().length);
    const all=vi.spyOn(f.game.colorSystem,'getAllGroups');
    f.q<HTMLButtonElement>('[data-next-records-select]').click();
    expect(all).not.toHaveBeenCalled();f.assertFull();all.mockRestore();
    f.category('equipments');expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(f.game.registry.colorEquipments.size);f.q<HTMLButtonElement>('[data-next-records-select]').click();f.assertFull();
    f.category('stories');expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(passiveCollectionGroups(f.ctx()).groups.reduce((n,g)=>n+g.entries.length,0));f.q<HTMLButtonElement>('[data-next-records-select]').click();f.assertFull();
    f.category('characters');f.remount();
    expect(f.q('[data-next-records-variant][aria-pressed=true]').dataset.nextRecordsVariant).toBe("base:variant:hoshino_swimsuit");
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
    f.q<HTMLButtonElement>('[data-next-records-part=center] [data-next-records-select]:not([aria-pressed=true])').click();f.assertFull();
    f.q<HTMLButtonElement>('[data-next-records-part=center] [data-next-records-select]:not([aria-pressed=true])').click();
    expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(2);
    f.click('[data-next-records-scope=current]');
    expect(f.q('[data-next-records-part=center]').querySelectorAll('[data-next-records-select]')).toHaveLength(2);
    vi.spyOn(f.game,'getRecentCommerce').mockReturnValue([]);
    f.refresh();
    expect(right.textContent).not.toContain('重复获得');
  }finally{f.destroy();}
});

it('local character detail returns only its new stack; mounted unchanged illustrations and decode receipts remain live',async()=>{
  const pack=structuredClone(defaultDatapack),pic='base:avatar(pic):hoshino',variantId='base:variant:records_avatar';
  const template=pack.characterVariants!.find(v=>v.id==="base:variant:hoshino")!;
  pack.characterVariants!.push({...structuredClone(template),id:variantId,name:variantId,displayName:variantId,isDefault:false,avatar:pic,colorGroupId:undefined});
  const f=setup(pack);
  const jobs:{url:string;signal:AbortSignal;finish:(ok:boolean)=>void}[]=[];
  const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
  const ctx=()=>createNextUIContext(f.game,f.game.colorSystem.selectThemeInput({viewId:'records-scope-test',mode:'game',contentRevision:'1',sessionRevision:1}));
  let visual:NextAreaVisualRuntime|undefined;
  try{
    const def=f.game.pics.defOf(pic)!;
    f.game.pics.register('base',[{path:isZipPicSrc(def.src)?zipPathOf(def.src):def.src,url:'/test-record-avatar.png'}]);
    f.game.mutations.acquireCharacter(variantId,'story');f.category('characters');
    const page=f.q('[data-next-records-part=center]').closest<HTMLElement>('[data-next-records-view]')!;
    visual=new NextAreaVisualRuntime(page,{}, {load:(url,signal)=>new Promise(finish=>jobs.push({url,signal,finish}))});
    visual.update(ctx(),nextRecordsVisualModel(ctx()),{immediate:true});await flush();
    expect(jobs).toHaveLength(1);
    const slot=f.q('[data-next-image-part="records-portrait:'+variantId+'"]');
    f.q<HTMLButtonElement>('[data-next-records-select]').click();
    expect(f.visual()?.sources.map(source=>source.part)).toEqual(['records-portrait-detail:'+variantId]);
    visual.update(ctx(),f.visual(),{immediate:true});await flush();
    expect(f.q('[data-next-image-part="records-portrait:'+variantId+'"]')).toBe(slot);
    expect(jobs).toHaveLength(1);expect(jobs[0].signal.aborted).toBe(false);
    jobs[0].finish(true);await flush();
    expect(slot.getAttribute('data-next-image-ready')).not.toBeNull();
    const layer=slot.querySelector('[data-next-managed-layer]');expect(layer).not.toBeNull();
    expect(jobs).toHaveLength(1);
    expect(f.q('[data-next-image-part="records-portrait-detail:'+variantId+'"]').querySelector('[data-next-layer-pic]')?.getAttribute('data-next-layer-pic')).toBe(pic);
  }finally{visual?.dispose();f.destroy();}
});
