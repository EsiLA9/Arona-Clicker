import { entityFilePath } from '../../src/data-services/datapack/entity-file-layout';
import { builtinPictureAssets } from '../../src/arona-clicker/content/builtin-pictures';
import { declarationKey } from '../../src/data-services/datapack/declarations';
import { spawnSync } from 'node:child_process';
import { cp,lstat,mkdir,mkdtemp,readFile,readdir,realpath,rename,rm,symlink,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect,it } from 'vitest';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { parsePackManifest } from '../../src/data-services/datapack/manifest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';

const exportScript='scripts/export-base-datapack.mjs';
const bundleScript='scripts/sync-base-datapack-bundle.mjs';
const run=(args:string[],options:{cwd?:string;preload?:string}={})=>spawnSync(
  process.execPath,[...(options.preload?['--import',pathToFileURL(options.preload).href]:[]),...args],
  {encoding:'utf8',timeout:20000,cwd:options.cwd,env:{...process.env,NODE_NO_WARNINGS:'1',NODE_ENV:'test'}});
const ok=(result:ReturnType<typeof run>)=>expect(result.status,result.stderr).toBe(0);
const reject=(result:ReturnType<typeof run>,error:RegExp)=>{
  expect(result.status,result.stderr).toBe(1);
  expect(result.stderr).toMatch(error);
};

async function inventory(folder:string,parent=''):Promise<Array<readonly [string,Buffer]>>{
  const files=[];
  for(const item of await readdir(join(folder,parent),{withFileTypes:true})){
    const name=parent+item.name;
    if(item.isDirectory()) files.push(...await inventory(folder,name+'/'));
    else files.push([name,await readFile(join(folder,name))] as const);
  }
  return files.sort(([a],[b])=>a.localeCompare(b,'en'));
}

async function exportedContent(folder:string){
  const files=await inventory(folder);
  const manifest=JSON.parse(files.find(([path])=>path==='datapack.json')![1].toString());
  expect(parsePackManifest(manifest).exportedAt).toBe(manifest.exportedAt);
  expect(()=>parsePackManifest({...manifest,exportedAt:'invalid'})).toThrow(/exportedAt/);
  expect(new Date(manifest.exportedAt).toISOString()).toBe(manifest.exportedAt);
  expect(manifest.version).toBe(defaultDatapack.version);
  delete manifest.exportedAt;
  return files.map(([path,bytes])=>[path,path==='datapack.json'?manifest:bytes]);
}

// POSIX tmpdir itself may contain a real link (e.g. macOS /var). Fixtures for
// positive POSIX cases use an actual directory; Windows exercises untouched TEMP/TMP.
const scratch=async()=>mkdtemp(join(process.platform==='win32'?tmpdir():await realpath(tmpdir()),'ac-base-export-'));
const junctionOrLink=process.platform==='win32'?'junction':'dir';

it('0575 export produces stable Base carriers and refuses all existing explicit destinations',async()=>{
  const parent=await scratch();
  try {
    for(const script of [bundleScript,exportScript]) ok(run([script,'--check']));
    const a=join(parent,'export-a'),b=join(parent,'export-b');
    for(const child of [a,b]) ok(run([exportScript,child]));
    const stamp=async(folder:string)=>JSON.parse(await readFile(join(folder,'datapack.json'),'utf8')).exportedAt;
    expect(await stamp(a)).not.toBe(await stamp(b));
    expect(await exportedContent(a)).toEqual(await exportedContent(b));
    const empty=join(parent,'empty');
    await mkdir(empty);
    for(const target of [a,empty]) reject(run([exportScript,target]),/必须是新目录/);
    expect(await readdir(empty)).toEqual([]);
    const manuscript=join(a,'unmanaged.md');
    await writeFile(manuscript,'author notes');
    reject(run([exportScript,a]),/必须是新目录/);
    expect(await readFile(manuscript,'utf8')).toBe('author notes');
  }finally{await rm(parent,{recursive:true,force:true});}
},100000);

it.runIf(process.platform==='win32')('X1 Windows default TEMP/TMP and a different spelling of the same parent export identical packs',async()=>{
  const parent=await scratch();
  try{
    const original=join(parent,'Mixed-Case'),alias=join(parent,'mIXED-cASE');
    await mkdir(original);
    // Establish the OS behavior first rather than relying on JavaScript case folding.
    const expected=await lstat(original,{bigint:true});
    try{
      const alternate=await lstat(alias,{bigint:true});
      expect([alternate.dev,alternate.ino]).toEqual([expected.dev,expected.ino]);
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT') throw error;
      // Windows can opt individual directories into case sensitivity.
      await mkdir(alias);
      const distinct=await lstat(alias,{bigint:true});
      expect([distinct.dev,distinct.ino]).not.toEqual([expected.dev,expected.ino]);
    }
    const a=join(original,'a'),b=join(alias,'b'),c=join(await realpath(original),'c');
    for(const child of [a,b,c]) ok(run([exportScript,child]));
    expect(await exportedContent(a)).toEqual(await exportedContent(b));
    expect(await exportedContent(b)).toEqual(await exportedContent(c));
  }finally{await rm(parent,{recursive:true,force:true});}
},60000);

it('X1 refuses actual redirection at the destination, parent and grandparent, without touching the linked directory',async()=>{
  const parent=await scratch();
  try{
    const actual=join(parent,'actual'),redirect=join(parent,'redirect');
    await mkdir(join(actual,'middle'),{recursive:true});
    await writeFile(join(actual,'keep.txt'),'not generated');
    await symlink(actual,redirect,junctionOrLink);
    expect((await lstat(redirect)).isSymbolicLink()).toBe(true);
    for(const target of [redirect,join(redirect,'missing'),join(redirect,'middle','missing')]){
      reject(run([exportScript,target]),/链接或重定向/);
    }
    expect((await inventory(actual)).map(([name,bytes])=>[name,bytes.toString()])).toEqual([['keep.txt','not generated']]);
    await expect(lstat(join(actual,'missing'))).rejects.toMatchObject({code:'ENOENT'});
    await expect(lstat(join(actual,'middle','missing'))).rejects.toMatchObject({code:'ENOENT'});
  }finally{await rm(parent,{recursive:true,force:true});}
},60000);

it('X1 restricts actual source directories, not text prefixes; interrupted explicit export remains unwritten',async()=>{
  const parent=await scratch();
  try{
    await withManagedFixture(async cwd=>{
      await mkdir(join(cwd,'tests'));
      for(const folder of ['src','scripts','tests']) {
        const target=join(cwd,folder,'x1-no-export');
        reject(run([exportScript,target],{cwd}),/源码之外/);
        await expect(lstat(target)).rejects.toMatchObject({code:'ENOENT'});
      }
      const managed=join(cwd,'datapack','base@'+defaultDatapack.version);
      const before=await inventory(managed);
      reject(run([exportScript,managed],{cwd}),/必须是新目录/);
      expect(await inventory(managed)).toEqual(before);
    });
    const target=join(parent,'src-lookalike');
    const marker=target+'.base-publishing';
    await writeFile(marker,'previous interrupted publication');
    reject(run([exportScript,target]),/尚未清理/);
    expect(await readFile(marker,'utf8')).toBe('previous interrupted publication');
    await expect(lstat(target)).rejects.toMatchObject({code:'ENOENT'});
  }finally{await rm(parent,{recursive:true,force:true});}
},70000);

async function withManagedFixture(fn:(cwd:string)=>Promise<void>){
  const parent=resolve('.test-artifacts');
  await mkdir(parent,{recursive:true});
  const cwd=await mkdtemp(join(await realpath(parent),'managed-base-'));
  try{
    for(const key of ['src','scripts','datapack']) await cp(key,join(cwd,key),{recursive:true});
    await fn(cwd); // Node dependency resolution still sees the repository's installed modules above the fixture.
  }finally{await rm(cwd,{recursive:true,force:true});}
}

it('X1 managed outputs reject unexpected directories and stored interruption records on read and write',async()=>{
  await withManagedFixture(async cwd=>{
    const bundled=join(cwd,'src/arona-clicker/content/base-pack');
    const extra=join(bundled,'my-author-files');
    await mkdir(extra);
    reject(run([bundleScript,'--write'],{cwd}),/未管理或陈旧/);
    expect(await readdir(extra)).toEqual([]);
    await rm(extra,{recursive:true,force:true});
    const marker=bundled+'.base-publishing';
    await writeFile(marker,'staged .ac-base-stage-interrupted\n');
    for(const args of [[bundleScript],[bundleScript,'--check'],[bundleScript,'--write']]){
      reject(run(args,{cwd}),/不完整|尚未清理/);
      expect(await readFile(marker,'utf8')).toBe('staged .ac-base-stage-interrupted\n');
    }
  });
},100000);

it('X1 injected managed rename failure restores exact old bytes, removes own work files, and allows retry',async()=>{
  await withManagedFixture(async cwd=>{
    const bundle=join(cwd,'src/arona-clicker/content/base-pack');
    const manifest=join(bundle,'content.json');
    await writeFile(manifest,'simulated previously generated bytes awaiting update');
    const before=await inventory(bundle);
    const preload=join(cwd,'rename-fault.mjs');
    await writeFile(preload,[
      "import fs from 'node:fs/promises'; import path from 'node:path';",
      "import { syncBuiltinESMExports } from 'node:module';",
      "const rename=fs.rename;",
      "fs.rename=async (from,to)=>{",
      "  if(path.basename(from).startsWith('.ac-base-stage-') && path.basename(to)==='base-pack') {",
      "    await fs.access(to+'.base-previous'); await fs.access(to+'.base-publishing');",
      "    throw new Error('TEST: staged install failed after old directory moved');",
      "  }",
      "  return rename(from,to);",
      "}; syncBuiltinESMExports();",
    ].join('\n'));
    reject(run([bundleScript,'--write'],{cwd,preload}),/TEST: staged install failed after old directory moved/);
    expect(await inventory(bundle)).toEqual(before);
    expect((await readdir(join(cwd,'src/arona-clicker/content'))).filter(
      name=>name.startsWith('.ac-base-stage-')||/\.base-(previous|publishing)$/.test(name))).toEqual([]);
    ok(run([bundleScript,'--write'],{cwd}));
    ok(run([bundleScript,'--check'],{cwd}));
    ok(run([exportScript],{cwd}));
    ok(run([exportScript,'--check'],{cwd}));
  });
},110000);

it.runIf(process.platform==='linux')('X1 POSIX does not conflate distinct sibling case spellings',async()=>{
  await withManagedFixture(async cwd=>{
    const caseSibling=join(cwd,'SRC');
    await mkdir(caseSibling);
    const restricted=await lstat(join(cwd,'src'),{bigint:true});
    const other=await lstat(caseSibling,{bigint:true});
    expect([other.dev,other.ino]).not.toEqual([restricted.dev,restricted.ino]);
    const allowed=join(caseSibling,'export');
    ok(run([exportScript,allowed],{cwd}));
    expect(await exportedContent(allowed)).toEqual(await exportedContent(join(cwd,'datapack','base@'+defaultDatapack.version)));
    reject(run([exportScript,join(cwd,'src','forbidden')],{cwd}),/源码之外/);
  });
},50000);

it('X1 checked replacement keeps files added while preparing and retains recovery data when rollback is blocked',async()=>{
  await withManagedFixture(async cwd=>{
    const bundle=join(cwd,'src/arona-clicker/content/base-pack');
    const manuscript=join(bundle,'author-notes.txt');
    const before='old managed bytes';
    await writeFile(join(bundle,'content.json'),before);
    const preload=join(cwd,'interrupt-at-publish.mjs');
    const imports=[
      "import fs from 'node:fs/promises';",
      "import path from 'node:path';",
      "import { syncBuiltinESMExports } from 'node:module';",
    ];
    await writeFile(preload,[...imports,
      "const open=fs.open;",
      "fs.open=async (file,...args)=>{",
      "  if(String(file).endsWith(path.sep+'base-pack.base-publishing')) {",
      "    const participant=path.join(path.dirname(file),'base-pack','author-notes.txt');",
      "    await fs.writeFile(participant,'authored while staging');",
      "  }",
      "  return open(file,...args);",
      "}; syncBuiltinESMExports();",
    ].join('\n'));
    reject(run([bundleScript,'--write'],{cwd,preload}),/未管理或陈旧/);
    expect(await readFile(manuscript,'utf8')).toBe('authored while staging');
    expect(await readFile(join(bundle,'content.json'),'utf8')).toBe(before);
    await rm(manuscript);
    await expect(lstat(bundle+'.base-publishing')).rejects.toMatchObject({code:'ENOENT'});

    await writeFile(preload,[...imports,
      "const rename=fs.rename;",
      "fs.rename=async (from,to)=>{",
      "  if(path.basename(from).startsWith('.ac-base-stage-')&&path.basename(to)==='base-pack') {",
      "    await fs.access(to+'.base-previous');",
      "    await fs.mkdir(to);",
      "    await fs.writeFile(path.join(to,'author-notes.txt'),'authored after old directory moved');",
      "    throw new Error('TEST: another directory now occupies the output');",
      "  }",
      "  return rename(from,to);",
      "}; syncBuiltinESMExports();",
    ].join('\n'));
    reject(run([bundleScript,'--write'],{cwd,preload}),/未能安全回滚/);
    expect(await readFile(manuscript,'utf8')).toBe('authored after old directory moved');
    expect(await readFile(join(bundle+'.base-previous','content.json'),'utf8')).toBe(before);
    const marker=await readFile(bundle+'.base-publishing','utf8');
    expect(marker).toMatch(/^staged \.ac-base-stage-[^\r\n]+\n$/);
    const stage=join(cwd,'src/arona-clicker/content',marker.trim().slice('staged '.length));
    expect(await readFile(join(stage,'content.json'),'utf8')).not.toBe(before);
    reject(run([bundleScript,'--check'],{cwd}),/尚未清理/);
    expect(await readFile(manuscript,'utf8')).toBe('authored after old directory moved');
  });
},90000);

it('X1 rejects a linked Base image source',async(ctx)=>{
  await withManagedFixture(async cwd=>{
    const sourcePath=join(cwd,'src/data/Hoshino.png');
    const realImage=join(cwd,'unmanaged-Hoshino.png');
    await rename(sourcePath,realImage);
    try {
      await symlink(realImage,sourcePath,'file');
    } catch (error) {
      if(process.platform!=='win32'||!['EPERM','EACCES'].includes((error as NodeJS.ErrnoException).code??'')) throw error;
      console.warn('X1: real Windows file symlinks require Developer Mode or SeCreateSymbolicLinkPrivilege.');
      ctx.skip();
    }
    expect((await lstat(sourcePath)).isSymbolicLink()).toBe(true);
    reject(run([exportScript,'--check'],{cwd}),/Base 图片原件.*链接或重定向/);
    expect(await readFile(realImage)).toEqual(await readFile('src/data/Hoshino.png'));
  });
},60000);

it('X1 rejects a redirected source directory independently of file link permissions',async()=>{
  await withManagedFixture(async cwd=>{
    const sourceDir=join(cwd,'src/data'),realDir=join(cwd,'outside-image-source');
    await rename(sourceDir,realDir);
    await symlink(realDir,sourceDir,junctionOrLink);
    reject(run([exportScript,'--check'],{cwd}),/Base 图片原件.*链接或重定向/);
    expect(await readFile(join(realDir,'Hoshino.png'))).toEqual(await readFile('src/data/Hoshino.png'));
  });
},60000);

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


it('distributes Base across one unique file per declaration and keeps both same-tail Hoshino pictures',async()=>{
  const root='datapack/base@'+defaultDatapack.version;
  const files=await inventory(root);
  const byFile=new Map(files);
  const manifest=JSON.parse(byFile.get('datapack.json')!.toString());
  let count=0;
  for(const path of manifest.definitions){
    const fragment=JSON.parse(byFile.get(path)!.toString());
    expect(Object.keys(fragment)).toHaveLength(1);
    const [table,value]=Object.entries(fragment)[0];
    if(Array.isArray(value)){
      expect(value).toHaveLength(1);
      const id=declarationKey(table,value[0])!;
      expect(path).toBe(entityFilePath(table as import('../../src/data-services/datapack/fragment-parser').DatapackListField,id));
      count++;
    }else expect(path.startsWith('config/')).toBe(true);
  }
  expect(count).toBe(Object.values(defaultDatapack).reduce((sum,n)=>sum+(Array.isArray(n)?n.length:0),0));
  for(const {picture,packagePath} of builtinPictureAssets) {
    const [declaration]=JSON.parse(byFile.get(entityFilePath('pics',picture.id))!.toString()).pics;
    expect(declaration).toMatchObject({id:picture.id,src:'zip:'+packagePath});
    expect(Boolean(declaration.tintable)).toBe(Boolean(picture.tintable));
    expect(byFile.get(packagePath)?.toString('utf8')).toBe(picture.svg);
  }
  for(const kind of ['avatar','background']){
    const id='base:'+kind+'(pic):hoshino';
    const pic=JSON.parse(byFile.get(entityFilePath('pics',id))!.toString()).pics[0];
    expect(pic.id).toBe(id);
    expect(byFile.has(pic.src.slice(4))).toBe(true);
  }
});
