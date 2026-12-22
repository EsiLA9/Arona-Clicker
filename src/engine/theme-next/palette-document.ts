/** Author input operations. Stable IDs are created at edit ingress, never from a slot's position.
 * Old literal-only lists remain readable until their owner explicitly saves its V2 draft. */
import { parseColor } from '../core/color';
import { serialize } from './color';
import { resolvePaintColor,resolveSlots } from './slots';
import { checked,roles, type Issue,type PaintColor,type PaletteRole,type PaletteSpecV2,type Role,type Slot } from './types';

type PaletteDocument={palette?:readonly string[];paletteV2?:PaletteSpecV2;paletteUiEnabled?:readonly boolean[];
  roleColors?:Partial<Record<Role,PaintColor>>};
type GroupDocument={slots:readonly {role:PaletteRole;color:string}[];paletteV2?:PaletteSpecV2;roleColors?:Partial<Record<Role,PaintColor>>};
type Document=PaletteDocument|GroupDocument;
export const newSlotId=()=> 'slot-'+globalThis.crypto.randomUUID();
function oldLiteral(value:string):PaintColor{
  const parsed=parseColor(value);
  return {kind:'literal',hex:parsed?checked(serialize(parsed)):value};
}
export function editablePalette(value:Document):PaletteSpecV2|undefined{
  if(value.paletteV2)return structuredClone(value.paletteV2);
  if('slots' in value)return {version:2,entries:value.slots.map(s=>({id:newSlotId(),color:oldLiteral(s.color),role:s.role}))};
  if(!value.palette)return;
  return {version:2,entries:value.palette.map((hex,i)=>({id:newSlotId(),color:oldLiteral(hex),...(value.paletteUiEnabled?.[i]===false?{enabled:false}:{})}))};
}
export function createPaletteSlot(hex='#ffffff',role?:PaletteRole):Slot {
  return {id:newSlotId(),color:oldLiteral(hex),...(role?{role}:{})};
}
export function copyPaletteSlot(slot:Slot):Slot {
  return {...structuredClone(slot),id:newSlotId()};
}
export const paintLabel=(color:PaintColor)=>color.kind==='slot'?'@slot:'+color.id:color.hex;
export const paintFromLabel=(value:string):PaintColor=>value.startsWith('@slot:')
  ?{kind:'slot',id:value.slice(6)}:oldLiteral(value);
const allowedRole=new Set(['primary','secondary','accent','highlight','shadow','edge']);
export function paletteDocumentIssues(value:Document,ownerId:string,extraSlots:readonly Slot[]=[]):Issue[]{
  if(value.paletteV2===undefined && value.roleColors===undefined)return [];
  const issues:Issue[]=[];
  const add=(code:string,path:string,refs:readonly string[]=[])=>issues.push({code,ownerId,path,refs});
  const palette=value.paletteV2;
  if(palette!==undefined&&(!palette||palette.version!==2||!Array.isArray(palette.entries)||palette.entries.length>6)){
    add('invalid-palette-version/size','paletteV2');return issues;
  }
  const validPaint=(v:unknown):v is PaintColor=>!!v&&typeof v==='object'&&
    (('kind' in v&&v.kind==='literal'&&'hex' in v&&typeof v.hex==='string'&&/^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v.hex))||
      ('kind' in v&&v.kind==='slot'&&'id' in v&&typeof v.id==='string'&&!!v.id));
  const slots=palette?.entries??[];
  for(const [index,s] of slots.entries()){
    if(!s||typeof s.id!=='string'||!s.id||s.id.length>256||!validPaint(s.color)||(s.role!==undefined&&!allowedRole.has(s.role))||
      (s.enabled!==undefined&&typeof s.enabled!=='boolean'))add('invalid-slot','paletteV2.entries.'+index);
  }
  if(issues.length)return issues;
  const resolved=resolveSlots([...slots,...extraSlots],ownerId);
  issues.push(...resolved.issues.filter(i=>i.code!=='slot-disabled'||i.refs.length>1));
  if(value.roleColors!==undefined&&(!value.roleColors||typeof value.roleColors!=='object'||Array.isArray(value.roleColors))){
    add('invalid-role-colors','roleColors');return issues;
  }
  for(const [role,paint] of Object.entries(value.roleColors??{})){
    if(!roles.includes(role as Role)||!validPaint(paint)){add('invalid-role-color','roleColors.'+role);continue;}
    const r=resolvePaintColor(paint,resolved,ownerId,'roleColors.'+role);
    if(!r.ok)issues.push(r.issue);
  }
  return issues;
}
function literals(palette:PaletteSpecV2,includeDisabled=false):{slot:Slot;color:string}[]{
  // UI-disabled entries remain available for editing/avatars; they cannot anchor generated UI.
  const resolved=resolveSlots(palette.entries.map(slot=>includeDisabled?{...slot,enabled:true}:slot),'legacy-literal-projection');
  return palette.entries.flatMap(slot=>{
    const color=resolved.values.get(slot.id);
    return color?[{slot,color:checked(serialize(color))}]:[];
  });
}
export function legacyThemePalette(value:PaletteDocument,includeDisabled=false):string[]|undefined{
  if(value.paletteV2)return literals(value.paletteV2,includeDisabled).map(x=>x.color);
  return value.palette?[...value.palette]:undefined;
}
export function legacyGroupSlots(group:GroupDocument,includeDisabled=false):{role:PaletteRole;color:string}[]{
  if(group.paletteV2)return literals(group.paletteV2,includeDisabled).map(({slot,color})=>({role:slot.role??'accent',color}));
  return [...group.slots];
}
/** Workbench can inspect unfinished unknown JSON, while the actual group contract stays typed.
 * Safe preview provides only well-formed authored colors; invalid declarations remain diagnosable. */
export function groupPaletteForDisplay(value:unknown):{role:PaletteRole;color:string}[]{
  if(!value||typeof value!=='object')return [];
  const record=value as Record<string,unknown>;
  const slots=Array.isArray(record.slots)?record.slots.flatMap((entry:unknown)=>{
    if(!entry||typeof entry!=='object'||!('role' in entry)||!('color' in entry)||
      typeof entry.role!=='string'||!allowedRole.has(entry.role)||typeof entry.color!=='string')return [];
    return [{role:entry.role as PaletteRole,color:entry.color}];
  }):[];
  if(record.paletteV2!==undefined){
    const candidate:GroupDocument={slots,paletteV2:record.paletteV2 as PaletteSpecV2};
    if(paletteDocumentIssues(candidate,'workbench').length===0)return legacyGroupSlots(candidate,true);
    return [];
  }
  return slots;
}
export function namespaceGroupPalette(group:GroupDocument&{id:string}):Slot[]{
  const namespace=(id:string)=>id.startsWith(group.id+'/')?id:group.id+'/'+id;
  return (group.paletteV2?.entries??[]).map(s=>({...s,id:namespace(s.id),color:s.color.kind==='slot'?{kind:'slot',id:namespace(s.color.id)}:s.color}));
}
export function legacyRoleColors(value:Document,group?:GroupDocument&{id:string}):Record<string,string>{
  const slots=resolveSlots([...(value.paletteV2?.entries??[]),...(group?namespaceGroupPalette(group):[])],'legacy-literal-projection');
  const out:Record<string,string>={};
  for(const [role,paint] of Object.entries(value.roleColors??{})){
    const r=resolvePaintColor(paint,slots,'legacy-literal-projection','roleColors.'+role);
    if(r.ok)out[role]=checked(serialize(r.value));
  }
  return out;
}
/** The old player controls may display positional fields in a working clone only.
 * Persisted documents always drop them when a V2 palette exists. */
export function withUserPaletteView<T extends PaletteDocument>(draft:T):T{
  const palette=draft.paletteV2??editablePalette(draft);
  if(!palette)return draft;
  const byId=new Map(literals(palette,true).map(v=>[v.slot.id,v.color]));
  return {...draft,paletteV2:palette,palette:palette.entries.map(s=>byId.get(s.id)??''),paletteUiEnabled:palette.entries.map(s=>s.enabled!==false)};
}
export function withoutLegacyPalette<T extends Document>(draft:T):T{
  if(!draft.paletteV2)return draft;
  const saved={...draft};
  if('slots' in saved)saved.slots=[];
  else {delete saved.palette;delete saved.paletteUiEnabled;}
  return saved;
}
