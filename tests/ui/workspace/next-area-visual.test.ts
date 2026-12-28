// @vitest-environment happy-dom
import {describe,it,expect,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import {buildNextAreaModel} from '../../../src/ui/components/world/next-area-model';
import {renderNextAreaPage} from '../../../src/ui/components/world/next-area-page';
import {renderChatEntry} from '../../../src/ui/components/story/story';
import type { PanelState } from '../../../src/ui/workspace/panel-state';
import type {ThemeDef} from '../../../src/engine/types/theme';
import {NextAreaVisualRuntime,type NextVisualHooks} from '../../../src/ui/workspace/next-area-visual';
import {buildNextPagePaint} from '../../../src/ui/workspace/game-page-theme';
import {zipPathOf,isZipPicSrc} from '../../../src/data-services/contracts/pic';

const area='base:area:schale_main', picA='base:background(pic):hoshino',picB='base:overlay(pic):triangles';
const state={chatEntries:[],chatTexts:[],studentChats:{},studentChatTexts:{},conversationVariantId:null,centerTab:'chat',rightTab:'spot'} as unknown as PanelState;
const theme=(color:string,picId:string):ThemeDef=>({roleColors:{primary:{kind:'literal',hex:color}},
  background:[{kind:'image',value:picId,opacity:.65}]});
const key='--game-primary';
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function fixture(extraHooks:Partial<NextVisualHooks>={}){
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  const original=pack.areas.find(a=>a.id===area)!;
  delete original.themeId;
  original.theme=theme('#3672aa',picA);
  original.presentation={default:{name:original.name,description:original.description,theme:original.theme}};
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  function register(id:string,url:string){
    const def=game.pics.defOf(id)!;
    game.pics.register('base',[{path:isZipPicSrc(def.src)?zipPathOf(def.src):def.src,url}]);
  }
  register(picA,'/visual-a.png');register(picB,'/visual-b.png');
  const cache=new ConsumerThemeCache();
  const context=()=>createNextUIContext(game,game.colorSystem.selectThemeInput({viewId:'visual-test',mode:'game',contentRevision:'1',sessionRevision:1}),undefined,undefined,undefined,cache);
  const root=document.createElement('div');root.innerHTML=renderNextAreaPage(context(),state,{kind:'area',areaId:area});document.body.append(root);
  const page=root.firstElementChild as HTMLElement;
  const jobs:{url:string,signal:AbortSignal,complete:(ok:boolean)=>void}[]=[];
  const before=vi.fn(),after=vi.fn();
  const session=new NextAreaVisualRuntime(page,{...extraHooks,before,after},{load:(url,signal)=>new Promise(complete=>jobs.push({url,signal,complete}))});
  const update=(immediate=false,factsOnly=false)=>{const ctx=context();session.update(ctx,buildNextAreaModel(ctx,state),{immediate,factsOnly});return ctx;};
  const image=(part='area-cover',key?:string)=>[...page.querySelectorAll<HTMLElement>('[data-next-image-part="'+part+'"] [data-next-managed-layer][data-next-layer-kind="image"]')].find(node=>!key||node.dataset.nextManagedLayer===key)??null;
  const custom=(declaration:ThemeDef)=>{expect(game.mutations.setEntityThemeSlot('area:'+area,{kind:'custom',customTheme:declaration})).toBe(true);};
  const slot=(color:string,pic:string)=>custom(theme(color,pic));
  const dispose=()=>{session.dispose();game.dispose();root.remove();};
  return {game,page,context,jobs,before,after,session,update,image,slot,custom,register,dispose};
}
describe('Next explicit complete motion pieces',()=>{
  it('declares complete real widgets by physical location and identity, not their decorations or internal actions',()=>{
    const f=fixture();
    try{
      const printer='base:spot:credit_printer';
      const ledger=f.page.querySelector('[data-next-motion-piece="ledger-spot:'+printer+'"]');
      const gallery=f.page.querySelector('[data-next-motion-piece="gallery-spot:'+printer+'"]');
      expect(ledger?.tagName).toBe('ARTICLE');expect(gallery?.tagName).toBe('ARTICLE');
      expect(ledger?.querySelector('[data-next-spot-focus]')).not.toBeNull();
      expect(gallery?.querySelector('[data-next-image-part]')).not.toBeNull();
      expect(f.page.querySelectorAll('[data-next-motion-piece] [data-next-motion-piece]')).toHaveLength(0);
      expect(f.page.querySelectorAll('.next-area-column[data-next-motion-clip]')).toHaveLength(3);
      expect(f.page.querySelector('.next-area-mast')?.hasAttribute('data-next-motion-piece')).toBe(false);
      const root=document.createElement('div'),ctx=f.context();
      root.innerHTML=renderNextAreaPage(ctx,{...state,rightTab:'enh'},{kind:'area',areaId:area});
      const enh=[...root.querySelectorAll('[data-next-enhancement-row]')];
      expect(enh.length).toBeGreaterThan(0);
      expect(enh.every(row=>row.tagName==='ARTICLE'&&row.getAttribute('data-next-motion-piece')==='ledger-enh:'+row.getAttribute('data-next-enhancement-row'))).toBe(true);
      const entries=[{id:31,timestamp:31,kind:'talk' as const,text:'Complete message',isPlayer:true},{id:32,timestamp:32,kind:'narration' as const,text:'Complete narration'}];
      root.innerHTML=renderNextAreaPage(ctx,{...state,chatEntries:entries},{kind:'game'});
      const messages=[...root.querySelectorAll('[data-next-motion-clip="flow"] [data-next-motion-piece]')];
      expect(messages.map(node=>node.getAttribute('data-flow-entry-key'))).toEqual(['chat:31','chat:32']);
      expect(messages[0].querySelector('.chat-bubble')).not.toBeNull();
      expect(root.querySelector('[data-send]')?.hasAttribute('data-next-motion-piece')).toBe(false);
      f.game.mutations.acquireCharacter("base:variant:hoshino",'gacha');
      root.innerHTML=renderNextAreaPage(f.context(),{...state,studentChats:{'base:variant:hoshino':entries},workspace:{
        type:'contacts',selectedVariantId:"base:variant:hoshino",conversationVariantId:"base:variant:hoshino",returnContext:{
          route:{kind:'game'},leftTab:'area',centerTab:'chat',rightTab:'spot',selectedVariantId:null,conversationVariantId:null
        }
      }},{kind:'contacts'});
      const contact=root.querySelector('[data-next-motion-piece="contact-row:base:variant:hoshino"]');
      const summary=root.querySelector('[data-next-motion-piece="contact-summary:base:variant:hoshino"]');
      expect(contact?.tagName).toBe('BUTTON');expect(contact?.querySelector('.next-contact-avatar')).not.toBeNull();
      expect(summary?.tagName).toBe('ARTICLE');expect(summary?.querySelector('[data-next-character-inspect]')).not.toBeNull();
      expect(root.querySelectorAll('[data-next-motion-piece] [data-next-motion-piece]')).toHaveLength(0);
      expect(root.querySelector('[data-next-motion-clip="flow"]')?.getAttribute('data-flow-stream-key')).toBe('conversation:base:variant:hoshino');
      expect(root.querySelectorAll('[data-next-motion-clip="flow"] [data-next-motion-piece]')).toHaveLength(2);
      root.innerHTML=renderChatEntry(ctx,{kind:'narration',text:'ordinary Flow',marks:{'data-next-motion-piece':'forged'}},{instanceKey:'map:test'});
      expect(root.querySelector('[data-next-motion-piece]')).toBeNull();
    }finally{f.dispose();}
  });
});
describe('Next native color/image commit owns only visible presentation',()=>{
  it('holds coherent old same-entity paint while loading and commits both once; fact updates retain pending work, late target cannot overwrite it',async()=>{
    const f=fixture();
    try{
      const initial=f.update(true);await flush();
      expect(f.jobs.filter(x=>x.url==='/visual-a.png')).toHaveLength(1);
      f.jobs.find(x=>x.url==='/visual-a.png')!.complete(true);await flush();
      const img=f.image();
      expect(img?.getAttribute('data-next-layer-url')).toBe('/visual-a.png');
      expect(f.image('area-panorama')?.getAttribute('data-next-layer-url')).toBe('/visual-a.png');
      const old=f.page.style.getPropertyValue(key);
      expect(old).toBe(buildNextPagePaint(initial)[key]);
      f.before.mockClear();f.after.mockClear();
      f.slot('#ba2745',picB);
      const target=f.update();await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(old);
      expect(f.image()).toBe(img);
      expect(f.after).not.toHaveBeenCalled();
      const loading=f.jobs.find(x=>x.url==='/visual-b.png')!;
      expect(loading.signal.aborted).toBe(false);
      // Real economy/production commands do not wait for appearance.
      expect(f.game.tick()).toMatchObject({status:'committed'});
      const printer='base:spot:credit_printer',credit='base:resource:credit';
      f.game.mutations.changeResource(credit,100,'adjustment');
      const level=f.game.state.spotLevels[printer];
      const spent=f.game.statsService.getSnapshot().global.consumed[credit]??0;
      const quote=f.game.spot.getPaymentOptions(printer,'upgrade').find(option=>option.status==='available')!;
      expect(quote).toBeTruthy();
      expect(f.game.spot.upgradeSpot(printer,quote.id)).toMatchObject({status:'committed'});
      expect(f.game.state.spotLevels[printer]).toBe(level+1);
      f.update(false,true);expect(loading.signal.aborted).toBe(false);
      const fact=document.createElement('span');fact.textContent='settled 42';f.page.append(fact);
      loading.complete(true);await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(target)[key]);
      expect(f.image()?.getAttribute('data-next-layer-url')).toBe('/visual-b.png');
      expect(f.image('area-panorama')?.getAttribute('data-next-layer-url')).toBe('/visual-b.png');
      expect(f.page.contains(fact)).toBe(true);
      expect(f.game.state.spotLevels[printer]).toBe(level+1);
      expect((f.game.statsService.getSnapshot().global.consumed[credit]??0)-spent).toBe(quote.resourceCosts[credit]);
      expect(f.before).toHaveBeenCalledTimes(1);expect(f.after).toHaveBeenCalledTimes(1);
      f.slot('#458334',picA);f.update();await flush();
      const oldJob=f.jobs.filter(x=>x.url==='/visual-a.png').at(-1)!;
      f.slot('#6c32a8',picB);const final=f.update();await flush();
      const newest=f.jobs.filter(x=>x.url==='/visual-b.png').at(-1)!;
      newest.complete(true);await flush();oldJob.complete(true);await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(final)[key]);
      expect(f.image()?.getAttribute('data-next-layer-url')).toBe('/visual-b.png');
    }finally{f.dispose();}
  });
  it('holds a ready color/image change until its native projection callback and never submits it twice',async()=>{
    let pending:(()=>void)|undefined;
    const flushPendingPresentation=()=>{const apply=pending;pending=undefined;apply?.();};
    const deferCommit=vi.fn((change:Parameters<NonNullable<NextVisualHooks['deferCommit']>>[0],apply:()=>void)=>{
      if(!change.origin||!change.parts.includes('page-color'))return false;
      pending=apply;return true;
    });
    const f=fixture({deferCommit,flushPendingPresentation});
    try{
      f.update(true);await flush();f.jobs.find(job=>job.url==='/visual-a.png')!.complete(true);await flush();
      const old=f.page.style.getPropertyValue(key),img=f.image();
      f.before.mockClear();f.after.mockClear();
      f.slot('#ba2745',picB);
      const ctx=f.context();
      f.session.update(ctx,buildNextAreaModel(ctx,state),{origin:{x:50,y:90}});
      await flush();
      const loading=f.jobs.find(job=>job.url==='/visual-b.png')!;
      expect(f.page.style.getPropertyValue(key)).toBe(old);expect(f.image()).toBe(img);
      loading.complete(true);await flush();
      expect(pending).toBeTypeOf('function');
      expect(f.page.style.getPropertyValue(key)).toBe(old);expect(f.image()).toBe(img);
      expect(f.before).not.toHaveBeenCalled();expect(f.after).not.toHaveBeenCalled();
      const apply=pending!;
      flushPendingPresentation();apply();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(ctx)[key]);
      expect(f.image()?.getAttribute('data-next-layer-url')).toBe('/visual-b.png');
      expect(f.before).toHaveBeenCalledTimes(1);expect(f.after).toHaveBeenCalledTimes(1);
      // A newer paint uses the finished target, not an abandoned late write.
      f.slot('#5c3388',picB);const newer=f.update();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(newer)[key]);
      apply();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(newer)[key]);
    }finally{f.dispose();}
  });
  it('keeps independent decoded layers across reorder, alpha edit, shared URL removal and a late changed sibling',async()=>{
    const f=fixture();
    const declaration=(order:string[],picture:string,alpha=.6,includeGrid=true):ThemeDef=>({
      roleColors:{primary:{kind:'literal',hex:'#3672aa'}},
      presentation:{hosts:[{id:'left.panel',opacity:.75,layerOrder:order,layers:[
        {id:'paper',kind:'solid',value:'#f0e4c8'},
        {id:'main',kind:'image',value:picture,opacity:alpha},
        ...(includeGrid?[{id:'grid',kind:'image' as const,value:picA,opacity:.35,size:'32px 32px',repeat:'repeat'}]:[]),
        {id:'light',kind:'gradient',value:'linear-gradient(90deg, #00000000, #ffffff40)'},
      ]}]}
    });
    const cover=()=>f.page.querySelector<HTMLElement>('[data-next-image-part="area-cover"]')!;
    const keys=()=>[...cover().querySelectorAll<HTMLElement>('[data-next-managed-layer]')];
    const find=(id:string)=>keys().find(node=>node.dataset.nextManagedLayer?.includes('"'+id+'"'))!;
    try{
      f.custom(declaration(['paper','main','grid','light'],picA));f.update(true);await flush();
      const shared=f.jobs.find(x=>x.url==='/visual-a.png')!;
      expect(f.jobs.filter(x=>x.url==='/visual-a.png')).toHaveLength(1);
      shared.complete(true);await flush();
      expect(keys().map(node=>node.dataset.nextLayerKind)).toEqual(['solid','image','image','gradient']);
      const main=find('main'),grid=find('grid'),paper=find('paper'),light=find('light');
      const group=cover().querySelector<HTMLElement>('[data-next-managed-stack]')!;
      expect(group.style.opacity).toBe('0.75');
      f.custom(declaration(['paper','grid','light','main'],picA,.4));f.update();await flush();
      expect(keys()).toEqual([paper,grid,light,main]);
      expect(find('main').style.opacity).toBe('0.4');
      expect(f.jobs.filter(x=>x.url==='/visual-a.png')).toHaveLength(1);
      expect(cover().querySelector('[data-next-managed-stack]')).toBe(group);
      f.custom(declaration(['paper','main','light'],picA,.4,false));f.update();await flush();
      expect(keys()).toEqual([paper,main,light]);expect(grid.isConnected).toBe(false);
      expect(f.jobs.filter(x=>x.url==='/visual-a.png')).toHaveLength(1);
      f.custom(declaration(['paper','main','light'],picB,.4,false));f.update();await flush();
      const changed=f.jobs.find(x=>x.url==='/visual-b.png')!;
      expect(find('main')).toBe(main); // previous coherent group during wait
      expect(f.game.tick()).toMatchObject({status:'committed'});
      f.update(false,true);
      changed.complete(true);await flush();
      expect(keys()).toEqual([paper,main,light]);
      expect(find('main').dataset.nextLayerUrl).toBe('/visual-b.png');
      expect(cover().querySelector('[data-next-managed-stack]')).toBe(group);
      expect(f.after.mock.calls.at(-1)![0].layers.length).toBeGreaterThan(0);
    }finally{f.dispose();}
  });
  it('bounds unresolved combined target, removes old art at deadline, and never commits to a retired shell',async()=>{
    vi.useFakeTimers();
    const f=fixture();
    try{
      f.update(true);await flush();f.jobs.find(x=>x.url==='/visual-a.png')!.complete(true);await flush();
      const old=f.page.style.getPropertyValue(key);
      f.slot('#ba2745',picB);f.update();await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(old);
      await vi.advanceTimersByTimeAsync(500);
      f.slot('#6c32a8',picB);const target=f.update();await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(old);
      // The superseding target has the existing deadline, not a fresh 1200ms.
      await vi.advanceTimersByTimeAsync(700);
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(target)[key]);
      expect(f.image()).toBeNull();
      f.register(picB,'/visual-late.png');await flush();
      const pending=f.jobs.find(x=>x.url==='/visual-late.png')!;
      f.session.dispose();f.after.mockClear();
      expect(pending.signal.aborted).toBe(true);
      pending.complete(true);await flush();
      expect(f.image()).toBeNull();expect(f.after).not.toHaveBeenCalled();
    }finally{f.dispose();vi.useRealTimers();}
  });
});
