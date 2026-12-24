import { SYSTEM_DEFAULT_PRIMARY,SYSTEM_DEFAULT_THEME_ID } from '../core/theme-defaults';
import { deriveControls,deriveRoles,selectAnchors } from './recipe';
import { defaultRecipe,roleParameters,validateRecipe } from './recipe-params';
import { resolvePaintColor,resolveSlots } from './slots';
import { checked,roles,type Recipe,type SlotResolution,type Anchor,type AnchorSelection,type Candidate,type Color,type Control,type Decision,type GroupSpec,type Issue,type Origin,
  type PaintColor,type Role,type Scheme,type SchemeInput,type Slot,type State,type ThemeSpec } from './types';

type Tier=Origin['tier'];
type RoleCandidate={value?:Color;origin:Origin;issue?:Issue};
function origin(ownerId:string,field:string,tier:Tier,method:Origin['method'],slotId?:string):Origin{
  return {ownerId,field,tier,method,...(slotId!==undefined?{slotId}:{})};
}
function explicit(paint:PaintColor|undefined,slots:SlotResolution,ownerId:string,field:string,tier:Tier):RoleCandidate{
  const location=origin(ownerId,field,tier,'explicit',paint?.kind==='slot'?paint.id:undefined);
  if(!paint)return {origin:location};
  const result=resolvePaintColor(paint,slots,ownerId,field);
  return result.ok?{origin:location,value:result.value}:{origin:location,issue:result.issue};
}
function entries(slots:readonly Slot[],resolved:SlotResolution,ownerId:string):Anchor[]{
  return slots.flatMap(slot=>{
    const value=resolved.values.get(slot.id);
    return value===undefined?[]:[{id:slot.id,value,ownerId,role:slot.role}];
  });
}
type TierResult={
  explicit:Record<Role,RoleCandidate>;derived:Record<Role,RoleCandidate>;selection?:AnchorSelection;
  issues:Issue[];slots:SlotResolution;
};
function resolveTier(theme:ThemeSpec|undefined,tier:Tier,groups:ReadonlyMap<string,GroupSpec>,recipe:Recipe):TierResult{
  const owner=theme?.id??tier,group=theme?.groupId?groups.get(theme.groupId):undefined;
  const localSlots=theme?.palette??[],groupSlots=group?.palette??[];
  const slots=resolveSlots([...localSlots,...groupSlots],owner);
  const issues=[...slots.issues];
  if(theme?.groupId&&!group)issues.push({code:'group-missing',ownerId:owner,path:'groupId',refs:[theme.groupId]});
  const declared={} as TierResult['explicit'];
  const derived={} as TierResult['derived'];
  for(const role of roles)declared[role]=explicit(theme?.roles[role],slots,owner,'roles.'+role,tier);
  const groupDeclared=explicit(group?.roles?.primary,slots,group?.id??owner,'roles.primary',tier);
  const locals=entries(localSlots,slots,owner),others=entries(groupSlots,slots,group?.id??owner);
  const anchor=(declared:RoleCandidate,ownerId:string):Anchor|undefined=>declared.value===undefined?undefined:{
    value:declared.value,id:declared.origin.slotId??ownerId+'/primary',ownerId,role:'primary'};
  const candidates=[
    {anchor:anchor(declared.primary,owner),reason:'explicit-primary',id:owner+'/roles.primary',issue:declared.primary.issue},
    {anchor:locals.find(a=>a.role==='primary'),reason:'local-primary-slot',id:owner+'/primary-slot'},
    {anchor:locals[0],reason:'local-first-slot',id:owner+'/first-slot'},
    {anchor:anchor(groupDeclared,group?.id??owner),reason:'group-explicit-primary',id:(group?.id??owner)+'/roles.primary',issue:groupDeclared.issue},
    {anchor:others.find(a=>a.role==='primary'),reason:'group-primary-slot',id:(group?.id??owner)+'/primary-slot'},
    {anchor:others[0],reason:'group-first-slot',id:(group?.id??owner)+'/first-slot'},
  ];
  const winner=candidates.find(c=>c.anchor);
  const primary=winner?.anchor;
  if(groupDeclared.issue)issues.push(groupDeclared.issue);
  const selection=primary?{...selectAnchors(primary,[...locals,...others],recipe),
    primary:{anchor:primary,reason:winner!.reason,rejected:candidates.filter(c=>c!==winner)
      .map(c=>({id:c.anchor?.id??c.id,reason:c.issue?.code??(c.anchor?'lower-precedence':'no-valid-candidate')}))}}:undefined;
  const colors=selection?deriveRoles(selection,recipe):undefined;
  for(const role of roles){
    // Group explicit roles are part of local's group definition, not copied into local declaration.
    // They can provide a missing role when no independent local anchor exists; a local anchor
    // deliberately wins over its group's generated/default colors.
    const groupRole=explicit(group?.roles?.[role],slots,group?.id??owner,'roles.'+role,tier);
    if(groupRole.issue)issues.push(groupRole.issue);
    const localAnchor=primary?.ownerId===owner;
    const used=selection?.[roleParameters[role].slot].anchor;
    derived[role]=!localAnchor&&groupRole.value!==undefined?groupRole:{
      value:colors?.[role],origin:origin(used?.ownerId??owner,'roles.'+role,tier,'derived',used?.id)
    };
  }
  return {explicit:declared,derived,selection,issues,slots};
}
const systemTheme:ThemeSpec={id:SYSTEM_DEFAULT_THEME_ID,revision:'1',palette:[],roles:{primary:{kind:'literal',hex:SYSTEM_DEFAULT_PRIMARY}},surfaces:[],omitCanvasBase:false};
function choose(candidates:RoleCandidate[]):Decision{
  const selected=candidates.findIndex(c=>c.value!==undefined);
  if(selected<0)throw Error('No valid system color');
  const chain:Candidate[]=candidates.map((c,i)=>({origin:c.origin,status:i===selected?'selected':c.issue?'invalid':c.value===undefined?'missing':'skipped',issue:c.issue,
    reason:i===selected?'first-valid-candidate':c.issue?.code??(c.value?'lower-precedence':'not-declared/no-anchor')}));
  const used=candidates[selected];
  return {value:used.value!,origin:used.origin,chain,issues:candidates.flatMap(c=>c.issue?[c.issue]:[])};
}
function controlsOf(r:Record<Role,Decision>,recipe:Recipe):{controls:Record<State,Control>;issues:Issue[]}{
  const derived=deriveControls(Object.fromEntries(roles.map(k=>[k,r[k].value])) as Record<Role,Color>,recipe);
  const issues:Issue[]=[],controls={} as Record<State,Control>;
  for(const state of Object.keys(derived) as State[]){
    const d=derived[state],src=state==='active'?r.active:state==='disabled'?r.panel:r.panelLight;
    const from=(value:Color,field:string,base=src):Decision=>({value,origin:{...base.origin,field:'controls.'+state+'.'+field,method:'derived'},issues:base.issues});
    if(d.distanceLimited)issues.push({code:'state-distance-limited',ownerId:src.origin.ownerId,path:'controls.'+state,refs:[]});
    controls[state]={fill:state==='active'?r.active:state==='default'?r.panelLight:from(d.fill,'fill'),border:d.distanceLimited?from(d.border,'border',r.edge):r.edge,ink:r.text};
  }
  return {controls,issues};
}
/** Resolve each role independently; omission and invalid data are distinct from alpha zero. */
export function resolveScheme(input:SchemeInput,recipe:Recipe=input.parent?.recipe??defaultRecipe):Scheme{
  checked(validateRecipe(recipe));
  const groups=input.groups??new Map<string,GroupSpec>();
  const local=resolveTier(input.local,'local',groups,recipe);
  const init=resolveTier(input.init,'init',groups,recipe);
  const sys=resolveTier(systemTheme,'system',groups,recipe);
  const chosen={} as Record<Role,Decision>;
  for(const k of roles){
    const p=input.parent?.roles[k];
    chosen[k]=choose([local.explicit[k],local.derived[k],...(p?[{origin:p.origin,value:p.value}]:[]),init.explicit[k],init.derived[k],sys.derived[k]]);
  }
  const {controls,issues}=controlsOf(chosen,recipe);
  return {roles:chosen,controls,recipe,slots:input.local?local.slots:input.parent?.slots??local.slots,
    selection:local.selection??input.parent?.selection??init.selection??sys.selection,
    issues:[...local.issues,...init.issues,...(input.parent?.issues??[]),...Object.values(chosen).flatMap(d=>d.issues),...issues]};
}
const surfacePatches=new WeakMap<Scheme,Map<string,Scheme>>();
/** Surface patches are NOT independent themes: override only named roles and inherit all others. */
export function applyRolePatch(parent:Scheme,patch:Partial<Record<Role,PaintColor>>,slots:SlotResolution=parent.slots,ownerId='surface'):Scheme{
  if(!roles.some(role=>patch[role]!==undefined))return parent;
  // The same role declaration in the same effective scheme is one semantic
  // result; surface instances maintain their own sampling and diagnostics.
  const cacheKey=slots===parent.slots?JSON.stringify([ownerId,roles.map(role=>patch[role])]):undefined;
  let cache=cacheKey?surfacePatches.get(parent):undefined;
  if(cacheKey){
    const previous=cache?.get(cacheKey);if(previous)return previous;
    if(!cache){cache=new Map();surfacePatches.set(parent,cache);}
  }
  const chosen={...parent.roles},issues=[...parent.issues];
  for(const k of roles){
    const paint=patch[k];
    if(!paint)continue;
    const cand=explicit(paint,slots,ownerId,'roles.'+k,'local');
    if(cand.issue)issues.push(cand.issue);
    chosen[k]=choose([cand,{origin:parent.roles[k].origin,value:parent.roles[k].value}]);
  }
  const controls=controlsOf(chosen,parent.recipe);
  const result={...parent,roles:chosen,controls:controls.controls,issues:[...issues,...controls.issues]};
  if(cache&&cacheKey){if(cache.size>=256)cache.delete(cache.keys().next().value!);cache.set(cacheKey,result);}
  return result;
}
