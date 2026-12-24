// @vitest-environment happy-dom
import {describe,it,expect,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import {buildNextAreaModel} from '../../../src/ui/components/world/next-area-model';
import {renderNextAreaPage} from '../../../src/ui/components/world/next-area-page';
import type {PanelState} from '../../../src/ui/components/shared/app-shell';
import type {ThemeDef} from '../../../src/engine/types/theme';
import {NextAreaVisualRuntime} from '../../../src/ui/workspace/next-area-visual';
import {buildNextPagePaint} from '../../../src/ui/workspace/game-page-theme';
import {zipPathOf,isZipPicSrc} from '../../../src/data-services/contracts/pic';

const area='base:area:schale_main', picA='base:background(pic):hoshino',picB='base:overlay(pic):triangles';
const state={chatEntries:[],chatTexts:[],studentChats:{},studentChatTexts:{},conversationVariantId:null,centerTab:'chat',rightTab:'spot'} as unknown as PanelState;
const theme=(color:string,picId:string):ThemeDef=>({roleColors:{primary:{kind:'literal',hex:color}},
  background:[{kind:'image',value:picId,opacity:.65}]});
const key='--game-primary';
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function fixture(){
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  const original=pack.areas.find(a=>a.id===area)!;
  original.theme=theme('#3672aa',picA);
  original.presentation={default:{name:original.name,description:original.description,theme:original.theme}};
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  function register(id:string,url:string){
    const def=game.pics.defOf(id)!;
    game.pics.register('base',[{path:isZipPicSrc(def.src)?zipPathOf(def.src):def.src,url}]);
  }
  register(picA,'/visual-a.png');register(picB,'/visual-b.png');
  const cache=new ConsumerThemeCache();
  const context=()=>createNextUIContext(game,game.colorSystem.selectThemeInput({viewId:'visual-test',mode:'game',contentRevision:'1',sessionRevision:1}),undefined,undefined,undefined,undefined,cache);
  const root=document.createElement('div');root.innerHTML=renderNextAreaPage(context(),state,{kind:'area',areaId:area});document.body.append(root);
  const page=root.firstElementChild as HTMLElement;
  const jobs:{url:string,signal:AbortSignal,complete:(ok:boolean)=>void}[]=[];
  const before=vi.fn(),after=vi.fn();
  const session=new NextAreaVisualRuntime(page,{before,after},{load:(url,signal)=>new Promise(complete=>jobs.push({url,signal,complete}))});
  const update=(immediate=false,factsOnly=false)=>{const ctx=context();session.update(ctx,buildNextAreaModel(ctx,state),{immediate,factsOnly});return ctx;};
  const image=(part='area-cover')=>page.querySelector<HTMLImageElement>('[data-next-image-part="'+part+'"] img[data-next-managed-image]');
  const slot=(color:string,pic:string)=>{expect(game.mutations.setEntityThemeSlot('area:'+area,{kind:'custom',customTheme:theme(color,pic)})).toBe(true);};
  const dispose=()=>{session.dispose();game.dispose();root.remove();};
  return {game,page,jobs,before,after,session,update,image,slot,register,dispose};
}
describe('Next native color/image commit owns only visible presentation',()=>{
  it('holds coherent old same-entity paint while loading and commits both once; fact updates retain pending work, late target cannot overwrite it',async()=>{
    const f=fixture();
    try{
      const initial=f.update(true);await flush();
      expect(f.jobs.filter(x=>x.url==='/visual-a.png')).toHaveLength(1);
      f.jobs.find(x=>x.url==='/visual-a.png')!.complete(true);await flush();
      const img=f.image();
      expect(img?.getAttribute('src')).toBe('/visual-a.png');
      expect(f.image('area-panorama')?.getAttribute('src')).toBe('/visual-a.png');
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
      // A real frame/production advance must not cancel preparation.
      expect(f.game.tick()).toMatchObject({status:'committed'});
      f.update(false,true);expect(loading.signal.aborted).toBe(false);
      const fact=document.createElement('span');fact.textContent='settled 42';f.page.append(fact);
      loading.complete(true);await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(target)[key]);
      expect(f.image()?.getAttribute('src')).toBe('/visual-b.png');
      expect(f.image('area-panorama')?.getAttribute('src')).toBe('/visual-b.png');
      expect(f.page.contains(fact)).toBe(true);
      expect(f.before).toHaveBeenCalledTimes(1);expect(f.after).toHaveBeenCalledTimes(1);
      f.slot('#458334',picA);f.update();await flush();
      const oldJob=f.jobs.filter(x=>x.url==='/visual-a.png').at(-1)!;
      f.slot('#6c32a8',picB);const final=f.update();await flush();
      const newest=f.jobs.filter(x=>x.url==='/visual-b.png').at(-1)!;
      newest.complete(true);await flush();oldJob.complete(true);await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(buildNextPagePaint(final)[key]);
      expect(f.image()?.getAttribute('src')).toBe('/visual-b.png');
    }finally{f.dispose();}
  });
  it('bounds unresolved combined target, removes old art at deadline, and never commits to a retired shell',async()=>{
    vi.useFakeTimers();
    const f=fixture();
    try{
      f.update(true);await flush();f.jobs.find(x=>x.url==='/visual-a.png')!.complete(true);await flush();
      const old=f.page.style.getPropertyValue(key);
      f.slot('#ba2745',picB);const target=f.update();await flush();
      expect(f.page.style.getPropertyValue(key)).toBe(old);
      await vi.advanceTimersByTimeAsync(1200);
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
