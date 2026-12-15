import { createServer } from 'vite';
import { lstat,mkdir,mkdtemp,readFile,readdir,realpath,rename,rm,writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../',import.meta.url));
const cmp = (a,b)=>a<b?-1:a>b?1:0;
const json = value => Buffer.from(JSON.stringify(value,null,2)+'\n');
const exists = file => lstat(file).catch(error=>error.code==='ENOENT'?undefined:Promise.reject(error));

/** Generate both carriers from one source and one declaration order computation before writing anything. */
export async function prepareBaseExports() {
  const server=await createServer({ root:repo,configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom' });
  try {
    const {baseDatapackSource:source,baseDatapackExportAssets:assets}=await server.ssrLoadModule('/src/arona-clicker/content/base-datapack-source.ts');
    const {declarationOrder}=await server.ssrLoadModule('/src/data-services/datapack/declarations.ts');
    const {normalizeArchivePath}=await server.ssrLoadModule('/src/data-services/archive/archive-writer.ts');
    const {FolderPackSource}=await server.ssrLoadModule('/src/data-services/datapack/source.ts');
    const {parsePackWithProject}=await server.ssrLoadModule('/src/data-services/datapack/pack-parser.ts');
    const {buildContent}=await server.ssrLoadModule('/src/data-services/datapack/content-build.ts');
    const {stableSerialize}=await server.ssrLoadModule('/src/engine/core/anonymous-id.ts');
    if (!source?.stories?.length || !/^[a-z0-9.-]+$/i.test(source.version)
      || source.stories.some(story=>!Array.isArray(story.nodes)||!story.stages||Object.hasOwn(story,'talklets'))) {
      throw new Error('Base 源必须使用当前 Story 合同，并提供非空剧情。');
    }
    const order=declarationOrder(source);
    const identity={modName:'base',name:source.name,version:source.version,author:'AronaClicker',dependencies:[]};
    const bundledContent=JSON.parse(JSON.stringify({...source,modName:'base'}));
    const distributable=JSON.parse(JSON.stringify(source));
    delete distributable.modName;
    const pictureMap=new Map();
    const pictures=new Map();
    const folded=new Set();
    for(const asset of assets){
      if(pictureMap.has(asset.sourceUrl)) throw new Error('Base 图片来源重复：'+asset.sourceUrl);
      const target=normalizeArchivePath(asset.packagePath);
      const relative=normalizeArchivePath(asset.sourcePath);
      const absolute=path.resolve(repo,relative);
      if (!relative.startsWith('src/data/') || await realpath(absolute)!==absolute) throw new Error('Base 图片原件越界或指向链接：'+relative);
      if (!target.startsWith('images/') || folded.has(target.toLowerCase())) throw new Error('Base 图片发行路径无效或重复：'+target);
      folded.add(target.toLowerCase());
      const src='zip:'+target;
      pictureMap.set(asset.sourceUrl,src);
      pictures.set(target,await readFile(absolute));
    }
    for(const pic of distributable.pics??[]){
      const src=pictureMap.get(pic.src);
      if(src) pic.src=src;
      else if(pic.src.startsWith('/src/')) throw new Error('Base 图片缺少明确的发行映射：'+pic.src);
    }
    const fields=Object.keys(distributable).filter(key=>key!=='name'&&key!=='version').sort(cmp);
    const fragments=new Map([['content/metadata.json',json({name:source.name,version:source.version})],
      ...fields.map(key=>['content/'+key+'.json',json({[key]:distributable[key]})])]);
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
      bundled:{ path:path.join(repo,'src/arona-clicker/content/base-pack'),files:bundled },
      distributed:{ path:path.join(repo,'datapack','base@'+source.version),files:distributed },
    };
  } finally { await server.close(); }
}

export async function inspectBaseOutput(target,files) {
  const all=new Map();
  const top=await exists(target);
  if(top && (!top.isDirectory()||top.isSymbolicLink())) throw new Error('Base 输出不是实际目录：'+target);
  async function walk(folder) {
    for(const entry of await readdir(path.join(target,folder),{withFileTypes:true})){
      const file=folder+entry.name;
      if(entry.isDirectory()) await walk(file+'/');
      else if(entry.isFile()) all.set(file,await readFile(path.join(target,file)));
      else throw new Error('Base 输出含链接或特殊文件：'+file);
    }
  }
  if(top) await walk('');
  return {
    created:!top, extra:[...all.keys()].filter(file=>!files.has(file)).sort(cmp),
    changed:[...files].filter(([file,bytes])=>!all.get(file)?.equals(bytes)).map(([file])=>file).sort(cmp),
  };
}

/** Stage full data before renaming. Only the two named checked-in folders can replace existing content. */
export async function publishBaseOutput(target,files,{managed=false}={}) {
  const absolute=path.resolve(target);
  if(absolute===repo||['src','scripts','tests'].some(folder=>!managed&&absolute.startsWith(path.join(repo,folder)+path.sep))) {
    throw new Error('请使用源码之外的新导出目录。');
  }
  const parent=await realpath(path.dirname(absolute));
  if(path.join(parent,path.basename(absolute))!==absolute) throw new Error('Base 输出目录不能经由符号链接。');
  const info=await inspectBaseOutput(absolute,files);
  if(!info.created&&!managed) throw new Error('输出目录必须是新目录：'+absolute);
  if(info.extra.length) throw new Error('为保护现有文件，拒绝替换含未管理或陈旧分片的目录：'+info.extra.join('、'));
  const backup=absolute+'.base-previous';
  const journal=absolute+'.base-publishing';
  if(await exists(backup)||await exists(journal)) throw new Error('上次 Base 生成尚未清理；请核对原目录及 .base-previous。');
  if(!info.changed.length) return false;
  const stage=await mkdtemp(path.join(parent,'.ac-base-stage-'));
  let oldMoved=false, nextMoved=false, marked=false;
  try {
    for(const [file,bytes] of files){
      const location=path.join(stage,file);
      await mkdir(path.dirname(location),{recursive:true});
      await writeFile(location,bytes,{flag:'wx'});
    }
    // One journal binds the two directory renames; after an interruption readers can see incomplete publication.
    await writeFile(journal,'staged '+path.basename(stage)+'\n',{flag:'wx'});
    marked=true;
    if(!info.created){await rename(absolute,backup);oldMoved=true;}
    await rename(stage,absolute);
    nextMoved=true;
    if(oldMoved) await rm(backup,{recursive:true});
    await rm(journal);
    marked=false;
    return true;
  } catch(error){
    if(oldMoved&&!nextMoved){
      try {await rename(backup,absolute);if(marked) await rm(journal);marked=false;}
      catch {throw new Error('Base 未能回滚，保留 .base-previous 和 .base-publishing：'+absolute,{cause:error});}
    } else if(!nextMoved&&marked) {await rm(journal);marked=false;}
    throw error;
  } finally {if(!nextMoved&&!marked) await rm(stage,{recursive:true,force:true});}
}

export async function checkBaseOutput(target,files) {
  if(await exists(target+'.base-publishing')||await exists(target+'.base-previous')){
    throw new Error('发现不完整的 Base 产物发布：'+target);
  }
  const {extra,changed}=await inspectBaseOutput(target,files);
  if(extra.length||changed.length) throw new Error('Base 产物不一致：'+target+'\n'
    +[...changed.map(file=>'缺失或变化 '+file),...extra.map(file=>'意外残留 '+file)].join('\n'));
}
