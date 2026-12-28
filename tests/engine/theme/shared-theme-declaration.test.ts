import { expect, it } from 'vitest';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { Registry } from '../../../src/data-services/registry/registry';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { buildContent } from '../../../src/data-services/datapack/content-build';
import type { StoredPack } from '../../../src/data-services/datapack/pack-record';
import { declarationOrder } from '../../../src/data-services/datapack/declarations';

const shared='visual:theme:shared', alternate='visual:theme:alternate';
const main='base:area:schale_main', second='base:area:schale_library';
const theme=(primary:string)=>({tokens:{primary}});
function visual(version='1.0.0'): Datapack {
  return {modName:'visual',name:'Visual',version,inits:[],areas:[],spots:[],enhancements:[],activeStories:[],passiveStories:[],stories:[],items:[],funcletDefs:[],characters:[],
    themes:[{id:shared,theme:theme('#123456')},{id:alternate,theme:theme('#aabbcc')}]};
}
function rowRefs() {
  const pack=structuredClone(defaultDatapack);
  pack.modName='base';
  const rows=pack.areas.filter(a=>a.id===main||a.id===second);
  for(const area of rows) {delete area.theme;area.themeId=shared;}
  rows.find(a=>a.id===main)!.presentation={default:{},additions:[{id:'alternate',label:'Alt',override:{themeId:alternate}}]};
  return pack;
}
function stored(pack:Datapack, dependencies:string[]):StoredPack {
  return {id:pack.modName+'@'+pack.version,manifest:{modName:pack.modName!,name:pack.name,version:pack.version,dependencies,formatVersion:2,definitions:['content.json'],order:declarationOrder(pack)},datapack:pack,sourceKind:'bundle',images:[],importedAt:0};
}

it('projects a shared authored declaration without altering either raw record, and re-resolves winning changes',()=>{
  const registry=new Registry(), art=visual(), base=rowRefs();
  registry.load(art);registry.load(base);
  expect(registry.areas.get(main)?.theme).toEqual(theme('#123456'));
  expect(registry.areas.get(second)?.theme).toEqual(theme('#123456'));
  expect(base.areas.find(a=>a.id===main)?.theme).toBeUndefined();
  expect(base.areas.find(a=>a.id===main)?.presentation?.additions?.[0]?.override.theme).toBeUndefined();
  const updated=visual('2.0.0');updated.themes![0].theme=theme('#765432');
  registry.load(updated);
  expect(registry.areas.get(main)?.theme).toEqual(theme('#765432'));
  expect(registry.areas.get(second)?.theme).toEqual(theme('#765432'));
  expect(registry.themeDeclarationSource('theme',shared)).toEqual({modName:'visual',version:'2.0.0'});
});

it('does not load missing or competing declarations and rejects undeclared cross-package sharing',()=>{
  const base=rowRefs(), art=visual();
  expect(()=>new Registry().load(base)).toThrow(/unknown theme/);
  const registry=new Registry();registry.load(art);
  const invalid=structuredClone(base);
  invalid.areas.find(a=>a.id===main)!.theme=theme('#abcdef');
  expect(()=>registry.load(invalid)).toThrow(/without an inline theme/);
  // Move the consumer into its own Mod for the dependency graph test.
  const consumer={...visual(),modName:'consumer',themes:undefined,areas:[{id:'consumer:area:test',initId:'base:init:schale_office',name:'Test',description:'',defaultSpots:[],themeId:shared}]};
  const pureBase=stored({...structuredClone(defaultDatapack),modName:'base'},[]);
  const artRecord=stored(art,[]);
  expect(buildContent([{record:pureBase},{record:artRecord},{record:stored(consumer,[])}],'prepare').kind).toBe('blocked');
  expect(buildContent([{record:pureBase},{record:artRecord},{record:stored(consumer,['visual'])}],'prepare').kind).toBe('prepared');
});

it('uses selected presentation in both root and local readers, but sceneOnly keeps the authored default and provenance',()=>{
  const game=new GameInstance(), base=rowRefs();
  try {
    game.init([visual('2.0.0'),base]);game.inits.startNewGame('base:init:schale_office');
    const key=`area:${main}` as const;
    const display={viewId:'shared',mode:'game' as const,areaId:main,contentRevision:'r1',sessionRevision:1};
    const before=game.colorSystem.selectThemeInput(display,{sceneOnly:true});
    expect(before.definition?.tokens?.primary).toBe('#123456');
    expect(before.fieldMaps.some(f=>f.source.includes('visual@2.0.0'))).toBe(true);
    expect(game.mutations.setEntityPresentationSelection(key,'alternate')).toBe(true);
    expect(game.entityPresentation.resolve(game.state,key as `area:${string}`)?.theme?.tokens?.primary).toBe('#aabbcc');
    const after=game.colorSystem.selectThemeInput(display);
    expect(after.definition?.tokens?.primary).toBe('#aabbcc');
    expect(after.override?.declarationId).toBe(alternate);
    expect(game.colorSystem.selectThemeInput(display,{sceneOnly:true}).definition?.tokens?.primary).toBe('#123456');
  } finally {game.dispose();}
});
