import { spawnSync } from 'node:child_process';
import { mkdtemp,readFile,readdir,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect,it } from 'vitest';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';

it('0575 export produces stable Base carriers and refuses an existing arbitrary destination',async()=>{
  const parent=await mkdtemp(join(tmpdir(),'ac-base-deterministic-'));
  const run=(...args:string[])=>spawnSync(process.execPath,args,{encoding:'utf8',timeout:15000,
    env:{...process.env,NODE_NO_WARNINGS:'1',NODE_ENV:'test'}});
  async function inventory(folder:string,parent=''):Promise<Array<readonly [string,Buffer]>>{
    const files=[];
    for(const item of await readdir(join(folder,parent),{withFileTypes:true})){
      const name=parent+item.name;
      if(item.isDirectory()) files.push(...await inventory(folder,name+'/'));
      else files.push([name,await readFile(join(folder,name))] as const);
    }
    return files.sort(([a],[b])=>a.localeCompare(b,'en'));
  }
  try{
    for(const script of ['scripts/sync-base-datapack-bundle.mjs','scripts/export-base-datapack.mjs']){
      const result=run(script,'--check');
      expect(result.status,result.stderr).toBe(0);
    }
    const a=join(parent,'export-a'),b=join(parent,'export-b');
    for(const child of [a,b]){
      const result=run('scripts/export-base-datapack.mjs',child);
      expect(result.status,result.stderr).toBe(0);
    }
    expect(await inventory(a)).toEqual(await inventory(b));
    const manuscript=join(a,'unmanaged.md');
    await writeFile(manuscript,'author notes');
    const result=run('scripts/export-base-datapack.mjs',a);
    expect(result.status,result.stderr).toBe(1);
    expect(await readFile(manuscript,'utf8')).toBe('author notes');
  }finally{await rm(parent,{recursive:true,force:true});}
},50000);

it('0575 canonical developer scanner uses its intended current named tagged effect, not inert legacy keys',async()=>{
  const parsed=await parsePackFromZipBuffer(await readFile('datapack-dev/addition-test-0.1.0.zip'));
  const content=parsed.datapack;
  const named='addition-test:enhancement:scanner-calibration';
  const scanner='addition-test:spot:scanner';
  const local='addition-test:init:observatory';
  const control='addition-test:spot:control';
  const original=content.spots.find(row=>row.id===scanner)!;
  content.spots.push({...structuredClone(original),id:control,name:'Untagged control',tags:[]});
  const game=new GameInstance();
  const credit='base:resource:credit';
  try{
    game.init([defaultDatapack,content]);
    game.mutations.setResource('base:resource:pyroxene',1);
    const quote=game.inits.quotePurchase(local);
    if(quote.status!=='ready') throw new Error('Cannot settle developer turn: '+quote.reason);
    expect(game.inits.purchaseInit({accepted:quote.terms}).status).toBe('committed');
    expect(game.inits.startNewGame(local)).toBe(true);
    const rate=(id:string)=>{
      for(const key of Object.keys(game.state.spotLevels)) game.mutations.setSpotLevel(key,0);
      // Lv5 yields 10 before rounding; one unrelated startup Trigger may also issue +25.
      game.mutations.setSpotLevel(id,5);
      const settled=game.tick();
      if(settled.status!=='committed') throw new Error('Scanner frame did not commit');
      return settled.result.productions.find(row=>row.resource===credit)?.amount ?? 0;
    };
    const beforeScanner=rate(scanner);
    const beforeControl=rate(control);
    expect(beforeScanner).toBeGreaterThan(0);
    expect(beforeControl).toBe(beforeScanner);
    game.mutations.setResource(credit,100);
    game.visibilityEngine.recomputeAll(game.state);
    expect(game.enhancements.purchaseEnhancement(named).status).toBe('committed');
    expect(rate(scanner)).toBeCloseTo(beforeScanner*1.1,8);
    expect(rate(control)).toBe(beforeControl);
    expect(game.enhancements.removeEnhancement(named)).toBe(true);
    expect(rate(scanner)).toBe(beforeScanner);
  }finally{game.dispose();}
});
