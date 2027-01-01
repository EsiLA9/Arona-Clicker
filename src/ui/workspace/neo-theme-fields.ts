import {authorReferenceCandidates} from './author-semantic-reference';
import type {AuthoringProjectIndex} from '../../data-services/authoring/authoring-project-index';
import {professionalLocalGroup} from './neo-professional-input';
import type { UIContext } from '../runtime/context';
import type { EntityRow } from './entity-document';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { ColorGroupDef, ColorGroupSlot } from '../../data-services/contracts/color';
import type { ThemeDef } from '../../engine/types/theme';
import type { PaletteRole, PaintColor, Role, Slot } from '../../engine/theme-next/types';
import { roles } from '../../engine/theme-next/types';
import { parseColor } from '../../engine/core/color';
import { serialize } from '../../engine/theme-next/color';
import { resolveSlots,resolvePaintColor } from '../../engine/theme-next/slots';
import { createPaletteSlot, groupPaletteForDisplay, namespaceGroupPalette, paintFromLabel, paintLabel } from '../../engine/theme-next/palette-document';
import { neoThemeLayers } from './neo-theme-layers';
import { neoAction, neoLine, neoSelectControl, neoTextControl, neoValue } from '../components/shared/neo-controls';

interface Ports {
  row:Pick<EntityRow,'table'|'key'|'value'>;
  editable:boolean;
  commit(key:string,value:unknown,root:HTMLElement,localGroup?:string):string|undefined;
  rowsFor(table:DatapackListField): readonly {value:string;label:string}[];
  group(id:string):ColorGroupDef|undefined;
}
type Owner=ThemeDef|ColorGroupDef;
const paletteRoles:readonly PaletteRole[]=['primary','secondary','accent','highlight','shadow','edge'];
const roleLabels:Record<Role|string,string>={primary:'主色',secondary:'次色',accent:'强调',highlight:'高亮',shadow:'阴影',edge:'边缘',primaryStrong:'强调主色',bg:'画布',bgAlt:'次画布',panel:'面板',panelLight:'明亮面板',text:'正文',muted:'次正文',line:'边线',active:'激活',success:'成功',warning:'警示',danger:'危险',playerBubble:'玩家气泡',npcBubble:'人物气泡',icon:'图标'};
const own=(map:object,key:string)=>Object.prototype.hasOwnProperty.call(map,key);
const forbidden=(key:string)=>['__proto__','prototype','constructor'].includes(key);
const mode=(editable:boolean)=>editable?'edit':'locked';
const literal=(value:string)=>{const color=parseColor(value);if(!color)return;const result=serialize(color);return result.ok?result.value:undefined;};

 /** All authored appearance consumers use the unique current source and dependency
 * palette graph, never a player's active registry. */
export function authorThemeValidationContext(index:AuthoringProjectIndex|undefined,owner:string){
 const rows=(table:string)=>authorReferenceCandidates(index,owner,[table]);
 const colorGroups=new Map<string,ColorGroupDef>();
 for(const row of rows('colorGroups')){
   const resolved=index?.resolveReference(owner,['colorGroups'],row.value);
   if(resolved?.kind==='unique')colorGroups.set(row.value,resolved.row.declaration.record.value as ColorGroupDef);
 }
 return {colorGroups,themeIds:new Set(rows('themes').map(row=>row.value)),pictureIds:new Set(rows('pics').map(row=>row.value))};
}

/** One authored-palette section, no player theme controls or global preview state.
 * Edits always start from its immutable rendered declaration and go through the
 * enclosing document's exact owner/revision/permission checked command. */
export function neoThemeFields(ctx:UIContext,p:Ports){
  const table=p.row.table,isGroup=table==='colorGroups',isEquipment=table==='colorEquipments',isDesign=table==='themeDesigns';
  const inlineOwner=['inits','areas','spots','enhancements','characterVariants','shops'].includes(table);
  if(!isGroup&&!isEquipment&&!isDesign&&!inlineOwner&&table!=='themes')return;
  const e=ctx.escapeHtml;
  const swatch=(value:string|undefined)=>value?`<span aria-label="颜色 ${e(value)}" style="display:inline-block;width:1.5em;height:1.5em;border-radius:4px;background-color:${e(value)};outline:1px solid currentColor"></span>`:'<small>无可解析颜色</small>';
  const equipmentGroupId=String(p.row.value.colorGroupId??'');
  const equipmentGroup=isEquipment&&p.editable&&equipmentGroupId?p.group(equipmentGroupId):undefined;
  const equipmentPreview=isEquipment?'<section class="neo-fields"><h3>配色装备来源</h3>'+neoValue(ctx,'equipped-group','色组',equipmentGroupId,'reference')+(equipmentGroup?groupPaletteForDisplay(equipmentGroup).map((slot,index)=>neoLine(ctx,'equipped-'+index,roleLabels[slot.role]??slot.role,'reference',swatch(literal(slot.color)),undefined,true)).join(''):'<small>未从当前可写作者来源取得可预览色组；不借用运行中颜色。</small>')+'</section>':'';
  if((isEquipment||inlineOwner||table==='themes'&&p.row.value.baseThemeId!==undefined)&&p.row.value.theme===undefined){
    return {html:`<div data-neo-theme-fields><p role="status" data-neo-theme-status></p>${equipmentPreview}<section class="neo-fields"><h3>内联局部主题</h3><p>尚无独立内联主题；已有主题引用与装备色组不受影响。</p>${p.editable&&!p.row.value.themeId?neoAction(ctx,'新增内联主题','data-neo-theme-create'):''}</section></div>`,bind(root:HTMLElement,signal:AbortSignal){root.addEventListener('click',event=>{const t=event.target;if(p.editable&&!p.row.value.themeId&&root.isConnected&&!signal.aborted&&t instanceof HTMLElement&&t.closest('[data-neo-theme-create]')){const error=p.commit('theme',{},root);const status=root.querySelector<HTMLElement>('[data-neo-theme-status]');if(error&&status)status.textContent=error;}},{signal});}};
  }
  const owner=(isGroup?p.row.value:p.row.value.theme) as unknown as Owner|undefined;
  if(!owner||typeof owner!=='object')return {html:'<p role="status">主题声明无效；未提供写入入口。</p>',bind(){}};
  const group=isGroup?owner as ColorGroupDef:undefined;
  const theme=isGroup?undefined:owner as ThemeDef;
  const slots=owner.paletteV2?.entries??[],legacy=group?.slots??theme?.palette??[];
  // A historical declaration does not acquire current source colors merely
  // because a matching ID is installed today. Its own literal/slot data are
  // available; referenced external palettes remain unpreviewed in read-only mode.
  const sourceGroup=p.editable&&theme?.colorGroupId?p.group(theme.colorGroupId):undefined;
  const resolved=resolveSlots([...slots,...(sourceGroup?namespaceGroupPalette(sourceGroup):[])],p.row.key);
  const disabled=p.editable?'':' disabled';
  const attrs=(action:string,index?:number,key?:string)=>`data-neo-theme-action="${e(action)}"${index===undefined?'':` data-index="${index}"`}${key===undefined?'':` data-key="${e(key)}"`}${disabled}`;
  const select=(action:string,current:string,values:readonly {id:string;label:string}[],index?:number)=>neoSelectControl(ctx,attrs(action,index),current,values);
  const input=(action:string,value:string,index?:number,key?:string)=>neoTextControl(ctx,attrs(action,index,key),value);
  const button=(action:string,label:string,index?:number,key?:string)=>p.editable?neoAction(ctx,label,attrs(action,index,key)):'';
  const paintSwatch=(paint:PaintColor)=>{const result=resolvePaintColor(paint,resolved,p.row.key,'编辑预览');if(!result.ok)return swatch(undefined);const color=serialize(result.value);return swatch(color.ok?color.value:undefined);};
  const move=(prefix:string,i:number,length:number)=>`${i>0?button(prefix+'-up','上移',i):''}${i<length-1?button(prefix+'-down','下移',i):''}${button(prefix+'-remove','移除',i)}`;
  const line=(key:string,label:string,body:string)=>neoLine(ctx,'theme-'+key,label,mode(p.editable),body,undefined,true);
  const section=(title:string,body:string)=>`<section class="neo-fields"><h3>${e(title)}</h3>${body}</section>`;
  const legacyRows=legacy.map((raw,i)=>{
    const value=typeof raw==='string'?raw:raw.color;
    if(owner.paletteV2)return line('legacy-'+i,`旧色槽 ${i+1}（保留）`,swatch(literal(value))+`<span>${e(value)}</span>`);
    return line('legacy-'+i,`色槽 ${i+1}`,swatch(literal(value))+(typeof raw==='string'?'':select('legacy-role',raw.role,paletteRoles.map(id=>({id,label:roleLabels[id]??id})),i))+input('legacy-color',value,i)+move('legacy',i,legacy.length));
  }).join('');
  const modernRows=slots.map((slot,i)=>line('slot-'+slot.id,`稳定色槽 ${i+1}`,
    `<span>${e(slot.id)}</span>`+paintSwatch(slot.color)+select('slot-role',slot.role??'',[{id:'',label:'未声明'},...paletteRoles.map(id=>({id,label:roleLabels[id]??id}))],i)+input('slot-color',paintLabel(slot.color),i)+select('slot-enabled',slot.enabled===false?'false':slot.enabled===true?'true':'',[{id:'',label:'默认启用'},{id:'true',label:'启用'},{id:'false',label:'保留但禁用'}],i)+move('slot',i,slots.length))).join('');
  const roleMap=owner.roleColors??{};
  const roleRows=Object.entries(roleMap).map(([key,value])=>line('role-'+key,roleLabels[key]??key,paintSwatch(value)+input('role-value',paintLabel(value),undefined,key)+button('role-remove','移除',undefined,key))).join('');
  const roleNew=roles.filter(key=>!own(roleMap,key));
  const addRole=p.editable&&roleNew.length?line('role-add','新增语义色覆盖',select('role-new',roleNew[0]!,roleNew.map(id=>({id,label:roleLabels[id]??id})))+button('role-add','新增')):'';
  const mapRows=(field:'tokens'|'nodes'|'theme',title:string)=>{
    const map:Record<string,string|undefined>=(field==='theme'?group?.theme:theme?.[field])??{};
    const rows=Object.entries(map).map(([key,value])=>line(field+'-'+key,key,swatch(literal(value??''))+input('map-value',value??'',undefined,field+':'+key)+button('map-remove','移除',undefined,field+':'+key))).join('');
    const available=roles.filter(id=>id!=='edge'&&id!=='icon'&&!own(map,id));
    const add=p.editable?(field==='nodes'?available.length?line(field+'-new','新增语义节点',neoSelectControl(ctx,`data-neo-theme-new="${field}"`,available[0]!,available.map(id=>({id,label:roleLabels[id]??id})))+button('map-add','新增',undefined,field)):'':line(field+'-new','新增变量键',neoTextControl(ctx,`data-neo-theme-new="${field}"`,'',{placeholder:'变量名'})+button('map-add','新增',undefined,field))):'';
    return section(title,rows+add);
  };
  const appearance=theme?section('主题来源与范围',line('group','引用色组',select('group',theme.colorGroupId??'',[{id:'',label:'未声明'},...(p.editable?p.rowsFor('colorGroups'):[]).map(x=>({id:x.value,label:x.label}))]))+line('reach','传播范围',select('reach',theme.reach??'',[{id:'',label:'默认'},{id:'self',label:'仅本项'},{id:'group',label:'本组'},{id:'subtree',label:'子树'}]))+line('ignored','忽略系统颜色底层',select('ignored',theme.systemColorLayerIgnored===undefined?'':String(theme.systemColorLayerIgnored),[{id:'',label:'未声明'},{id:'true',label:'是'},{id:'false',label:'否'}]))):'';
  const designTargets=isDesign&&p.editable?([['area','areas','区域'],['variant','characterVariants','角色差分'],['init','inits','世界线'],['enhancement','enhancements','强化']] as const).flatMap(([kind,table,label])=>p.rowsFor(table).map(row=>({id:`${kind}:${row.value}`,label:`${label} · ${row.label}`}))):[];
  const designScope=isDesign?section('目标实体',line('design-target','适用对象',select('design-target',String(p.row.value.entityKey??''),[{id:'',label:'不限（由持有关系决定）'},...designTargets]))):'';
  const legacyAdd=!owner.paletteV2&&legacy.length<6?button('legacy-add','添加旧色槽'):'';
  const modernAdd=(owner.paletteV2||!legacy.length)&&slots.length<6?button('slot-add',owner.paletteV2?'添加稳定色槽':'创建稳定色板'):'';
  const layerReport=(root:HTMLElement,message:string)=>{const node=root.querySelector<HTMLElement>('[data-neo-theme-status]');if(node)node.textContent=message;};
  const layers=theme?neoThemeLayers(ctx,theme,p.editable,()=>p.rowsFor('pics'),(field,value,root,localGroup)=>{
    const next=structuredClone(theme) as Record<string,unknown>;
    if(value===undefined)delete next[field];else next[field]=value;
    const error=p.commit('theme',next,root,localGroup);if(error)layerReport(root,error);
  },message=>{const root=layerRoot;if(root)layerReport(root,message);}):undefined;
  let layerRoot:HTMLElement|undefined;
  const emptyEquipmentTheme=(isEquipment||inlineOwner)&&Object.keys(owner).length===0;
  const html=`<div data-neo-theme-fields><p role="status" data-neo-theme-status></p>${equipmentPreview}${designScope}${appearance}${emptyEquipmentTheme?button('equipment-theme-remove','移除空内联主题'):''}${section('色板',legacyRows+legacyAdd+modernRows+modernAdd+(owner.paletteV2?'':legacy.length?'<p>当前旧色板保留原结构，不隐式转换。</p>':''))}${section('语义色覆盖',roleRows+addRole+'<small>颜色支持 #RRGGBB / #RRGGBBAA；引用稳定色槽使用 @slot:ID。</small>')}${group?mapRows('theme','旧主题变量'):mapRows('tokens','主题变量')+mapRows('nodes','语义节点')}${layers?.html??''}</div>`;
  return {html,bind(root:HTMLElement,signal:AbortSignal){
    for(const select of root.querySelectorAll<HTMLSelectElement>('select[data-neo-theme-action],select[data-neo-layer-action]')){
      const selected=select.querySelector<HTMLOptionElement>('option[selected]');
      if(selected&&select.value!==selected.value)select.value=selected.value;
    }
    layerRoot=root;layers?.bind(root,signal);
    const status=()=>root.querySelector<HTMLElement>('[data-neo-theme-status]');
    const report=(message:string)=>{const node=status();if(node)node.textContent=message;};
    const commit=(field:string,value:unknown,localGroup?:string)=>{
      if(signal.aborted||!root.isConnected||!p.editable)return;
      if(group){const error=p.commit(field,value,root,localGroup);if(error)report(error);return;}
      const next={...structuredClone(theme!)} as Record<string,unknown>;
      if(value===undefined)delete next[field];else next[field]=value;
      const error=p.commit('theme',next,root,localGroup);if(error)report(error);
    };
    const listChange=<T,>(current:readonly T[],action:string,index:number,added:()=>T,replace:(old:T)=>T)=>{
      const next=structuredClone([...current]);
      if(action==='add'){if(next.length>=6)throw Error('最多六个色槽。');next.push(added());return next;}
      if(!Number.isSafeInteger(index)||index<0||index>=next.length)throw Error('色槽位置无效。');
      if(action==='remove')next.splice(index,1);
      else if(action==='up'||action==='down'){const to=index+(action==='up'?-1:1);if(to<0||to>=next.length)throw Error('无法移动。');const [row]=next.splice(index,1);next.splice(to,0,row!);}
      else next[index]=replace(next[index]!);
      return next;
    };
    const change=(target:HTMLElement)=>{
      const action=target.dataset.neoThemeAction;if(!action||!p.editable||!target.closest('[data-neo-theme-fields]'))return;
      const write=(field:string,value:unknown)=>commit(field,value,professionalLocalGroup(target));
      const value=target instanceof HTMLInputElement||target instanceof HTMLSelectElement?target.value.trim():'';
      const index=Number(target.dataset.index),key=target.dataset.key??'';
      try{
        if(action==='design-target'&&isDesign){
          if(value){const colon=value.indexOf(':'),kind=value.slice(0,colon),id=value.slice(colon+1);
            const table=({area:'areas',variant:'characterVariants',init:'inits',enhancement:'enhancements'} as Record<string,DatapackListField|undefined>)[kind];
            if(!table||!p.rowsFor(table).some(row=>row.value===id))throw Error('主题设计目标不存在或不唯一。');}
          const error=p.commit('entityKey',value||undefined,root,professionalLocalGroup(target));if(error)report(error);return;
        }
        if(action==='equipment-theme-remove'&&emptyEquipmentTheme){const error=p.commit('theme',undefined,root);if(error)report(error);return;}
        if(action==='group'){if(value&&!p.group(value))throw Error('色组来源不可用或不唯一。');write('colorGroupId',value||undefined);return;}
        if(action==='reach'){write('reach',value||undefined);return;}
        if(action==='ignored'){write('systemColorLayerIgnored',value===''?undefined:value==='true');return;}
        if(action.startsWith('legacy-')){
          if(owner.paletteV2)return;const op=action.slice(7);
          if(op==='color'&&!literal(value))throw Error('请输入有效颜色。');
          const updated=listChange<string|ColorGroupSlot>(legacy,op,index,()=>group?{role:'accent',color:'#ffffff'}:'#ffffff',old=>typeof old==='string'?value:op==='role'?{...old,role:value as PaletteRole}:{...old,color:value});
          write(group?'slots':'palette',updated);return;
        }
        if(action.startsWith('slot-')){
          const op=action.slice(5);if(!owner.paletteV2&&legacy.length)return;
          const updated=listChange<Slot>(slots,op,index,()=>createPaletteSlot('#ffffff'),old=>{
            if(op==='color')return {...old,color:paintFromLabel(value)};
            if(op==='role'){const next={...old};if(value)next.role=value as PaletteRole;else delete next.role;return next;}
            if(op==='enabled'){const next={...old};if(value)next.enabled=value==='true';else delete next.enabled;return next;}
            return old;
          });write('paletteV2',{version:2,entries:updated});return;
        }
        if(action==='role-value'||action==='role-remove'||action==='role-add'){
          const next={...roleMap};const role=(action==='role-add'?root.querySelector<HTMLSelectElement>('[data-neo-theme-action="role-new"]')?.value:key) as Role|undefined;
          if(!role||!roles.includes(role))throw Error('未知语义色。');
          if(action==='role-remove')delete next[role];else if(action==='role-add'){if(own(next,role))return;next[role]={kind:'literal',hex:'#ffffff'};}else next[role]=paintFromLabel(value);
          write('roleColors',Object.keys(next).length?next:undefined);return;
        }
        if(action.startsWith('map-')){
          const colon=key.indexOf(':'),field=colon<0?key:key.slice(0,colon);
          if(!['tokens','nodes','theme'].includes(field))throw Error('未知变量组。');
          const mapKey=action==='map-add'?root.querySelector<HTMLInputElement|HTMLSelectElement>(`[data-neo-theme-new="${field}"]`)?.value.trim()??'':key.slice(colon+1);
          if(!mapKey||forbidden(mapKey))throw Error('变量键不能为空或保留键。');
          const next:Record<string,string|undefined>={...(field==='theme'?group?.theme:theme?.[field as 'tokens'|'nodes'])};
          if(action==='map-remove')delete next[mapKey];else if(action==='map-add'){if(own(next,mapKey))throw Error('变量键已存在。');next[mapKey]='#ffffff';}else next[mapKey]=value;
          write(field,Object.keys(next).length?next:undefined);
        }
      }catch(error){report(error instanceof Error?error.message:String(error));}
    };
    root.addEventListener('change',event=>{const node=event.target;if(node instanceof HTMLInputElement||node instanceof HTMLSelectElement)change(node);},{signal});
    root.addEventListener('click',event=>{const target=event.target;if(!(target instanceof HTMLElement))return;const node=target.closest<HTMLButtonElement>('button[data-neo-theme-action]');if(node&&root.contains(node))change(node);},{signal});
  }};
}
