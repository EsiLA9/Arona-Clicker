import { createServer } from 'vite';
import { realpath } from 'node:fs';
import { lstat,mkdir,mkdtemp,open,readdir,rename as moveDirectory,rm,writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../',import.meta.url));
const cmp = (a,b)=>a<b?-1:a>b?1:0;
const json = value => Buffer.from(JSON.stringify(value,null,2)+'\n');
const physicalPath = promisify(realpath.native);
const managedPlans = new WeakSet();
const exists = async file => {
  try {return await lstat(file,{bigint:true});}
  catch(error){if(error.code!=='ENOENT') throw error;}
};
const sameEntry = (a,b)=>Boolean(a&&b&&a.ino!==0n&&a.dev===b.dev&&a.ino===b.ino);

/** lstat each entry before resolving it. Windows spelling is not filesystem identity. */
async function inspectEntry(requested,kind,parent,allowAbsent=false) {
  const stat=await exists(requested);
  if(!stat&&allowAbsent) return undefined;
  const invalid=(reason,cause)=>new Error('Base 路径'+reason+'：'+requested,cause?{cause}:undefined);
  if(stat?.isSymbolicLink()) throw invalid('含链接或重定向');
  if(!stat||!(kind==='directory'?stat.isDirectory():kind==='file'?stat.isFile():stat.isDirectory()||stat.isFile())){
    throw invalid(kind==='file'?'不是实际文件':'不是实际目录或普通文件');
  }
  let resolved;
  try {resolved=await physicalPath(requested);}
  catch(error){throw invalid('无法确认实际位置',error);}
  const actual=await exists(resolved);
  const canonicalParent=path.dirname(resolved);
  const spellingChanged=path.basename(requested)!==path.basename(resolved);
  if(!sameEntry(stat,actual)||actual.isSymbolicLink()
    ||(parent&&!sameEntry(parent,await exists(canonicalParent)))
    ||(parent&&spellingChanged&&(await readdir(canonicalParent)).includes(path.basename(requested)))) {
    // A different named, actual directory entry was redirected. A case alias
    // on Windows instead addresses the same named entry, as proved above.
    throw invalid('含链接或重定向，或对象身份已变化');
  }
  return {path:resolved,stat:actual};
}

async function inspectDirectory(requested,{allowAbsent=false}={}) {
  const full=path.resolve(requested);
  const root=path.parse(full).root;
  const segments=full.slice(root.length).split(path.sep).filter(Boolean);
  let entry=await inspectEntry(root,'directory');
  const chain=[entry.stat];
  for(let index=0;index<segments.length;index++){
    entry=await inspectEntry(path.join(entry.path,segments[index]),'directory',entry.stat,
      allowAbsent&&index===segments.length-1);
    if(!entry) return undefined;
    chain.push(entry.stat);
  }
  return {...entry,chain};
}

async function readVerifiedFile(entry) {
  const handle=await open(entry.path,'r');
  try{
    if(!sameEntry(entry.stat,await handle.stat({bigint:true}))) throw new Error('Base 文件身份已变化：'+entry.path);
    return await handle.readFile();
  }finally{await handle.close();}
}

function createManagedPlan(relative,files) {
  const plan=Object.freeze({path:path.join(repo,relative),files});
  managedPlans.add(plan);
  return plan;
}

/** Generate both carriers from one source and one declaration order computation before writing anything. */
export async function prepareBaseExports() {
  const managedRoot=await inspectDirectory(repo);
  const pictureRoot=await inspectDirectory(path.join(repo,'src/data')).catch(error=>{
    throw new Error('Base 图片原件目录校验失败：'+error.message,{cause:error});
  });
  const server=await createServer({ root:managedRoot.path,configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom' });
  try {
    const {baseDatapackSource:source,baseDatapackExportAssets:assets}=await server.ssrLoadModule('/src/arona-clicker/content/base-datapack-source.ts');
    const {declarationOrder}=await server.ssrLoadModule('/src/data-services/datapack/declarations.ts');
    const {planEntityFragments}=await server.ssrLoadModule('/src/data-services/datapack/entity-file-layout.ts');
    const {normalizeArchivePath}=await server.ssrLoadModule('/src/data-services/archive/archive-writer.ts');
    const {FolderPackSource}=await server.ssrLoadModule('/src/data-services/datapack/source.ts');
    const {parsePackWithProject}=await server.ssrLoadModule('/src/data-services/datapack/pack-parser.ts');
    const {buildContent}=await server.ssrLoadModule('/src/data-services/datapack/content-build.ts');
    const {stableSerialize}=await server.ssrLoadModule('/src/engine/core/anonymous-id.ts');
    if (!source?.stories?.length || !/^[a-z0-9.-]+$/i.test(source.version)
      || source.stories.some(story=>!Array.isArray(story.nodes)||Object.hasOwn(story,'stages')||story.nodes.some(node=>Object.hasOwn(node,'stageId'))||Object.hasOwn(story,'talklets'))) {
      throw new Error('Base 源必须使用当前 Story 合同，并提供非空剧情。');
    }
    const order=declarationOrder(source);
    const identity={modName:'base',name:source.name,version:source.version,author:'AronaClicker',dependencies:[],exportedAt:new Date().toISOString()};
    const bundledContent=JSON.parse(JSON.stringify({...source,modName:'base'}));
    const distributable=JSON.parse(JSON.stringify(source));
    delete distributable.modName;
    const pictureMap=new Map();
    const pictures=new Map();
    const folded=new Set();
    for(const asset of assets){
      if(pictureMap.has(asset.sourceUrl)) throw new Error('Base 图片来源重复：'+asset.sourceUrl);
      const target=normalizeArchivePath(asset.packagePath);
      if (!target.startsWith('images/') || folded.has(target.toLowerCase())) throw new Error('Base 图片发行路径无效或重复：'+target);
      folded.add(target.toLowerCase());
      pictureMap.set(asset.sourceUrl,'zip:'+target);
      if(typeof asset.sourceSvg==='string') {
        pictures.set(target,Buffer.from(asset.sourceSvg,'utf8'));
        continue;
      }
      const relative=normalizeArchivePath(asset.sourcePath);
      if(!relative.startsWith('src/data/')) throw new Error('Base 图片原件越界：'+relative);
      const absolute=path.resolve(repo,relative);
      let picture;
      try{
        const directory=await inspectDirectory(path.dirname(absolute));
        if(!directory.chain.some(entry=>sameEntry(entry,pictureRoot.stat))) throw new Error('不在 src/data 的实际目录下');
        picture=await inspectEntry(path.join(directory.path,path.basename(absolute)),'file',directory.stat);
      }catch(error){throw new Error('Base 图片原件 '+relative+'：'+error.message,{cause:error});}
      pictures.set(target,await readVerifiedFile(picture));
    }
    for(const pic of distributable.pics??[]){
      const src=pictureMap.get(pic.src);
      if(src) pic.src=src;
      else if(pic.src.startsWith('/src/')) throw new Error('Base 图片缺少明确的发行映射：'+pic.src);
    }
    const fragments=new Map(planEntityFragments(distributable).map(({path,value})=>[path,json(value)]));
    for(const file of fragments.keys()) {
      if(folded.has(file.toLowerCase())) throw new Error('Conflicting Base asset and declaration path: '+file);
    }
    const bundled=new Map([
      ['datapack.json',json({...identity,formatVersion:2,definitions:['content.json'],order})],
      ['content.json',json(bundledContent)],
    ]);
    const distributed=new Map([
      ['datapack.json',json({formatVersion:2,definitions:[...fragments.keys()],order,...identity})],
      ...fragments,...pictures,
    ]);
    async function verify(files) {
      const {parsed,project}=await parsePackWithProject(new FolderPackSource(
        [...files].map(([path,bytes])=>({path,read:async()=>new Uint8Array(bytes)})),true));
      const record={...parsed,id:'base@'+source.version,sourceKind:'bundle',importedAt:0};
      const checked=buildContent([{record,project}],'check');
      if(checked.kind==='blocked') throw new Error('Base 严格构建拒绝：\n'+checked.report.problems.join('\n'));
      return parsed.datapack;
    }
    const bundledInput=await verify(bundled);
    const distributedInput=await verify(distributed);
    for(const pic of bundledInput.pics??[]) pic.src=pictureMap.get(pic.src)??pic.src;
    if (stableSerialize(bundledInput)!==stableSerialize(distributedInput)) {
      throw new Error('Base 分片和内置内容的有效声明不一致；除了已审定的图片路径，不应改变内容。');
    }
    return {
      stories:source.stories.length,
      bundled:createManagedPlan('src/arona-clicker/content/base-pack',bundled),
      distributed:createManagedPlan('datapack/base@'+source.version,distributed),
    };
  } finally { await server.close(); }
}

async function resolveOutput(target) {
  const requested=path.resolve(target);
  const parent=await inspectDirectory(path.dirname(requested));
  const location=path.join(parent.path,path.basename(requested));
  const entry=await inspectEntry(location,'directory',parent.stat,true);
  return {requested,parent,entry,location:entry?.path??location};
}

const markersFor = location=>({backup:location+'.base-previous',journal:location+'.base-publishing'});

async function assertNoPendingPublication({backup,journal}) {
  if(await exists(backup)||await exists(journal)){
    throw new Error('上次 Base 生成尚未清理；请核对原目录、.base-previous 和 .base-publishing：'+journal);
  }
}

async function inspectOutputTree(entry,files) {
  const expectedDirectories=new Set();
  for(const file of files.keys()){
    const parts=file.split('/');
    for(let index=1;index<parts.length;index++) expectedDirectories.add(parts.slice(0,index).join('/'));
  }
  const all=new Map();
  const extra=[];
  async function walk(directory,prefix) {
    for(const name of await readdir(directory.path)){
      const file=prefix+name;
      const child=await inspectEntry(path.join(directory.path,name),'entry',directory.stat);
      if(child.stat.isDirectory()){
        if(expectedDirectories.has(file)) await walk(child,file+'/');
        else extra.push(file+'/');
      }else if(files.has(file)){
        all.set(file,await readVerifiedFile(child));
      }else extra.push(file);
    }
  }
  if(entry) await walk(entry,'');
  return {
    all, created:!entry,
    extra:extra.sort(cmp),
    changed:[...files].filter(([file,bytes])=>!all.get(file)?.equals(bytes)).map(([file])=>file).sort(cmp),
  };
}

export async function inspectBaseOutput(target,files) {
  const destination=await resolveOutput(target);
  await assertNoPendingPublication(markersFor(destination.location));
  const {all,created,extra,changed}=await inspectOutputTree(destination.entry,files);
  // Read-only checks compare the exact bytes expected at the recorded export time.
  const file='datapack.json';
  if(changed.includes(file)&&all.has(file)){
    let stamp;
    try {stamp=JSON.parse(all.get(file)).exportedAt;} catch { /* Report malformed bytes as changed. */ }
    if(typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))&&new Date(stamp).toISOString()===stamp
      &&all.get(file).equals(json({...JSON.parse(files.get(file)),exportedAt:stamp}))){
      changed.splice(changed.indexOf(file),1);
    }
  }
  return {created,extra,changed};
}

async function assertExplicitDestination(destination) {
  const project=await inspectDirectory(repo);
  if(destination.parent.chain.some(item=>sameEntry(item,project.stat))){
    for(const area of ['src','scripts','tests']){
      const restricted=await inspectDirectory(path.join(project.path,area),{allowAbsent:true});
      if(restricted&&destination.parent.chain.some(item=>sameEntry(item,restricted.stat))){
        throw new Error('请使用源码之外的新导出目录。');
      }
    }
  }
  if(destination.entry) throw new Error('输出目录必须是新目录：'+destination.requested);
}

function assertOnlyManagedFiles(extra) {
  if(extra.length) throw new Error('为保护现有文件，拒绝替换含未管理或陈旧分片的目录：'+extra.join('、'));
}

async function assertSameDirectory(location,expected) {
  const current=await inspectDirectory(location);
  if(current.chain.length!==expected.chain.length
    ||!current.chain.every((item,index)=>sameEntry(item,expected.chain[index]))){
    throw new Error('Base 输出父目录身份已变化：'+location);
  }
}

// Windows file watchers can briefly hold a newly written directory open.
async function rename(from,to){
  for(let attempt=0;;attempt++){
    try {return await moveDirectory(from,to);}
    catch(error){
      if(process.platform!=='win32'||error.code!=='EPERM'||attempt>=5) throw error;
      await delay(50*2**attempt);
      if(await exists(to)) throw error;
    }
  }
}

/** Only plans returned by prepareBaseExports name replaceable managed directories. */
export async function publishBaseOutput(plan,{output}={}) {
  if(!managedPlans.has(plan)) throw new Error('Base 发布需要当前的内置或分发产物计划。');
  const {files}=plan;
  const destination=await resolveOutput(output??plan.path);
  if(output!==undefined) await assertExplicitDestination(destination);
  const {entry:previous,location,parent,requested}=destination;
  const markers=markersFor(location);
  const {backup,journal}=markers;
  await assertNoPendingPublication(markers);
  const info=await inspectOutputTree(previous,files);
  assertOnlyManagedFiles(info.extra);
  if(!info.changed.length) return false;

  // Both destination and working files stay under the same verified parent.
  // Recheck at the rename boundary; this is not a cross-process filesystem lock.
  const recheckParent=async()=>{
    await assertSameDirectory(path.dirname(requested),parent);
    if(path.dirname(requested)!==parent.path) await assertSameDirectory(parent.path,parent);
  };
  const requireOwned=async(file,entry,kind)=>{
    const current=await inspectEntry(file,kind,parent.stat);
    if(!sameEntry(current.stat,entry)) throw new Error('Base 发布工作文件身份已变化：'+file);
  };
  await recheckParent();
  const stage=await mkdtemp(path.join(parent.path,'.ac-base-stage-'));
  const stageEntry=await inspectEntry(stage,'directory',parent.stat);
  let marker,oldMoved=false,nextMoved=false,oldMoveAttempted=false;
  try{
    for(const [file,bytes] of files){
      const location=path.join(stage,file);
      await mkdir(path.dirname(location),{recursive:true});
      await writeFile(location,bytes,{flag:'wx'});
    }
    await recheckParent();
    await assertNoPendingPublication(markers);
    const handle=await open(journal,'wx');
    try{
      marker=await handle.stat({bigint:true});
      await handle.writeFile('staged '+path.basename(stage)+'\n');
    }finally{await handle.close();}

    await recheckParent();
    const current=await inspectEntry(location,'directory',parent.stat,true);
    if(previous?!sameEntry(previous.stat,current?.stat):current){
      throw new Error('Base 输出目录身份已变化，未发布：'+requested);
    }
    if(current){
      const latest=await inspectOutputTree(current,files);
      assertOnlyManagedFiles(latest.extra);
      if(latest.all.size!==info.all.size||[...info.all].some(([file,bytes])=>!latest.all.get(file)?.equals(bytes))){
        throw new Error('Base 输出内容已变化，未发布：'+requested);
      }
    }
    await requireOwned(stage,stageEntry.stat,'directory');
    await requireOwned(journal,marker,'file');
    if(await exists(backup)) throw new Error('Base 发布备份已存在，未发布：'+backup);
    // A timestamp-only export need not move a directory held open by a reader.
    if(previous&&info.changed.length===1&&info.changed[0]==='datapack.json'){
      await moveDirectory(path.join(stage,'datapack.json'),path.join(location,'datapack.json'));
      nextMoved=true;
      await requireOwned(stage,stageEntry.stat,'directory');
      await rm(stage,{recursive:true});
      await requireOwned(journal,marker,'file');
      await rm(journal);
      return true;
    }
    if(previous){
      oldMoveAttempted=true;
      await rename(location,backup);
      oldMoved=true;
    }
    if(await exists(location)) throw new Error('Base 输出目录在发布期间出现，未覆盖：'+requested);
    await rename(stage,location);
    nextMoved=true;
    await recheckParent();
    await requireOwned(location,stageEntry.stat,'directory');
    if(oldMoved){
      await requireOwned(backup,previous.stat,'directory');
      await rm(backup,{recursive:true});
    }
    await requireOwned(journal,marker,'file');
    await rm(journal);
    return true;
  }catch(error){
    if(nextMoved) throw new Error('Base 新目录已安装但未完成清理，请核对 .base-publishing：'+location,{cause:error});
    try{
      await recheckParent();
      if(marker) await requireOwned(journal,marker,'file');
      if(oldMoved){
        if(await exists(location)) throw new Error('回滚位置已有其他目录：'+location);
        await requireOwned(backup,previous.stat,'directory');
        await rename(backup,location);
      }else if(oldMoveAttempted) await requireOwned(location,previous.stat,'directory');
      await requireOwned(stage,stageEntry.stat,'directory');
      await rm(stage,{recursive:true});
      if(marker) await rm(journal);
    }catch(recoveryError){
      throw new Error('Base 未能安全回滚；请核对目标、.base-previous、.base-publishing 和暂存目录：'+location,
        {cause:new AggregateError([error,recoveryError])});
    }
    throw error;
  }
}

export async function checkBaseOutput(target,files) {
  const {extra,changed}=await inspectBaseOutput(target,files);
  if(extra.length||changed.length) throw new Error('Base 产物不一致：'+target+'\n'
    +[...changed.map(file=>'缺失或变化 '+file),...extra.map(file=>'意外残留 '+file)].join('\n'));
}
