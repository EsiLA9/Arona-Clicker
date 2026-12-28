import { parsePicId,isZipPicSrc,zipPathOf,safePictureUrl,type PicDef } from '../contracts/pic';
import { checkCurrentDefinitionField } from '../authoring/schema/read';
import type { AuthorFile } from './pack-file-storage';
import type { PackWorkingCopies, PackWorkingCopy } from './working-copy';
import { workingPackSource,workingScope } from './working-source';
import { changeWorkingDefinitions,workingDefinitionFiles } from './working-definitions';
import { entityFilePath } from './entity-file-layout';
import { readPackImage } from './pack-parser';
import { isPackImagePath,normalizeProjectPath } from './source-snapshot';

type PictureUpload = Blob & { readonly name:string };
type PictureWriter = Pick<PackWorkingCopies,'get'|'writeFrom'|'write'|'isAuthorView'>;
const MIME:Readonly<Record<string,readonly string[]>>={
  png:['image/png'],apng:['image/apng','image/png'],jpg:['image/jpeg'],jpeg:['image/jpeg'],
  gif:['image/gif'],webp:['image/webp'],svg:['image/svg+xml'],avif:['image/avif'],
  bmp:['image/bmp','image/x-ms-bmp'],ico:['image/x-icon','image/vnd.microsoft.icon'],
};
const maxUpload=64*1024*1024;
const fold=(path:string)=>path.normalize('NFC').toLowerCase();

function ascii(bytes:Uint8Array,start:number,end:number) { return String.fromCharCode(...bytes.slice(start,end)); }
function matchesFormat(ext:string,bytes:Uint8Array) {
  const prefix=(signature:number[])=>signature.every((byte,i)=>bytes[i]===byte);
  switch(ext) {
    case 'png':case 'apng':return prefix([137,80,78,71,13,10,26,10]);
    case 'jpg':case 'jpeg':return prefix([255,216,255]);
    case 'gif':return ['GIF87a','GIF89a'].includes(ascii(bytes,0,6));
    case 'webp':return ascii(bytes,0,4)==='RIFF'&&ascii(bytes,8,12)==='WEBP';
    case 'avif':return ascii(bytes,4,8)==='ftyp'&&/avif|avis/.test(ascii(bytes,8,64));
    case 'bmp':return ascii(bytes,0,2)==='BM';
    case 'ico':return prefix([0,0,1,0])&&!!(bytes[4]||bytes[5]);
    case 'svg':{
      let text='';
      try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return false;}
      if(!/^\s*(?:<\?xml[^?]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg(?:\s|\/?>)/i.test(text)
        ||!/(?:<\/svg\s*>|<svg[\s\S]*\/>)\s*(?:<!--[\s\S]*?-->\s*)*$/i.test(text)
        ||/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject)\b|\son[\w:-]+\s*=/i.test(text))return false;
      if(typeof DOMParser!=='undefined'){
        const doc=new DOMParser().parseFromString(text,'image/svg+xml');
        if(doc.documentElement.localName!=='svg'||doc.querySelector('parsererror'))return false;
      }
      return true;
    }
    default:return false;
  }
}

async function prepareUpload(copy:PackWorkingCopy,file:PictureUpload) {
  const ext=file.name.slice(file.name.lastIndexOf('.')+1).toLowerCase();
  const mimes=MIME[ext];
  if(!mimes||!file.size||file.size>maxUpload)throw new Error('请选择受支持的图片格式（最大 64 MiB）。');
  if(file.type && file.type!=='application/octet-stream' && !mimes.includes(file.type.toLowerCase())){
    throw new Error('图片文件扩展名与媒体类型不一致。');
  }
  const buffer=await file.arrayBuffer(),bytes=new Uint8Array(buffer);
  if(!matchesFormat(ext,bytes))throw new Error('无法识别图片文件内容，请检查文件格式。');
  const filename=file.name.slice(0,file.name.lastIndexOf('.')).normalize('NFC')
    .replace(/[^a-z0-9_-]/gi,'-').replace(/^-+|-+$/g,'').slice(0,64)||'picture';
  const occupied=new Set(copy.baseline.map(item=>fold(item.path)));
  // Each import gets a private immutable material path, even for equal file
  // names. An old path may still be used by another Pic or history version.
  let path:string;
  do{path='images/imported/'+filename+'-'+crypto.randomUUID()+'.'+ext;}while(occupied.has(fold(path)));
  return {path,blob:new Blob([buffer],{type:mimes[0]}),create:true as const};
}

function requireCurrent(copies:PictureWriter,copy:PackWorkingCopy,isCurrent:()=>boolean) {
  if(!isCurrent()||copies.get(copy.recordId)!==copy || !copies.isAuthorView(copy.recordId) || !copy.entityFileMod || !workingScope(copy)){
    throw new Error('当前作者编辑态或工作文件已变化，请重新读取后重试。');
  }
}

export async function replaceWorkingPicture(copies:PictureWriter,copy:PackWorkingCopy,picId:string,file:PictureUpload,isCurrent:()=>boolean=()=>true):Promise<PackWorkingCopy> {
  requireCurrent(copies,copy,isCurrent);
  const rows=workingDefinitionFiles(copy,['pics']).flatMap(({path,rows})=>rows.filter(row=>row.id===picId).map(row=>({...row,path})));
  if(rows.length!==1)throw new Error('不能在当前文件唯一定位此图片素材。');
  const row=rows[0];
  if(copy.fieldInputs?.some(input=>input.path===row.path&&input.table==='pics'&&input.id===picId)){
    throw new Error('此图片有待修正输入，请先处理。');
  }
  const asset=await prepareUpload(copy,file);
  requireCurrent(copies,copy,isCurrent);
  return changeWorkingDefinitions(copies,copy.recordId,copy.revision,[{
    kind:'field',table:'pics',path:row.path,id:picId,pointer:row.pointer,field:'src',
    raw:'zip:'+asset.path,asText:true,expected:{original:JSON.stringify(row.value.src)},
  }],undefined,copy,[asset]);
}

export async function importWorkingPicture(copies:PictureWriter,copy:PackWorkingCopy,definition:Omit<PicDef,'src'>,file:PictureUpload,isCurrent:()=>boolean=()=>true):Promise<PackWorkingCopy> {
  requireCurrent(copies,copy,isCurrent);
  const parts=parsePicId(definition.id);
  if(parts?.mod!==copy.entityFileMod)throw new Error('请选择本编辑包的有效 Pic ID。');
  if(workingDefinitionFiles(copy,['pics']).some(({rows})=>rows.some(row=>row.id===definition.id)))throw new Error('图片素材 ID 已存在。');
  const path=entityFilePath('pics',definition.id,copy.entityFileMod);
  if(copy.baseline.some(row=>fold(row.path)===fold(path)))throw new Error('图片声明文件路径已被占用。');
  const asset=await prepareUpload(copy,file);
  requireCurrent(copies,copy,isCurrent);
  const value={...definition,src:'zip:'+asset.path};
  const issue=checkCurrentDefinitionField('pics',[value])[0];
  if(issue)throw new Error('图片声明：'+issue.message);
  return changeWorkingDefinitions(copies,copy.recordId,copy.revision,[{
    kind:'add',table:'pics',path,id:definition.id,value,
  }],undefined,copy,[asset]);
}

/** Picture's current-file path, kept independent from the user's declaration ID. */
export function pictureAssetPath(src:string|undefined):string|undefined {
  if(!src||safePictureUrl(src))return;
  const path=isZipPicSrc(src)?zipPathOf(src):src;
  try{return isPackImagePath(path)&&normalizeProjectPath(path)===path?path:undefined;}catch{return;}
}

/** Read one image from one exact immutable working copy, without late reading from another pack. */
export async function readWorkingPicture(copy:PackWorkingCopy,src:string|undefined):Promise<string|undefined> {
  if(safePictureUrl(src))return src;
  const path=pictureAssetPath(src);
  if(!path)return;
  const file=copy.baseline.find(row=>row.path===path);
  if(!file)return;
  const entry=(await workingPackSource(copy,false).list()).find(row=>row.path===path);
  return entry&&(await readPackImage(entry)).url;
}

/** The caller supplies an exact pinned historical file, never a current same-path substitute. */
export async function readAuthorPictureFile(src:string|undefined,file:AuthorFile|undefined):Promise<string|undefined> {
  if(src?.startsWith('data:image/')&&safePictureUrl(src))return src;
  const path=pictureAssetPath(src);
  if(!path||file?.path!==path||file.kind!=='asset')return;
  return (await readPackImage({path,read:async()=>new Uint8Array(await file.bytes.arrayBuffer())})).url;
}
