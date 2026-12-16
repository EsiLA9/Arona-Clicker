import { expect,it,vi } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { jsonArchiveEntry,writeZipArchive } from '../../src/data-services/archive/archive-writer';
import { declarationOrder } from '../../src/data-services/datapack/declarations';
import { parsePackWithProject } from '../../src/data-services/datapack/pack-parser';
import { openZipPackSource } from '../../src/data-services/datapack/source';

const credit='base:resource:credit';
const init='alpha:init:current';
const area='alpha:area:central';
const outgoing='alpha:spot:clock';
const unrelated='beta:spot:clock';
const enhancement='alpha:enhancement:boost';
const scannerTag=['clock'];
async function packageSource(modName:'alpha'|'beta'){
  const own=modName==='alpha';
  const definition:Record<string,unknown>={
    spots:[{id:own?outgoing:unrelated,areaId:area,name:modName,description:'',purchaseOptions:[],tags:[scannerTag],
      functionalities:[{id:'credit',kind:'flow',resource:credit,amount:10,productionLane:'product'}]}],
    tags:[{id:'clock',name:'Clock'}],
    ...(own&&{inits:[{id:init,name:'Test',description:'',defaultAreas:[area]}],areas:[{id:area,initId:init,name:'Central',description:'',defaultSpots:[]}],
      enhancements:[{id:enhancement,name:'Boost',description:'',effects:[],autoApply:true,attachment:{kind:'init',initId:init},
        affectorPackIds:['alpha:affectorpack:boost']}],
      affectorPacks:[{id:'alpha:affectorpack:boost',entries:[{id:'rate',effects:[],
        zoneModifiers:[{target:{kind:'tag',tag:scannerTag},category:'mul',value:1.1}]}]}]}),
  };
  const raw=jsonArchiveEntry('content.json',definition);
  const archive=await writeZipArchive({entries:[raw,jsonArchiveEntry('datapack.json',{
    formatVersion:2,definitions:[raw.path],modName,name:modName,version:'1',dependencies:own?['base']:['base','alpha'],
    order:declarationOrder(definition),
  })]});
  const packed=await parsePackWithProject(await openZipPackSource(archive));
  return {packed,raw,archive};
}
it('binds same-local-name tags by actual owner, and owned overrides never alter author bytes',async()=>{
  const dbg=vi.spyOn(console,'debug').mockImplementation(()=>{});
  const first=await packageSource('alpha');
  const second=await packageSource('beta');
  const game=new GameInstance();
  try{
    game.init([defaultDatapack,first.packed.parsed.datapack,second.packed.parsed.datapack]);
    const baseSpot=defaultDatapack.spots.find(row=>row.tags.length)!;
    expect(game.registry.effectiveSpotTags(baseSpot.id).map(tag=>tag[0].split(':')[0])).toEqual(
      baseSpot.tags.map(tag=>tag[0].includes(':')?tag[0].split(':')[0]:'base'));
    expect(game.registry.effectiveSpotTags(outgoing)).toEqual([['alpha:clock']]);
    expect(game.registry.effectiveSpotTags(unrelated)).toEqual([['beta:clock']]);
    expect(game.inits.startNewGame(init)).toBe(true);
    const rate=(id:string)=>{
      game.mutations.setSpotLevel(outgoing, id===outgoing?1:0);
      game.mutations.setSpotLevel(unrelated, id===unrelated?1:0);
      const tick=game.tick();
      if(tick.status!=='committed') throw new Error('Frame refuted');
      return tick.result.productions.find(row=>row.resource===credit)?.amount;
    };
    expect(rate(outgoing)).toBe(10);
    expect(rate(unrelated)).toBe(10);
    expect(game.enhancements.purchaseEnhancement(enhancement).status).toBe('committed');
    expect(rate(outgoing)).toBe(11);
    expect(rate(unrelated)).toBe(10);
    expect(game.spotService.removeSpotTag(outgoing,['alpha:clock'])).toBe(true);
    expect(game.registry.effectiveSpotTags(outgoing,game.state.spotTagOverrides)).toEqual([]);
    expect(rate(outgoing)).toBe(10);
    expect(game.spotService.addSpotTag(outgoing,['alpha:clock'])).toBe(true);
    expect(rate(outgoing)).toBe(11);
    const recovered=await parsePackWithProject(await openZipPackSource(first.archive));
    expect(recovered.project.definitions.find(row=>row.key===outgoing)).toMatchObject({
      source:{path:'content.json',documentPointer:'/spots/0'},value:{tags:[['clock']]},
    });
    expect(recovered.project.files.find(file=>file.path===first.raw.path)?.raw?.spots)
      .toEqual(JSON.parse(String(first.raw.content)).spots);
  }finally{game.dispose();dbg.mockRestore();}
});
