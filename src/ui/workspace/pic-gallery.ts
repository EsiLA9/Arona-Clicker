import {renderSelectedPicture} from '../components/shared/selected-picture';
import {buildPicId,safePictureUrl,type PicDef} from '../../data-services/contracts/pic';
import type {EditorExplorerNodePresentation} from './editor-explorer-nodes';
import type {EntitySources,EntityWorkbenchActions} from './entity-sources';
import {entityRows,documentSeed,type EntityRow} from './entity-document';
import {readPictureUrl,pictureRoles} from './pic-preview';
import {importWorkingPicture} from '../../data-services/datapack/working-picture';
import type {UIContext} from '../runtime/context';
import {browsePackHint,authorPackAvailable,runtimePackAvailable} from './runtime-pack-source';
import {clearCreationFeedback,showCreationFeedback} from './definition-creation-feedback';

type Preview=NonNullable<EditorExplorerNodePresentation['picturePreview']>;
interface Entry {key:string;url?:string;unavailable?:boolean;pending?:Promise<string|undefined>}
let serial=0;
const entries=new WeakMap<object,Map<string,Entry>>();

/** Cache the thumbnail only within the actual author revision or fixed pack.
 * Neither an identically named Pic in another source nor game state can win. */
function entryFor(ctrl:EntitySources,row:EntityRow):Entry{
  // RunningPackSource is a fresh projection on every read, not a cache identity.
  const owner=ctrl.runtime?.workingCopies.get(row.record)??ctrl.packs;
  let cache=entries.get(owner);
  if(!cache)entries.set(owner,cache=new Map());
  const address=JSON.stringify([row.record,row.key,row.path,row.revision,row.packHint?.digest,row.packHint?.version,row.revision===undefined&&!row.packHint?.digest?row.value.src:undefined,row.value.tintable]);
  let entry=cache.get(address);
  if(!entry)cache.set(address,entry={key:String(++serial)});
  return entry;
}

export function picturePreviewOf(ctrl:EntitySources,row:EntityRow):Preview|undefined{
  if(row.table!=='pics'||!runtimePackAvailable(ctrl.packs,row.record))return;
  const {key,url,unavailable}=entryFor(ctrl,row);
  return {key,url,unavailable,tintable:row.value.tintable===true,definition:row.value as unknown as PicDef};
}

async function load(ctrl:EntitySources,row:EntityRow,entry:Entry){
  if(!runtimePackAvailable(ctrl.packs,row.record)) return;
  if(entry.url||entry.unavailable)return entry.url;
  if(!entry.pending)entry.pending=readPictureUrl(ctrl,row).then(url=>{
    entry.url=safePictureUrl(url)?url:undefined;
    entry.unavailable=!entry.url;return entry.url;
  }).catch(()=>{entry.unavailable=true;return undefined;});
  return entry.pending;
}

/** Fill individual visible preview placeholders only. The directory projection,
 * row button, current selection and scrollbar do not get remounted. */
export function mountPicGallery(root:HTMLElement,ctrl:EntitySources,signal:AbortSignal):void{
  const selector='[data-editor-picture-preview]';
  const tracked=new Map<HTMLElement,string>();
  let rowsByKey=new Map<string,EntityRow>();
  const apply=async(node:HTMLElement)=>{
    const key=node.dataset.editorPicturePreview;
    const row=key?rowsByKey.get(key):undefined;
    if(!row){tracked.delete(node);if(!signal.aborted&&root.contains(node)){node.dataset.pictureUnavailable='';node.textContent='来源已变化';}return;}
    const revision=ctrl.packs.getRunningPackRevision?.();
    const entry=entryFor(ctrl,row),url=await load(ctrl,row,entry);
    if(tracked.get(node)===key)tracked.delete(node);
    if(signal.aborted||!root.contains(node)||node.dataset.editorPicturePreview!==key||!runtimePackAvailable(ctrl.packs,row.record,revision))return;
    if(!url){node.dataset.pictureUnavailable='';node.textContent='未找到图片';return;}
    if(node.querySelector('.editor-picture-art'))return;
    node.innerHTML=renderSelectedPicture(row.value as unknown as PicDef,url,'class="editor-picture-art" loading="lazy" decoding="async"');
  };
  const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(items=>{
    for(const item of items)if(item.isIntersecting){
      observer?.unobserve(item.target);
      void apply(item.target as HTMLElement);
    }
  },{rootMargin:'100px'});
  function sync(){
    if(signal.aborted)return;
    const thumbs=[...root.querySelectorAll<HTMLElement>(selector)];
    if(!thumbs.length)return;
    if(thumbs.some(node=>!node.querySelector('.editor-picture-art')&&!node.hasAttribute('data-picture-unavailable')&&!rowsByKey.has(node.dataset.editorPicturePreview!))){
      rowsByKey=new Map(entityRows(ctrl,['pics']).map(row=>[entryFor(ctrl,row).key,row]));
    }
    for(const [node] of tracked)if(!root.contains(node)){observer?.unobserve(node);tracked.delete(node);}
    for(const node of thumbs){
      const key=node.dataset.editorPicturePreview!;
      if(node.querySelector('.editor-picture-art')||node.hasAttribute('data-picture-unavailable'))continue;
      if(tracked.get(node)===key)continue;
      tracked.set(node,key);
      if(observer)observer.observe(node);else void apply(node);
    }
  }
  // A browser may reject the bytes after the author reader successfully found
  // them. Keep the same row and explain instead of showing a broken icon.
  root.addEventListener('error',event=>{
    const image=event.target;
    if(!(image instanceof HTMLImageElement)||!image.parentElement?.matches(selector))return;
    const node=image.parentElement,key=node.dataset.editorPicturePreview;
    const row=key?rowsByKey.get(key):undefined;
    if(row){const entry=entryFor(ctrl,row);entry.url=undefined;entry.unavailable=true;}
    node.dataset.pictureUnavailable='';node.textContent='无法预览';
  },{capture:true,signal});
  const changes=new MutationObserver(mutations=>{
    if(mutations.some(m=>m.type==='attributes'||m.target instanceof Element&&m.target.matches(selector)||Array.from(m.addedNodes).some(node=>node instanceof Element&&(node.matches(selector)||node.querySelector(selector)))))sync();
  });
  changes.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-editor-picture-preview','hidden']});
  signal.addEventListener('abort',()=>{observer?.disconnect();changes.disconnect();tracked.clear();},{once:true});
  sync();
}


export function renderPicImportForm(ctx:Pick<UIContext,'escapeHtml'>,packs:readonly {packRecordId:string;name:string;version?:string}[]):string{
  if(!packs.length)return '';
  const e=ctx.escapeHtml;
  return `<details class="editor-picture-import"><summary>导入图片素材</summary>
    <label>文件<input type="file" accept="image/*,.svg,.avif,.webp" data-pic-import-file data-creation-field="file"></label>
    <label>目标包<select data-pic-import-pack>${packs.map(p=>`<option value="${e(p.packRecordId)}">${e(p.name)}${p.version?' · '+e(p.version):''}</option>`).join('')}</select></label>
    <label>所用类型<select data-pic-import-role>${Object.entries(pictureRoles).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>
    <label>ID 后缀<input data-pic-import-key data-creation-field="id" required></label>
    <label>展示名称<input data-pic-import-label data-creation-field="label"></label>
    <label class="editor-picture-tint"><input type="checkbox" data-pic-import-tint> SVG 随主题换色</label>
    <p role="alert" data-pic-import-error hidden></p><button type="button" class="mini-action" data-pic-import-submit>导入</button>
  </details>`;
}

export function bindPicImport(root:HTMLElement,ctrl:EntityWorkbenchActions,open:(seed:ReturnType<typeof documentSeed>)=>boolean,signal:AbortSignal):void{
  root.addEventListener('change',event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement)||!input.matches('[data-pic-import-file]'))return;
    const file=input.files?.[0],form=input.closest('.editor-picture-import');
    if(!file||!form)return;
    const key=form.querySelector<HTMLInputElement>('[data-pic-import-key]')!,label=form.querySelector<HTMLInputElement>('[data-pic-import-label]')!;
    const stem=file.name.replace(/\.[^.]+$/,'');
    if(!label.value)label.value=stem;
    if(!key.value)key.value=stem.toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'');
    const tint=form.querySelector<HTMLInputElement>('[data-pic-import-tint]')!;
    tint.disabled=!file.name.toLowerCase().endsWith('.svg');
    if(tint.disabled)tint.checked=false;
  },{signal});
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-pic-import-submit]'):null;
    if(!button||button.disabled)return;
    const form=button.closest<HTMLElement>('.editor-picture-import')!;
    const notice=form.querySelector<HTMLElement>('[data-pic-import-error]')!;
    const record=form.querySelector<HTMLSelectElement>('[data-pic-import-pack]')!.value;
    const copies=ctrl.runtime?.workingCopies,copy=copies?.get(record),query=ctrl.packs;
    const file=form.querySelector<HTMLInputElement>('[data-pic-import-file]')!.files?.[0];
    const suffix=form.querySelector<HTMLInputElement>('[data-pic-import-key]')!.value.trim();
    const label=form.querySelector<HTMLInputElement>('[data-pic-import-label]')!.value.trim();
    const role=form.querySelector<HTMLSelectElement>('[data-pic-import-role]')!.value as NonNullable<PicDef['role']>;
    const hint=browsePackHint(query,record),active=ctrl.captureView();
    const revision=query.getRunningPackRevision?.();
    const available=()=>!signal.aborted&&root.contains(form)&&active()
      &&runtimePackAvailable(query,record,revision)&&authorPackAvailable(query,record);
    clearCreationFeedback(form,notice);
    if(!copies||!copy?.entityFileMod||!available()){showCreationFeedback(form,notice,new Error('所选编辑包已不可编辑。'));return;}
    if(!file){showCreationFeedback(form,notice,new Error('请先选择图片文件。'));return;}
    if(!suffix||!Object.prototype.hasOwnProperty.call(pictureRoles,role)){showCreationFeedback(form,notice,new Error('请提供图片类型与 ID 后缀。'));return;}
    const definition:Omit<PicDef,'src'>={id:buildPicId(copy.entityFileMod,role,suffix),role,label:label||file.name,
      ...(file.name.toLowerCase().endsWith('.svg')&&form.querySelector<HTMLInputElement>('[data-pic-import-tint]')!.checked?{tintable:true}:{})};
    button.disabled=true;
    void importWorkingPicture(copies,copy,definition,file,available).then(next=>{
      // A successful import is one author transaction. Navigation is optional,
      // and cannot discard the just-imported material when the user leaves.
      if(available())open(documentSeed({record,source:record,key:definition.id,label:definition.label!,table:'pics',packHint:hint}));
      return copies.flush(next);
    }).catch(error=>{
      if(!signal.aborted&&root.contains(form))showCreationFeedback(form,notice,error);
      else ctrl.files.toast(String(error),'error');
    }).finally(()=>{if(root.contains(button))button.disabled=false;});
  },{signal});
}
