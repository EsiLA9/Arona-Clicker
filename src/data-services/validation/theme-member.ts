import type { ColorGroupDef } from '../contracts/color';
import type { ThemeDef } from '../../engine/types/theme';
import { parseColor } from '../../engine/core/color';
import { namespaceGroupPalette, paletteDocumentIssues } from '../../engine/theme-next/palette-document';
import { parseEntityId } from '../../engine/core/entity-id';
import { themeScopeIssues } from '../../engine/theme-next/scope-document';
import { isWorldCondition } from '../registry/world-reveal-validation';
import type { EntityPresentationDef, EntityPresentationValue } from '../contracts/entity-presentation';

const regions=new Set(['shell','header','leftPanel','centerPanel','rightPanel','footer','story','modal']);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Collections retain their local identity. Only structural changes are checked here;
 * old unrelated declarations are not silently rewritten by a different field edit. */
function validatePresentationCollections(theme:ThemeDef,previous:ThemeDef|undefined){
  const current=theme.presentation??{},old=previous?.presentation??{};
  const hosts=current.hosts??[],components=current.components??[],panels=current.panels??[];
  const previousHosts=old.hosts??[],previousComponents=old.components??[];
  const unique=(ids:readonly string[])=>new Set(ids).size===ids.length;
  if(!same(hosts.map(h=>h.id),previousHosts.map(h=>h.id))&&(!unique(hosts.map(h=>h.id))||hosts.some(h=>!/^[a-zA-Z0-9_.:-]{1,96}$/.test(h.id))))throw Error('宿主 ID 必须有效且唯一。');
  if(!same(panels.map(p=>p.region),(old.panels??[]).map(p=>p.region))&&!unique(panels.map(p=>p.region)))throw Error('同一区域只允许一项面板声明。');
  if(!same(components.map(c=>c.id),previousComponents.map(c=>c.id))&&(!unique(components.map(c=>c.id))||components.some(c=>!/^[a-zA-Z0-9_-]{1,64}$/.test(c.id)||regions.has(c.id))))throw Error('组件局部 ID 必须有效、唯一且不得与区域重名。');
  for(const removed of previousHosts.filter(h=>!hosts.some(x=>x.id===h.id)))if(hosts.some(h=>h.parent===removed.id)||components.some(c=>c.parent===removed.id))throw Error('宿主仍被父级引用。');
  for(const removed of previousComponents.filter(c=>!components.some(x=>x.id===c.id)))if(components.some(c=>c.parent===removed.id))throw Error('组件仍被父级引用。');
  const componentById=new Map(components.map(c=>[c.id,c]));
  for(const component of components){
    const prior=previousComponents.find(c=>c.id===component.id);
    if(prior?.parent===component.parent)continue;
    let parent=component.parent;const seen=new Set([component.id]);
    while(!regions.has(parent)){
      if(seen.has(parent))throw Error('组件父级存在循环。');
      seen.add(parent);const next=componentById.get(parent);if(!next)throw Error('组件父级不存在。');parent=next.parent;
    }
  }
  // Explicit ordering describes a surface's merged base/state layers. Removing
  // its last authored layer identity while leaving the ordering entry is invalid.
  const layers=(value:ThemeDef|undefined,id:string)=>{
    const p=value?.presentation,host=p?.hosts?.find(h=>h.id===id);
    return new Set([...(id==='global'?[...(value?.background??[]),...(value?.backgroundVariants??[]).flatMap(v=>v.layers)]:[]),...(host?.layers??[]),...Object.values(host?.states??{}).flatMap(s=>s?.layers??[]),...(p?.panels??[]).filter(x=>x.region===id).flatMap(x=>x.layers??[]),...(p?.layers??[]).filter(x=>x.region===id)].flatMap(l=>l.id?[l.id]:[]));
  };
  for(const host of hosts){
    const before=layers(previous,host.id),after=layers(theme,host.id);
    const order=[...(host.layerOrder??[]),...Object.values(host.states??{}).flatMap(s=>s?.layerOrder??[])];
    if(order.some(id=>before.has(id)&&!after.has(id)))throw Error('图层仍被明确图层顺序引用。');
  }
}

 /** New image occurrences must resolve in the same author scope. Old unknown
 * references remain authored facts and do not block edits elsewhere. */
function themePictureReferences(theme:ThemeDef|undefined):Map<string,number>{
  const refs=new Map<string,number>();
  const add=(id:unknown)=>{if(typeof id==='string'&&id)refs.set(id,(refs.get(id)??0)+1);};
  const layers=(rows:ThemeDef['background'])=>{for(const layer of rows??[])if(layer.kind==='image')add(layer.value);};
  layers(theme?.background);for(const variant of theme?.backgroundVariants??[])layers(variant.layers);
  const p=theme?.presentation;layers(p?.layers);
  for(const panel of p?.panels??[])layers(panel.layers);
  for(const host of p?.hosts??[]){layers(host.layers);for(const state of Object.values(host.states??{}))layers(state?.layers);}
  for(const component of p?.components??[])add(component.asset);
  return refs;
}

/** Author writes use the very same palette contract as ThemeContentEditorService.
 * The caller supplies the unique author-scope groups, never the live registry. */
export function validateAuthoredThemeMember(table:string,field:string,row:Record<string,unknown>,groups?:ReadonlyMap<string,ColorGroupDef>,entityKeys?:ReadonlySet<string>,before?:Record<string,unknown>,themeIds?:ReadonlySet<string>,pictureIds?:ReadonlySet<string>):void {
  const id=String(row.id??table);
  if(table==='colorGroups'){
    if(!['slots','paletteV2','roleColors'].includes(field))return;
    const group=row as unknown as ColorGroupDef;
    if(field==='slots'&&(group.slots.length>6||group.slots.some(slot=>!parseColor(slot.color))))throw Error('色槽须为有效颜色，最多六个。');
    const issue=paletteDocumentIssues(group,id)[0];
    if(issue)throw Error(`色板 ${issue.path}：${issue.code} ${issue.refs.join(' → ')}`);
    return;
  }
  if(table==='themes'){
   if(field==='baseThemeId'&&row.baseThemeId!==undefined&&(row.baseThemeId===row.id||themeIds&&!themeIds.has(String(row.baseThemeId))))throw Error('基础主题不可引用自身或不可用来源。');
   if(field==='colorId'&&row.colorId!==undefined&&(groups&&!groups.has(String(row.colorId))||(row.theme as ThemeDef|undefined)?.colorGroupId))throw Error('派生配色不可与内联默认色组并存，且须引用可用色组。');
   if(field==='theme'&&row.colorId!==undefined&&(row.theme as ThemeDef|undefined)?.colorGroupId)throw Error('派生配色与内联默认色组不可并存。');
  }
  if(table==='themeDesigns'&&field==='entityKey'&&row.entityKey!==undefined){
    const key=String(row.entityKey),i=key.indexOf(':'),type=key.slice(0,i),entity=parseEntityId(key.slice(i+1));
    if(!['area','variant','init','enhancement'].includes(type)||entity?.type!==type||entityKeys&&!entityKeys.has(key))throw Error('当前作者来源无法唯一定位主题设计的适用对象。');
  }
  if(!['themes','themeDesigns','colorEquipments','inits','areas','spots','enhancements','characterVariants','shops','areaMaps'].includes(table))return;
  if(field==='presentation'&&row.presentation!==undefined&&['inits','areas','spots','enhancements','characterVariants'].includes(table)){
    const presentation=row.presentation as EntityPresentationDef;
    const prior=before?.presentation as EntityPresentationDef|undefined;
    const changed=(a:unknown,b:unknown)=>JSON.stringify(a)!==JSON.stringify(b);
    const checkValue=(value:EntityPresentationValue,old?:EntityPresentationValue)=>{if(changed(value.themeId,old?.themeId)&&value.themeId&&themeIds&&!themeIds.has(value.themeId))throw Error('当前作者来源无法唯一定位主题引用。');if((changed(value.themeId,old?.themeId)||changed(value.theme,old?.theme))&&value.themeId!==undefined&&value.theme!==undefined)throw Error('表现中的共享主题与内联主题不能同时声明。');};
    checkValue(presentation.default,prior?.default);
    const idChanged=changed(presentation.additions?.map(row=>row.id),prior?.additions?.map(row=>row.id));
    const ids=new Set<string>();
    for(const [i,option] of (presentation.additions??[]).entries()){
      const old=prior?.additions?.[i];
      if(idChanged&&(!/^[a-z0-9][a-z0-9_-]*$/.test(option.id)||ids.has(option.id))||changed(option.label,old?.label)&&!option.label.trim()||changed(option.override,old?.override)&&!Object.keys(option.override).length)throw Error('表现选项需要唯一局部 ID、非空名称和至少一项覆盖。');
      ids.add(option.id);checkValue(option.override,old?.override);
      if(changed(option.availableWhen,old?.availableWhen)&&option.availableWhen!==undefined&&!isWorldCondition(option.availableWhen))throw Error('表现开放条件不完整或无效。');
    }
    return;
  }
  if(field==='themeId'&&row.themeId!==undefined&&row.themeId!==before?.themeId&&themeIds&&!themeIds.has(String(row.themeId)))throw Error('当前作者来源无法唯一定位主题引用。');
  if((field==='theme'||field==='themeId')&&row.themeId!==undefined&&row.theme!==undefined)throw Error('独立主题引用与内联主题不能同时声明。');
  if(field!=='theme'||row.theme===undefined)return;
  const theme=row.theme as ThemeDef;
  const previous=before?.theme as ThemeDef|undefined;
  validatePresentationCollections(theme,previous);
  if(pictureIds){const beforeRefs=themePictureReferences(previous);for(const [id,count] of themePictureReferences(theme))if(count>(beforeRefs.get(id)??0)&&!pictureIds.has(id))throw Error('当前作者来源无法唯一定位图片引用：'+id);}
  const changed=(key:keyof ThemeDef)=>!previous||JSON.stringify(previous[key])!==JSON.stringify(theme[key]);
  const changedScope=Object.fromEntries((['reach','background','backgroundVariants','presentation'] as const).filter(changed).map(key=>[key,theme[key]]));
  const scopeIssue=themeScopeIssues(changedScope,id)[0];
  if(scopeIssue)throw Error(`主题 ${scopeIssue.path}: ${scopeIssue.code}`);
  // An unrelated layer change must not revalidate an unchanged external palette
  // while the current author index is rebuilding. Every actual palette edit still
  // checks the full palette graph against that exact source's current group.
  if(!(['paletteV2','palette','roleColors','colorGroupId'] as const).some(changed))return;
  const group=theme.colorGroupId?groups?.get(theme.colorGroupId):undefined;
  if(theme.colorGroupId&&groups&&!group)throw Error('当前作者来源无法唯一定位引用色组。');
  if(theme.palette&&(theme.palette.length>6||theme.palette.some(color=>!parseColor(color))))throw Error('主题色板须为有效颜色，最多六个。');
  const issue=paletteDocumentIssues(theme,id,group?namespaceGroupPalette(group):[])[0];
  if(issue)throw Error(`色板 ${issue.path}：${issue.code} ${issue.refs.join(' → ')}`);
}
