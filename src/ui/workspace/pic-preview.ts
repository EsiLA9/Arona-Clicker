import type { AuthorContentMode, AuthorContentSource } from '../../data-services/authoring/author-content-sources';
import { safePictureUrl, isZipPicSrc, zipPathOf, type PicDef } from '../../data-services/contracts/pic';
import { readWorkingPicture, readAuthorPictureFile, pictureAssetPath } from '../../data-services/datapack/working-picture';
import type { UIContext } from '../runtime/context';
import { renderSelectedPicture } from '../components/shared/selected-picture';
import { builtinAssetForSource } from '../../arona-clicker/content/builtin-pictures';
import { editorToolIcon } from './editor-ribbon';
import type { EntityDraft, EntityRow } from './entity-document';
import type { EntitySources } from './entity-sources';

export const pictureRoles = { avatar:'头像', icon:'图标', background:'背景', overlay:'叠层', sticker:'贴纸', banner:'横幅' } as const;
export const pictureFits = { contain:'适应边界', cover:'填满范围', natural:'原始大小' } as const;
type Scheme='checker'|'light'|'dark';

/** Read the selected author source, not whatever Pic the current game uses.
 * Bytes absent from an old receipt are unknown, never borrowed from today. */
export async function readPictureUrl(ctrl:EntitySources,row:EntityRow,mode:AuthorContentMode='current',version?:AuthorContentSource):Promise<string|undefined>{
  const src=row.value.src;if(typeof src!=='string'||!src)return;
  const runtime=ctrl.runtime;
  if(mode==='lastRunnable')return safePictureUrl(version?.pictureUrl)?version.pictureUrl:/^data:image\//i.test(src)&&safePictureUrl(src)?src:undefined;
  if(mode==='baseline'){
    if(!pictureAssetPath(src))return /^data:image\//i.test(src)&&safePictureUrl(src)?src:undefined;
    if(!runtime||!version)return;
    try{
      const result=await runtime.readAuthorEditorFileVersion(version.recordId,pictureAssetPath(src)!,'baseline');
      if(result.version.recordEpoch!==version.recordEpoch||version.revision!==undefined&&result.version.revision!==version.revision)return;
      return readAuthorPictureFile(src,result.file);
    }catch{return;}
  }
  if(safePictureUrl(src))return src;
  const path=pictureAssetPath(src);if(!path)return;
  const copy=runtime?.workingCopies.get(row.record);
  if(copy)return row.revision!==undefined&&copy.revision!==row.revision?undefined:readWorkingPicture(copy,src);
  const url=ctrl.packs.getPackRecord?.(row.record)?.images?.find(file=>file.path===path)?.url;
  return safePictureUrl(url)?url:undefined;
}

function pictureFieldValue(row:EntityRow,inputs:EntityDraft['inputs']|undefined,key:string){
  return inputs?.get(key)?.text??(typeof row.value[key]==='string'?String(row.value[key]):row.value[key]===true?'true':row.value[key]===false?'false':'');
}
export function renderPicFields(ctx:UIContext,row:EntityRow,editable:boolean,inputs?:EntityDraft['inputs']):string{
  const e=ctx.escapeHtml;
  const lock=editable?'':' disabled';
  const value=(key:string)=>pictureFieldValue(row,inputs,key);
  const field=(key:string,label:string,options?:Record<string,string>,empty?:string)=>{
    const content=options?'<select data-entity-field="'+key+'"'+lock+'>'+Object.entries(empty?{'':empty,...options}:options)
      .map(([v,name])=>'<option value="'+e(v)+'"'+(v===value(key)||(key==='tintable'||key==='preload')&&v==='false'&&!value(key)?' selected':'')+'>'+e(name)+'</option>').join('')+'</select>'
      :'<input data-entity-field="'+key+'" value="'+e(value(key))+'"'+(editable?'':' readonly')+'>';
    return '<label class="editor-author-property">'+label+'<div class="line">'+content+'</div></label>';
  };
  return '<div class="neo-fields neo-pic-fields">'+field('label','名称')+field('role','用途',pictureRoles,'未指定')
    +field('tintable','图片配色',{false:'保持原色',true:'随主题换色'})
    +field('defaultFit','默认显示方式',pictureFits,'由组件决定')
    +'<details class="neo-pic-field-details"><summary>其他设置</summary><div class="neo-fields">'+field('alt','替代文本')+field('preload','预加载',{false:'按需加载',true:'提前加载'})
    +(row.value.focalPoint!==undefined?'<label class="editor-author-property">画面焦点<textarea data-entity-field="focalPoint" rows="3"'+(editable?'':' readonly')+'>'+e(inputs?.get('focalPoint')?.text??JSON.stringify(row.value.focalPoint,null,2))+'</textarea></label>':'')+'</div></details></div>';
}

const choices:Readonly<Record<Scheme,string>>={checker:'透明底',light:'浅色',dark:'深色'};
export function renderPicturePreview(ctx:UIContext,row:EntityRow,scheme:Scheme,editable:boolean):string{
  const e=ctx.escapeHtml;
  return '<section class="neo-pic-document"><div class="neo-pic-heading"><div><span>图片素材</span><h2>'+e(row.label)+'</h2></div>'
    +'<span class="neo-pic-badge" data-pic-tint-label>'+ (row.value.tintable?'随主题换色':'保持原色') +'</span></div>'
    +'<div class="neo-pic-preview-tools"><div class="neo-pic-segments" aria-label="预览背景">'
    +Object.entries(choices).map(([key,label])=>'<button type="button" class="mini-action" data-pic-scheme-choice="'+key+'" aria-pressed="'+(scheme===key)+'">'+label+'</button>').join('')+'</div>'
    +(editable?'<button type="button" class="mini-action neo-pic-action" data-pic-replace>'+editorToolIcon('apply')+'替换图片</button><input type="file" hidden data-pic-file accept="image/*,.svg,.avif,.webp">':'<small>只读</small>')+'</div>'
    +'<div class="neo-pic-stage" data-pic-stage data-pic-scheme="'+scheme+'"><div data-pic-body role="img" aria-label="'+e(row.label)+'"><p role="status">正在读取图片…</p></div></div>'
    +'<div class="neo-pic-caption"><span data-pic-metadata>图片读取中…</span><small>保持原始比例</small></div>'
    +(editable?'<p class="editor-author-hint">替换保留同一图片 ID；其他使用此图的内容无需重新引用。新图片保存为独立包内文件。</p>':'')+'</section>';
}

export function renderPictureFacts(ctx:UIContext,row:EntityRow,history:boolean,usage:string):string{
  const e=ctx.escapeHtml,src=typeof row.value.src==='string'?row.value.src:'',local=isZipPicSrc(src);
  const label=pictureAssetPath(src)?'包内图片文件':/^data:image\//i.test(src)?'随声明保存的图片':src?'直接图片地址':'资源未指定';
  return '<section class="neo-pic-facts"><h3>图片信息</h3><dl><div><dt>来源</dt><dd>'+e(label)+'</dd></div><div><dt>用途</dt><dd>'+e(pictureRoles[row.value.role as keyof typeof pictureRoles]??'未指定')+'</dd></div><div><dt>显示方式</dt><dd data-pic-facts-tint>'+ (row.value.tintable?'随主题换色':'保持原色')+'</dd></div></dl><p class="editor-author-hint">'+e(row.source.split(' · ').slice(0,2).join(' · '))+'</p>'
    +'<h3>被使用的地方</h3>'+ (history?'<p class="editor-author-hint">以下为当前工程引用，不是历史全包快照。</p>':'')+usage
    +'<details><summary>资源身份与文件</summary><label class="editor-author-property">图片 ID<input data-entity-field="id" value="'+e(row.key)+'" readonly></label>'
    +(src&&!/^data:/i.test(src)?'<label class="editor-author-property">资源位置<input value="'+e(local?zipPathOf(src):src)+'" readonly></label>':'')
    +(row.path?'<label class="editor-author-property">声明文件<input value="'+e(row.path)+'" readonly></label>':'')+'</details></section>';
}

function formatOf(url:string){
  const mime=url.match(/^data:image\/([a-z0-9.+-]+)[;,]/i)?.[1]??url.match(/\.(png|jpe?g|gif|webp|svg|avif|bmp|ico|apng)(?:\?|#|$)/i)?.[1];
  return mime?(mime==='svg+xml'?'SVG':mime.toUpperCase()):'图片';
}

/** One asynchronous read per mounted preview; switch backgrounds and tint
 * in this leaf, preserving the rest of the workbench and its input fields. */
export function bindPicturePreview(root:HTMLElement,signal:AbortSignal,ctrl:EntitySources,row:EntityRow,mode:AuthorContentMode,
  version:AuthorContentSource|undefined,draft:EntityDraft,pickScheme:(scheme:Scheme)=>void){
  let url:string|undefined,loading=true,metadataText='图片读取中…',scheme=root.querySelector<HTMLElement>('[data-pic-stage]')?.dataset.picScheme as Scheme|undefined;
  let rendered:HTMLElement|undefined,renderedTint:boolean|undefined;
  const current=()=>!signal.aborted&&root.isConnected;
  const paint=()=>{
    if(!current())return;
    const stage=root.querySelector<HTMLElement>('[data-pic-stage]'),body=stage?.querySelector<HTMLElement>('[data-pic-body]');
    const metadata=root.querySelector<HTMLElement>('[data-pic-metadata]');
    if(!stage||!body||!metadata)return;
    if(scheme){
      stage.dataset.picScheme=scheme;
      for(const button of root.querySelectorAll<HTMLElement>('[data-pic-scheme-choice]'))button.setAttribute('aria-pressed',String(button.dataset.picSchemeChoice===scheme));
    }
    metadata.textContent=metadataText;
    if(loading)return;
    if(!url){
      if(rendered!==body)body.innerHTML='<p role="status">'+(mode==='lastRunnable'?'没有该次成功组织时的图片原件；不会用当前图替代。':'此来源的图片暂不可读取。')+'</p>';
      rendered=body;return;
    }
    const tint=mode==='current'?(draft.inputs.get('tintable')?.text??String(row.value.tintable===true))==='true':row.value.tintable===true;
    if(rendered!==body||renderedTint!==tint||!body.querySelector('.neo-pic-art')){
      const def={...row.value,id:row.key,src:String(row.value.src),tintable:tint} as PicDef;
      body.innerHTML=renderSelectedPicture(def,url,'class="neo-pic-art"');
      // A source banner may intentionally crop in its game slot, not in the material viewer.
      body.querySelector('svg.neo-pic-art')?.setAttribute('preserveAspectRatio','xMidYMid meet');
      rendered=body;renderedTint=tint;
    }
    const label=tint?'随主题换色':'保持原色';
    for(const node of root.querySelectorAll('[data-pic-tint-label]'))node.textContent=label;
    const facts=root.closest('[data-editor-workspace]')?.querySelector('[data-pic-facts-tint]');
    if(facts)facts.textContent=label;
  };
  root.addEventListener('click',event=>{
    const choice=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-pic-scheme-choice]'):null;
    const next=choice?.dataset.picSchemeChoice as Scheme|undefined;
    if(!next||!Object.prototype.hasOwnProperty.call(choices,next))return;
    scheme=next;pickScheme(next);paint();
  },{signal});
  root.addEventListener('input',event=>{
    if(event.target instanceof HTMLSelectElement&&event.target.dataset.entityField==='tintable')queueMicrotask(paint);
  },{signal});
  const fail=()=>{loading=false;url=undefined;metadataText='图片不可用';paint();};
  void readPictureUrl(ctrl,row,mode,version).then(async source=>{
    if(!current())return;
    if(!safePictureUrl(source))return fail();
    const image=new Image();image.src=source;
    await image.decode();
    if(!current())return;
    url=source;loading=false;
    const format=formatOf(url);
    const original=builtinAssetForSource(url)?.picture.svg.match(/viewBox="([^"]+)"/)?.[1]?.split(/\s+/);
    metadataText=format==='SVG'?'SVG · 矢量图'+(original?' · '+original[2]+' × '+original[3]+' 画板':'')
      :format+' · '+image.naturalWidth+' × '+image.naturalHeight+' px';
    paint();
  }).catch(fail);
  return {afterContentUpdate:paint,dispose(){}};

}

export type PicturePreviewScheme=Scheme;
