import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import { and, cond } from '../../../src/engine/types';
import { createUIContext } from '../../../src/ui/runtime/context';
import { buildNextAreaModel } from '../../../src/ui/components/world/next-area-model';

const world = 'base:init:schale_office';
const main = 'base:area:schale_main';
const rooftop = 'base:area:schale_rooftop';
const library = 'base:area:schale_library';
const field = 'base:spot:field_work';
const desk = 'base:spot:tactical_desk';
const state = { conversationVariantId: null, storyGate: null };

function office(adjust?: (pack: Datapack) => void): GameInstance {
  const pack = structuredClone(defaultDatapack);
  adjust?.(pack);
  const game = new GameInstance();
  game.init([pack]);
  game.inits.startNewGame(world);
  game.storyService.resetPlayback();
  return game;
}

describe('Next current area projection consumes the real game read model', () => {
  it('keeps covered area purposes independent and an explicit close terminal',()=>{
    const game=office(pack=>{
      const area=pack.areas.find(a=>a.id===main)!;
      area.playPresentation={art:{areaHero:{picId:'base:overlay(pic):triangles',focus:[.3,.6]},areaInnerHero:'none'}};
    });
    try{
      const m=buildNextAreaModel(createUIContext(game),state);
      const cover=m.sources.find(s=>s.part==='area-cover')!,inner=m.sources.find(s=>s.part==='area-panorama')!;
      expect(cover.layers).toEqual([expect.objectContaining({paint:expect.objectContaining({picId:'base:overlay(pic):triangles'}),position:[.3,.6]})]);
      expect(inner).toMatchObject({cleared:true,layers:[]});
      expect(m.sources.find(s=>s.part==='area-icon:'+main)?.layers).toEqual(cover.layers);
    }finally{game.dispose()}
  });

  it('uses authored images and true area affiliation, updates after travel to an empty no-picture area', () => {
    const game = office();
    try {
      const url = 'https://example.invalid/office.png';
      const pictures = vi.spyOn(game.pics, 'urlOf').mockImplementation(ref => ref === 'base:background(pic):hoshino' ? url : undefined);
      const initial = buildNextAreaModel(createUIContext(game), state);
      expect(initial.area).toMatchObject({ id: main, name: '夏莱主厅' });
      expect(initial.sources.filter(s=>s.part==='area-cover'||s.part==='area-panorama')).toHaveLength(2);
      expect(initial.sources.filter(s=>s.part.startsWith('area-icon:')).map(s=>s.entity.id)).toEqual(initial.destinations.filter(row=>row.fallbackArt).map(row=>row.id));
      expect(initial.sources.find(s=>s.part==='area-icon:'+main)?.layers).toEqual(initial.sources.find(s=>s.part==='area-cover')?.layers);
      expect(initial.sources.find(s=>s.part==='area-cover')?.layers).toContainEqual(expect.objectContaining({paint:expect.objectContaining({kind:'image',picId:'base:background(pic):hoshino'}),opacity:0.38}));
      expect(pictures).not.toHaveBeenCalled();
      expect(initial.sources.find(s=>s.part==='area-panorama')?.layers).toEqual(initial.sources.find(s=>s.part==='area-cover')?.layers);
      expect(initial.destinations).toContainEqual(expect.objectContaining({ id: main, name: '夏莱主厅', current: true, locked: false, fallbackArt:'area:office' }));
      expect(initial.destinations.find(d => d.id === rooftop)).toMatchObject({ current: false, locked: false });
      expect(initial.spots.find(s => s.id === 'base:spot:credit_printer')).toMatchObject({ level: 1, owned: true });
      expect(initial.spots).not.toEqual(expect.arrayContaining([expect.objectContaining({id: 'base:spot:archive'})]));
      expect(initial.spots.every(s => game.world.spots.get(s.id)?.areaId === main)).toBe(true);
      expect(initial.map).toEqual({areaId: main, blocked: false});
      expect(game.travelToArea(rooftop)).toMatchObject({status: 'committed'});
      game.storyService.resetPlayback();
      pictures.mockClear();
      const next = buildNextAreaModel(createUIContext(game), state);
      expect(next.area).toMatchObject({id: rooftop, name: '夏莱天台'});
      expect(next.sources.find(s=>s.part==='area-cover')?.layers.filter(l=>l.paint.kind==='image')).toEqual([]);
      expect(next.spots).toEqual([]);
      expect(next.destinations.filter(d => d.current).map(d => d.id)).toEqual([rooftop]);
      expect(next.map).toEqual({areaId: rooftop, blocked: false});
    } finally { game.dispose(); }
  });

  it('does not include invisible facilities or leak unknown facility details; respects actual locked destination and foreground gate', () => {
    const game = office(pack => {
      const expensive = cond('resource', 'base:resource:credit', '>=', 1000000);
      pack.areas.find(a => a.id === library)!.enterCondition = and(expensive);
      const hidden = pack.spots.find(s => s.id === field)!;
      hidden.revealTriggers = [{ reveal: 'existence', condition: expensive }];
      const secret = pack.spots.find(s => s.id === desk)!;
      secret.revealTriggers = [{ reveal: 'name', condition: expensive }, { reveal: 'utility', condition: expensive }];
    });
    try {
      const ctx = createUIContext(game);
      const model = buildNextAreaModel(ctx, state);
      expect(model.destinations.find(d => d.id === library)).toMatchObject({locked: true, reason: '区域未解锁'});
      expect(model.spots.some(s => s.id === field)).toBe(false);
      expect(model.spots.find(s => s.id === desk)).toMatchObject({name: '未知设施', description: '', utilityKnown: false, owned: false});
      expect(model.spots.find(s => s.id === desk)?.level).toBeUndefined();
      expect(model.sources.find(s=>s.part==='spot:'+desk)?.layers).toEqual([]);
      expect(model.sources.some(s=>s.part==='spot:'+field)).toBe(false);
      expect(model.spots.find(s => s.id === desk)?.purchase).toBeUndefined();
      expect(model.spots.find(s => s.id === desk)?.outputs).toBeUndefined();
      const gated = buildNextAreaModel(ctx, { ...state, storyGate: {storyId: 'base:activestory:schale_welcome', owner: null, mode: 'active'} });
      expect(gated.overviewAllowed).toBe(false);
      expect(gated.map?.blocked).toBe(true);
      expect(gated.destinations.filter(d => !d.current).every(d => d.locked && d.reason === '请先确认当前操作')).toBe(true);
      expect(gated.stories.every(story => story.blocked)).toBe(true);
      const withoutArea = buildNextAreaModel({...ctx, view: {...ctx.view, currentAreaId: ''}}, state);
      expect(withoutArea).toEqual({ sources: [], overviewAllowed: false, destinations: [], spots: [], stories: [] });
    } finally { game.dispose(); }
  });

  it('retains ranked authored candidates, rejects non-rendering layers and keeps right-only projection local',()=>{
    const hoshino='base:background(pic):hoshino',triangles='base:overlay(pic):triangles';
    const game=office(pack=>{
      const area=pack.areas.find(a=>a.id===main)!;
      const theme=area.presentation?.default.theme??area.theme??pack.themes!.find(t=>t.id===area.themeId)!.theme!;
      const left=theme.presentation!.hosts!.find(h=>h.id==='left.panel')!;
      left.opacity=.5;
      left.layers=[
        {kind:'image',value:triangles,enabled:false},
        {kind:'image',value:triangles,opacity:0},
        {kind:'image',value:hoshino,opacity:.8},
      ];
      theme.background=[{kind:'image',value:triangles,opacity:.7}];
      area.presentation={default:{name:area.name,description:area.description,theme}};
    });
    try{
      const urls=vi.spyOn(game.pics,'urlOf').mockImplementation(ref=>ref===hoshino?'javascript:alert(1)':ref===triangles?'/safe.png':undefined);
      const ctx=createUIContext(game);
      const first=buildNextAreaModel(ctx,state);
      const cover=first.sources.find(s=>s.part==='area-cover');
      expect(cover).toMatchObject({hostId:'left.panel',opacity:.5,cleared:false,layers:[{paint:{kind:'image',picId:hoshino},opacity:.8}]});
      expect(first.sources.find(s=>s.part==='area-panorama')?.layers).toEqual(cover?.layers);
      expect(urls).not.toHaveBeenCalled();
      const missing=buildNextAreaModel(ctx,state,{parts:['right']});
      expect(missing.sources.find(s=>s.part==='area-cover')?.layers).toEqual(cover?.layers);
      expect(missing.destinations).toEqual([]);
      expect(missing.stories).toEqual([]);
      expect(missing.map).toBeUndefined();
      expect(missing.spots.some(s=>s.id==='base:spot:credit_printer')).toBe(true);
      // A specifically authored panorama host outranks the cover without changing its priorities.
      const currentTheme=game.world.areas.get(main)!.theme;
      const dedicated={...currentTheme,presentation:{hosts:[{id:'centerPanel.area.main',layers:[{kind:'image' as const,value:triangles,opacity:.8}]}]}};
      game.mutations.setEntityThemeSlot('area:'+main,{kind:'custom',customTheme:dedicated});
      const model=buildNextAreaModel(createUIContext(game),state);
      expect(model.sources.find(s=>s.part==='area-panorama')?.layers[0]).toMatchObject({paint:{kind:'image',picId:triangles},opacity:.8});
    }finally{game.dispose();}
  });
});
it('uses direct area and facility picture references without a Theme and rejects a missing declaration',()=>{
  const pic='base:avatar(pic):hoshino',printer='base:spot:credit_printer';
  const game=office(pack=>{
    const area=pack.areas.find(a=>a.id===main)!;
    delete area.theme; delete area.themeId; delete area.presentation;
    area.coverPicId=pic;
    const spot=pack.spots.find(s=>s.id===printer)!;
    delete spot.theme;delete spot.themeId;delete spot.presentation;
    spot.iconPicId=pic;
  });
  try{
    const model=buildNextAreaModel(createUIContext(game),state);
    expect(model.sources.find(s=>s.part==='area-cover')?.layers[0]?.paint).toMatchObject({kind:'image',picId:pic,fit:'cover'});
    expect(model.sources.find(s=>s.part==='spot:'+printer)?.layers[0]?.paint).toMatchObject({kind:'image',picId:pic,fit:'contain'});
  }finally{game.dispose();}
  expect(()=>office(pack=>{pack.areas[0].coverPicId='base:cover(pic):not-found';})).toThrow('invalid or missing Pic');
});



const P='base:avatar(pic):hoshino',G='base:background(pic):hoshino',L='base:overlay(pic):triangles',C='base:sticker(pic):hoshino_selfie',H='base:overlay(pic):ba_triangles_svg',I=G;
it.each([
 ['P',undefined,undefined,undefined,undefined,undefined,P,P],
 ['G',G,undefined,undefined,undefined,undefined,G,G],
 ['L',G,L,undefined,undefined,undefined,L,L],
 ['C',G,L,C,undefined,undefined,L,C],
 ['H',undefined,L,undefined,H,undefined,H,L],
 ['I',undefined,L,undefined,undefined,I,L,I],
 ['HI',undefined,undefined,undefined,H,I,H,I],
 ['off',undefined,undefined,undefined,undefined,'none',P,undefined],
] as const)('projects authored Area picture purposes independently (%s)',(_,global,left,center,hero,inner,expectedHero,expectedInner)=>{
 const game=office(pack=>{
  const area=pack.areas.find(row=>row.id===main)!;delete area.themeId;delete area.presentation;
  area.coverPicId=P;
  area.theme={...(global?{background:[{kind:'image',value:global}]}:{}),presentation:{hosts:[
    ...(left?[{id:'left.panel',layers:[{kind:'image' as const,value:left}]}]:[]),
    ...(center?[{id:'centerPanel.area.main',layers:[{kind:'image' as const,value:center}]}]:[]),
  ]}};
  const art:NonNullable<NonNullable<typeof area.playPresentation>['art']>={};
  if(hero)art.areaHero={picId:hero};
  if(inner)art.areaInnerHero=inner==='none'?'none':{picId:inner};
  if(Object.keys(art).length)area.playPresentation={art};else delete area.playPresentation;
 });
 try{
  const model=buildNextAreaModel(createUIContext(game),state);
  const value=(part:string)=>model.sources.find(v=>v.part===part)?.layers.find(l=>l.paint.kind==='image')?.paint;
  expect(value('area-cover')).toMatchObject({kind:'image',picId:expectedHero});
  if(expectedInner)expect(value('area-panorama')).toMatchObject({kind:'image',picId:expectedInner});
  else expect(model.sources.find(v=>v.part==='area-panorama')).toMatchObject({cleared:true,layers:[]});
 }finally{game.dispose()}
});
