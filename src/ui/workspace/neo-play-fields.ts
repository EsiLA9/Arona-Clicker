import {projectNextVisualStacks} from '../components/world/next-visual-layers';
import type { ColorGroupDef,ThemeDeclaration } from '../../data-services/contracts/color';
import type { ThemeDef } from '../../engine/types/theme';
import { applyPlayTheme,resolveThemeDeclarations,replaceThemeColor } from '../../data-services/registry/play-theme';
import { compileContentTheme } from '../../arona-clicker/services/presentation/next-theme-content';
import { resolveScheme } from '../../engine/theme-next/scheme';
import { buildNextSchemePaint } from '../presentation/next-native-colors';
import { openPlayJourneyPreview } from './play-journey-preview';
import { openEditorDialog } from '../components/shared/editor-dialog';
import { samplePlayPicture } from './play-color-sampling';
import type { UIContext } from '../runtime/context';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { PlayPresentation,PlayViewDef,PlayArt } from '../../data-services/contracts/play-view';
import { resolvePlayView } from '../../data-services/registry/play-view';
import { validatePlayPresentation } from '../../data-services/validation/play-view';
import { neoLine,neoValue,neoAction,neoSelectControl,neoTextControl } from '../components/shared/neo-controls';
import { renderNavi,bindNavi,type NaviProvider,type NaviItem } from '../components/shared/navi';
import { professionalLocalGroup } from './neo-professional-input';
import { css } from '../../engine/theme-next/color';
import { roles } from '../../engine/theme-next/types';
import { paintFromLabel,paintLabel } from '../../engine/theme-next/palette-document';
import type { ModalManager } from '../interaction/modal';

interface Ports {
 value:Record<string,unknown>; owner:string; record:string; shared?:boolean; editable:boolean;
 rowsFor(table:DatapackListField):NaviItem[];
 resolveView(id:string):PlayViewDef|undefined;
 resolveDefinition?(table:DatapackListField,id:string):unknown;
 commit(field:string,value:unknown,root:HTMLElement,localGroup?:string):string|undefined;
 modal?:ModalManager; directory?:NaviProvider<NaviItem>['directory'];
 browse?(table:DatapackListField,item:NaviItem):void;
 createRelated?(table:'views'|'themes'|'colorGroups',suffix:string,fields:Record<string,unknown>,next:(id:string)=>PlayPresentation):string|undefined;
 pictureUrl?(id:string):Promise<string|undefined>;

}
const refTable:Record<string,DatapackListField>={viewId:'views',themeId:'themes',colorId:'colorGroups',areaHero:'pics',areaInnerHero:'pics'};
const purposes=['areaHero','areaInnerHero'] as const;
const fieldKeys=['themeId','colorId','roles','art','slots'] as const;
const kindFor:Record<string,string>={viewId:'view',themeId:'theme',colorId:'colorGroup',areaHero:'image',areaInnerHero:'image'};
export function neoPlayFields(ctx:UIContext,p:Ports){
 const raw=(p.shared?p.value:p.value.playPresentation??{}) as PlayPresentation;
 const parent=(!p.shared&&typeof p.value.initId==='string'?p.resolveDefinition?.('inits',p.value.initId):undefined) as {id:string;playPresentation?:PlayPresentation;themeId?:string;theme?:ThemeDef}|undefined;
 const layers=[...(parent?[{owner:parent.id,declaration:parent.playPresentation}]:[]),{owner:p.owner,declaration:raw}];
 const views=new Map(layers.flatMap(layer=>{const id=layer.declaration?.viewId,view=id?p.resolveView(id):undefined;return view?[[view.id,view] as const]:[]}));
 const effective=resolvePlayView(layers,views);
 const e=ctx.escapeHtml,disabled=p.editable?'':' disabled';
 const groups=new Map(p.rowsFor('colorGroups').flatMap(r=>{const g=p.resolveDefinition?.('colorGroups',r.value) as ColorGroupDef|undefined;return g?[[r.value,g] as const]:[]}));
  const definitions=new Map(p.rowsFor('themes').flatMap(r=>{const t=p.resolveDefinition?.('themes',r.value) as ThemeDeclaration|undefined;return t?[[r.value,t] as const]:[]}));
  const themes=resolveThemeDeclarations(definitions,groups,false);
  const declared=(typeof p.value.themeId==='string'?themes.get(p.value.themeId)?.theme:undefined)??p.value.theme as ThemeDef|undefined;
 let authorTheme:ThemeDef|undefined,themeIssue:string|undefined;
 try{authorTheme=applyPlayTheme(declared,raw,{views,themes,colorGroups:groups},p.owner)}catch(error){themeIssue=String(error);}
 const projected=!p.shared&&p.value.initId?projectNextVisualStacks({kind:'area',id:p.owner},authorTheme,'default',typeof p.value.coverPicId==='string'?p.value.coverPicId:undefined,effective,(raw,id)=>compileContentTheme(raw,{type:'author',id},'play-art-preview',raw.colorGroupId?groups.get(raw.colorGroupId):undefined)):undefined;
 const parentTheme=parent&&(parent.themeId?themes.get(parent.themeId)?.theme:parent.theme);
 let parentEffective:ThemeDef|undefined;
 try{parentEffective=parent&&applyPlayTheme(parentTheme,parent.playPresentation,{views,themes,colorGroups:groups},parent.id)}catch(error){themeIssue=String(error)}
 const authorScheme=(override?:ThemeDef,extra?:ColorGroupDef)=>{
  const all=new Map(groups);if(extra)all.set(extra.id,extra);
  const compile=(theme:ThemeDef|undefined,id:string)=>theme&&compileContentTheme(theme,{type:'author',id},'play-preview',theme.colorGroupId?all.get(theme.colorGroupId):undefined);
  const local=compile(override??authorTheme,p.owner),init=compile(parentEffective,parent?.id??'init');
  return resolveScheme({local:local?.spec,init:init?.spec,groups:new Map([...(init?.group?[[init.group.id,init.group] as const]:[]),...(local?.group?[[local.group.id,local.group] as const]:[])])});
 };
 const scheme=authorScheme();
 // The candidate preview uses the same whole-colour replacement as production.
 // Any inherited role that cannot be rebound is a real diagnostic, not old colour fallback.
 const samplePaint=(anchor?:string)=>{
  if(!anchor)return buildNextSchemePaint(scheme);
  const group:ColorGroupDef={id:'preview:colorgroup:anchor',name:'Preview',compositionType:'solid',slots:[{role:'primary',color:anchor}]};
  const source=replaceThemeColor(authorTheme??{},group.id,new Map([...groups,[group.id,group]]),p.owner);
  return buildNextSchemePaint(authorScheme(source,group));
 };


 const label=(v:unknown)=>v===undefined?'沿用':v==='none'?'明确关闭':typeof v==='object'&&v!==null&&'picId' in v?String(v.picId):String(v);
 const line=(key:string,title:string,control:string)=>neoLine(ctx,'play-'+key,title,p.editable?'edit':'locked',control,undefined,true);
 let boundRoot:HTMLElement|undefined;
 const report=(text:string)=>{const status=boundRoot?.querySelector('[data-play-editor-status]');if(status)status.textContent=text;};
 const set=(next:PlayPresentation,key?:keyof PlayPresentation,group?:string):boolean=>{
  const root=boundRoot;if(!root||!root.isConnected||!p.editable)return false;
  try{
   if(p.shared){
    if(!key||key==='viewId')return false;
    const check={...p.value,[key]:next[key]};
    if(next[key]===undefined)delete check[key];
    validatePlayPresentation(check,p.owner,true);
    const err=p.commit(key,next[key],root,group);if(err){report(err);return false}
   }else{
    validatePlayPresentation(next,p.owner);
    const err=p.commit('playPresentation',Object.keys(next).length?next:undefined,root,group);if(err){report(err);return false}
   }
  }catch(error){report(error instanceof Error?error.message:String(error));return false}
  return true;
 };
 const update=(key:keyof PlayPresentation,value:unknown,group?:string)=>{
  const next:Record<string,unknown>={...raw};if(value===undefined)delete next[key];else next[key]=value;
  return set(next as PlayPresentation,key,group);
 };
 const updateArt=(key:typeof purposes[number],value:PlayArt|undefined,group?:string)=>{
  const art={...raw.art};if(value===undefined)delete art[key];else art[key]=value;
  return update('art',Object.keys(art).length?art:undefined,group);
 };
 const provider:NaviProvider<NaviItem>|undefined=p.modal?{
  escape:e,context:ctx,modal:p.modal,rows:f=>p.rowsFor(refTable[f.key]!),directory:p.directory,
  canBrowse:item=>!!p.browse&&!!item.source,browse(f,item){if(item.source)p.browse?.(refTable[f.key]!,item);},
  save(f,values){const id=values[0];if(f.readOnly||values.length>1||id&&!p.rowsFor(refTable[f.key]!).some(r=>r.value===id&&!r.disabled))return false;
   if(purposes.includes(f.key as typeof purposes[number]))return updateArt(f.key as typeof purposes[number],id?{picId:id}:undefined);
   return update(f.key as keyof PlayPresentation,id);
  }
 }:undefined;
 const reference=(key:string,title:string,value:string|undefined)=>provider?renderNavi(provider,{key,kind:kindFor[key],label:title,scope:p.record,owner:p.owner,values:value?[value]:[],readOnly:!p.editable,preview:true})
  :line(key,title,e(value??'沿用'));
 const source=(path:string)=>e(effective.sources[path]??'下层 / 默认');
 const art=purposes.map((purpose,i)=>{
  const own=raw.art?.[purpose],effectiveValue=effective.art[purpose],stack=projected?.[i];
  const actual=stack?stack.cleared?'明确关闭':stack.layers.map(l=>l.paint.kind==='image'?l.paint.picId:l.paint.kind).join(' | ')||'无图':label(effectiveValue);
  const actualSource=effective.sources['art.'+purpose]??stack?.source??'下层 / 默认';
  const focus=own&&own!=='none'?own.focus:undefined;
  return reference(purpose,i?'内页横幅':'左栏封面',own&&own!=='none'?own.picId:undefined)
   +line(purpose+'-effective','有效声明',e(actual)+' <small>'+e(actualSource)+'</small>'
   +(p.editable?neoAction(ctx,'关闭','data-play-art-close="'+purpose+'"')+neoAction(ctx,'恢复','data-play-art-reset="'+purpose+'"'):''))
   +(own&&own!=='none'?line(purpose+'-focus','焦点 (x, y)',neoTextControl(ctx,'data-play-focus="'+purpose+'"'+disabled,focus?focus.join(', '):'',{placeholder:'默认 / 0.5, 0.5'})):'');
 }).join('');
 const header=raw.slots?.['center.header'],effectiveHeader=effective.slots['center.header'];
 const headerFields=line('header','中栏标题',neoSelectControl(ctx,'data-play-kind'+disabled,header?.kind??'',[
  {id:'',label:'沿用'},{id:'areaTitle',label:'区域标题'},{id:'hidden',label:'隐藏标题（保留操作）'}]))
  +(header?.kind==='areaTitle'?line('header-text','标题文案',neoTextControl(ctx,'data-play-title'+disabled,header.title??'',{placeholder:'默认区域名称'})):'')
  +line('header-source','来源',source('slots.center.header')+' · '+e(effectiveHeader.kind==='areaTitle'?effectiveHeader.title??'默认区域名称':'隐藏'));
 const colorSources=effective.colors.map(layer=>'<small>'+e(layer.source)+' · '+e(JSON.stringify(layer.values))+'</small>').join('<br>');
 const sourceReadable=p.editable||groups.size>0||definitions.size>0;
 const roleSource=(role:typeof roles[number])=>{const decision=scheme.roles[role];const actual=decision.origin.tier==='init'?parentEffective:authorTheme;
  const source=actual?.roleColors?.[role]!==undefined?[...effective.colors].reverse().find(layer=>layer.values.roles?.[role]!==undefined&&JSON.stringify(layer.values.roles[role])===JSON.stringify(actual.roleColors?.[role]))?.source:undefined;
  return sourceReadable?e(css(decision.value))+' · '+e(source??decision.origin.ownerId)+' / '+e(decision.origin.field):'只读版本：未核实引用来源';};
 const availableSlots=[...scheme.slots.values.keys()];
 const roleRows=roles.map(role=>{
  const paint=raw.roles?.[role];
  return line('role-'+role,role,'<small data-play-role-source="'+e(role)+'">'+roleSource(role)+'</small>'+
   (paint?neoTextControl(ctx,'data-play-role="'+e(role)+'"'+disabled,paintLabel(paint))+
   (p.editable?neoSelectControl(ctx,'data-play-role-slot="'+e(role)+'"','',[{id:'',label:'选择色槽'},...availableSlots.map(id=>({id,label:id}))])+neoAction(ctx,'恢复','data-play-role-reset="'+e(role)+'"'):''):''));
 }).join('');
 const available=roles.filter(role=>raw.roles?.[role]===undefined);
 const roleAdd=p.editable&&available.length?line('role-new','添加语义色',neoSelectControl(ctx,'data-play-role-new','',[{id:'',label:'请选择'},...available.map(role=>({id:role,label:role}))])):'';
 const canExtract=!p.shared&&p.editable&&!!p.createRelated&&!raw.viewId&&Object.keys(raw).length>0;
 const baseTheme=raw.themeId??(typeof p.value.themeId==='string'?p.value.themeId:undefined);
 const canDerive=!p.shared&&p.editable&&!!p.createRelated&&!!baseTheme&&!!raw.colorId;
 const canSample=!p.shared&&p.editable&&!!p.createRelated&&!!p.pictureUrl&&typeof p.value.coverPicId==='string';
 const copyRows=!p.shared&&p.editable&&p.resolveDefinition?p.rowsFor(parent?'areas':'inits').filter(r=>r.value!==p.owner&&!r.disabled):[];
 const tools=(copyRows.length&&p.modal?neoAction(ctx,'复制局部差分','data-play-copy'):'')+(p.modal?neoAction(ctx,'预览界面旅程','data-play-preview'):'')+(canExtract?neoAction(ctx,'提取共享方案','data-play-create="views"'):'')+(canDerive?neoAction(ctx,'另存换色主题','data-play-create="themes"'):'')+(canSample?neoAction(ctx,'从主图快速建色','data-play-create="colorGroups"'):'');
 const body='<section class="neo-fields" data-neo-play-fields data-navi-provider-scope><h3>界面与表现</h3><p role="status" data-play-editor-status></p>'+
  (!p.shared?reference('viewId','共享界面方案',raw.viewId):'')+reference('themeId','主题',raw.themeId)+reference('colorId','整套配色',raw.colorId)+    line('effective-colors','配色来源',colorSources||e('使用既有主题配色'))+(themeIssue?'<p role="status">'+e(themeIssue)+'</p>':'')+
  (!p.shared&&p.value.coverPicId?neoValue(ctx,'play-cover','通用主图',String(p.value.coverPicId),'reference'):'')+art+headerFields+roleRows+roleAdd+tools+'</section>';
 return {html:body,bind(root:HTMLElement,signal:AbortSignal){
  const section=root.querySelector<HTMLElement>('[data-neo-play-fields]');if(!section)return;boundRoot=section;
  if(provider){const stop=bindNavi(section,provider);signal.addEventListener('abort',stop,{once:true});}
  section.addEventListener('change',event=>{
   const t=event.target;if(signal.aborted||!p.editable||!(t instanceof HTMLInputElement||t instanceof HTMLSelectElement)||!section.contains(t))return;
   const group=professionalLocalGroup(t);
   if(t.hasAttribute('data-play-kind')){
    const slots={...raw.slots};if(t.value==='areaTitle')slots['center.header']={kind:'areaTitle'};else if(t.value==='hidden')slots['center.header']={kind:'hidden'};else delete slots['center.header'];
    update('slots',Object.keys(slots).length?slots:undefined,group);
   }else if(t.hasAttribute('data-play-title')){
    update('slots',{...raw.slots,'center.header':{kind:'areaTitle',...(t.value?{title:t.value}:{})}},group);
   }else if(t.dataset.playFocus){
    const purpose=t.dataset.playFocus as typeof purposes[number],own=raw.art?.[purpose];if(!own||own==='none')return;
    const next={...own};if(!t.value.trim())delete next.focus;
    else {const pair=t.value.split(',').map(v=>Number(v.trim()));if(pair.length!==2||t.value.split(',').some(v=>!v.trim())||pair.some(v=>!Number.isFinite(v)||v<0||v>1)){report('请输入 0 到 1 的焦点坐标，以逗号分隔。');return;}next.focus=pair as [number,number];}
    updateArt(purpose,next,group);
   }else if(t.dataset.playRoleSlot&&t.value){
    const role=t.dataset.playRoleSlot;update('roles',{...raw.roles,[role]:{kind:'slot',id:t.value}},group);
   }else if(t.dataset.playRole||t.hasAttribute('data-play-role-new')&&t.value){
    const role=t.dataset.playRole??t.value;try{
      const paint=t.dataset.playRole?paintFromLabel(t.value):{kind:'literal' as const,hex:'#336c9e'};
      if(paint.kind==='slot'&&!scheme.slots.values.has(paint.id))throw Error('当前有效色板中不存在该色槽。');
      update('roles',{...raw.roles,[role]:paint},group);
    }catch(error){report(String(error))}
   }
  },{signal});
  const openCreation=(kind:'views'|'themes'|'colorGroups',trigger:HTMLElement)=>{
   if(!p.modal||!p.createRelated)return;
   const selectedFields=fieldKeys.filter(k=>raw[k]!==undefined);
   const dialog=openEditorDialog(p.modal,{title:kind==='views'?'提取共享方案':kind==='themes'?'另存换色主题':'从主图创建配色',
    body:'<section class="neo-fields">'+line('new-id','ID 后缀',neoTextControl(ctx,'data-play-new-id',''))+
     (kind==='views'?selectedFields.map(k=>'<label><input type="checkbox" data-play-extract="'+k+'" checked> '+e(k)+' · '+e(JSON.stringify(raw[k]))+'</label>').join(''):
      kind==='themes'?'<p>继承 '+e(baseTheme??'')+' · 换色 '+e(raw.colorId??'')+'</p>':
      '<div data-play-candidates><small>读取当前作者图片…</small></div><section class="next-area-page" data-play-color-example><div class="next-area-chat-title"><strong>区域标题</strong><small>配色预览</small></div><p class="next-area-place">一条消息</p><span class="next-area-small">活动按钮</span></section>'+line('color-manual','色彩',neoTextControl(ctx,'data-play-color','#336c9e')))+
     '<p role="status" data-play-create-status></p></section>',
    footer:neoAction(ctx,'取消','data-modal-action="cancel"')+neoAction(ctx,'确认创建并引用','data-play-confirm'),onAction:action=>{if(action==='cancel')p.modal?.close()}
   },trigger);
   const status=dialog.querySelector<HTMLElement>('[data-play-create-status]')!;
   const color=dialog.querySelector<HTMLInputElement>('[data-play-color]');
   const sample=(value:string)=>{const node=dialog.querySelector<HTMLElement>('[data-play-color-example]');if(!node)return;const confirm=dialog.querySelector<HTMLButtonElement>('[data-play-confirm]');try{if(!/^#[0-9a-f]{6}$/i.test(value))throw Error('请输入六位十六进制颜色值。');for(const [key,ink] of Object.entries(samplePaint(value)))node.style.setProperty(key,ink);status.textContent='';if(confirm)confirm.disabled=false;}catch(error){status.textContent=String(error);if(confirm)confirm.disabled=true;}};
   if(color){sample(color.value);color.addEventListener('input',()=>sample(color.value));}

   if(kind==='colorGroups'&&color){
    void (async()=>{try{
     const id=String(p.value.coverPicId),url=await p.pictureUrl?.(id);
     if(!url)throw Error('当前图片不可读');
     const result=await samplePlayPicture(url,dialog.ownerDocument);
     if(signal.aborted||!dialog.isConnected||!section.isConnected)return;
     const candidates=dialog.querySelector('[data-play-candidates]')!;
     candidates.innerHTML=result.map(v=>neoAction(ctx,v.name+' · '+v.color,'data-play-candidate="'+v.color+'"')).join('')||'<small>无不透明像素，请手工选色。</small>';
    }catch{if(dialog.isConnected&&!signal.aborted)dialog.querySelector('[data-play-candidates]')!.textContent='图片无法取色，请手工选色。';}})();
   }
   dialog.addEventListener('click',event=>{
    if(signal.aborted||!section.isConnected||!dialog.isConnected)return;
    const b=event.target instanceof Element?event.target.closest<HTMLElement>('button'):null;if(!b)return;
    if(color&&b.dataset.playCandidate){color.value=b.dataset.playCandidate;sample(color.value);return}
    if(!b.hasAttribute('data-play-confirm'))return;
    const suffix=dialog.querySelector<HTMLInputElement>('[data-play-new-id]')?.value.trim()??'';
    let error:string|undefined;
    if(kind==='views'){
     const fields:Record<string,unknown>={name:suffix},remain:Record<string,unknown>={...raw};
     for(const item of dialog.querySelectorAll<HTMLInputElement>('[data-play-extract]:checked')){
      const key=item.dataset.playExtract as keyof PlayPresentation;fields[key]=raw[key];delete remain[key];
     }
     if(Object.keys(fields).length===1){status.textContent='至少选择一项局部声明。';return}
     error=p.createRelated?.(kind,suffix,fields,id=>({...remain,viewId:id}));
    }else if(kind==='themes'){
     if(!baseTheme||!raw.colorId)return;
     error=p.createRelated?.(kind,suffix,{baseThemeId:baseTheme,colorId:raw.colorId},id=>{const next={...raw,themeId:id};delete next.colorId;return next;});
    }else{
     const value=color?.value.trim()??'';if(!/^#[0-9a-f]{6}$/i.test(value)){status.textContent='请输入六位十六进制色值。';return}
     try{samplePaint(value)}catch(err){status.textContent=String(err);return;}
     error=p.createRelated?.(kind,suffix,{name:suffix,compositionType:'solid',slots:[{role:'primary',color:value}]},id=>({...raw,colorId:id}));
    }
    if(error){status.textContent=error;return}
    p.modal?.close();
   });
  };
  const openCopy=(trigger:HTMLElement)=>{
   if(!p.modal||!p.resolveDefinition||!copyRows.length)return;
   const table=parent?'areas':'inits';
   const dialog=openEditorDialog(p.modal,{title:'复制局部差分',body:'<section class="neo-fields">'+line('copy-source','来源',neoSelectControl(ctx,'data-play-copy-source','',[{id:'',label:'选择实体'},...copyRows.map(r=>({id:r.value,label:r.label??r.value}))]))+'<div data-play-copy-preview></div><p role="status" data-play-copy-status></p></section>',
    footer:neoAction(ctx,'取消','data-modal-action="cancel"')+neoAction(ctx,'确认复制','data-play-copy-confirm'),onAction:action=>{if(action==='cancel')p.modal?.close()}},trigger);
   const select=dialog.querySelector<HTMLSelectElement>('[data-play-copy-source]')!,preview=dialog.querySelector<HTMLElement>('[data-play-copy-preview]')!,status=dialog.querySelector<HTMLElement>('[data-play-copy-status]')!;
   const source=()=>{const item=p.resolveDefinition?.(table,select.value) as {playPresentation?:PlayPresentation}|undefined;return item?.playPresentation};
   select.addEventListener('change',()=>{const from=source();preview.innerHTML=fieldKeys.filter(k=>from?.[k]!==undefined).map(k=>'<label><input type="checkbox" data-play-copy-field="'+k+'"> '+e(k)+'： '+e(JSON.stringify(raw[k])??'继承')+' → '+e(JSON.stringify(from?.[k]))+'</label>').join('')||'<small>没有可复制的本地差分。</small>';});
   dialog.addEventListener('click',event=>{
    if(signal.aborted||!section.isConnected||!dialog.isConnected||!(event.target instanceof Element)||!event.target.closest('[data-play-copy-confirm]'))return;
    const from=source();if(!from){status.textContent='来源不可用。';return;}
    const selected=[...dialog.querySelectorAll<HTMLInputElement>('[data-play-copy-field]:checked')].map(v=>v.dataset.playCopyField as typeof fieldKeys[number]);
    if(!selected.length){status.textContent='请先选择字段。';return;}
    const next={...raw};for(const key of selected)Object.assign(next,{[key]:structuredClone(from[key])});
    if(set(next))p.modal?.close();
   });
  };
  section.addEventListener('click',event=>{
   const b=event.target instanceof Element?event.target.closest<HTMLElement>('button'):null;if(!b||!section.contains(b)||signal.aborted)return;
   if(b.hasAttribute('data-play-preview')&&p.modal){openPlayJourneyPreview(ctx,p.modal,effective,b,samplePaint());return;}
   if(!p.editable)return;
   if(b.hasAttribute('data-play-copy')){openCopy(b);return;}
   const create=b.dataset.playCreate;if(create){openCreation(create as 'views'|'themes'|'colorGroups',b);return;}
   const close=b.dataset.playArtClose,reset=b.dataset.playArtReset,role=b.dataset.playRoleReset;
   if(close)updateArt(close as typeof purposes[number],'none');else if(reset)updateArt(reset as typeof purposes[number],undefined);
   else if(role){const next={...raw.roles};delete next[role as keyof typeof next];update('roles',Object.keys(next).length?next:undefined);}
  },{signal});
 }};
}
