/** Content boundary only: old authored JSON in, independent Next declarations out.
 * No solved theme, CSSOM or DOM is admitted here. */
import { parseColor, toHex } from '../../../engine/core/color';
import { roles, type GroupSpec, type Issue, type LayerColor, type PaintColor, type Role, type Slot, type ThemeSpec } from '../../../engine/theme-next/types';
import type { Decoration, Layer, LayerPosition, PositionAxis, LocalThemeSource, Paint, Patch, SurfaceSpec, SurfaceState } from '../../../engine/theme-next/surface-contract';
import type { BackgroundLayerDef, ComponentPlacementDef, PresentationDef, PresentationDecorationDef, PresentationHostDef, ThemeDef } from '../../../engine/types/theme';
import type { ColorGroupDef } from '../../../data-services/contracts/color';
import { isThemeReach, themeScopeIssues } from '../../../engine/theme-next/scope-document';

export type ThemeOwner = { id:string; type:string; pack?:string; path?:string };
export type FieldMap = { source:string; target:string; rule:'direct'|'derived'|'default'|'rejected'|'shadowed'; raw?:unknown; winner?:string };
export type CompileOptions = {
  scopes?:Record<string,Partial<Record<string,string>>>;
  backgroundLayerOrder?:readonly string[];
  variant?:string;
  paletteUiEnabled?:readonly boolean[];
  groupOwner?:ThemeOwner;
};
export type CompiledTheme = {
  spec:ThemeSpec<SurfaceSpec>; issues:Issue[]; fieldMap:FieldMap[];
  group?:GroupSpec; components:readonly ComponentPlacementDef[];
  /** Authored non-paint metadata, retained without running the historical renderer. */
  presentationMetadata:Pick<PresentationDef,'infoItems'|'motions'|'states'|'panels'>;
};
const roleNames=new Set<string>(roles);
const aliases:Record<string,Role>={canvas:'bg',ink:'text',textDim:'muted',border:'line',panelAlt:'panelLight',primaryDim:'primaryStrong'};
const kebab=(s:string)=>s.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
const roleAliases:Record<string,Role>=Object.fromEntries(roles.flatMap(r=>[[r,r],[kebab(r),r]]));
Object.assign(roleAliases,aliases,{'text-dim':'muted','panel-alt':'panelLight','primary-dim':'primaryStrong'});
const knownRole=(s:string):Role|undefined=>roleNames.has(s)?s as Role:roleAliases[s];
const literal=(s:string):PaintColor|undefined=>{
  // Historic supported color syntax is converted only at this boundary.
  const c=parseColor(s);
  return c?{kind:'literal',hex:toHex(c)+(c.a===1?'':Math.round(c.a*255).toString(16).padStart(2,'0'))}:undefined;
};
function position(value?:string):LayerPosition|undefined {
  const words=(value??'').trim().toLowerCase().split(/\s+/);
  if(!words[0])return [.5,.5];
  if(words.length>2)return;
  const axis=(w:string)=>w==='left'||w==='right'?'x':w==='top'||w==='bottom'?'y':undefined;
  const coordinate=(w:string):PositionAxis|undefined=>{
    if(w==='center')return .5;
    if(w==='left'||w==='top')return 0;
    if(w==='right'||w==='bottom')return 1;
    const match=/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(%|px)$/.exec(w);
    if(!match)return;
    const n=Number(match[1]);if(!Number.isFinite(n))return;
    return match[2]==='px'?`${n}px`:n/100;
  };
  const [a,b]=words;const x=coordinate(a);
  if(x===undefined)return;
  if(b===undefined)return axis(a)==='y'?[.5,x]:[x,.5];
  const y=coordinate(b);if(y===undefined)return;
  if(axis(a)!=='y'&&axis(b)!=='x')return [x,y];
  // Two keywords can change order; a length or percentage is always X then Y.
  if((axis(a)||a==='center')&&(axis(b)||b==='center')&&axis(a)!=='x'&&axis(b)!=='y')return [y,x];
}
function parts(input:string):string[] {
  let depth=0,begin=0;const out:string[]=[];
  for(let i=0;i<input.length;i++){if(input[i]==='(')depth++;if(input[i]===')')depth--;if(input[i]===','&&depth===0){out.push(input.slice(begin,i).trim());begin=i+1}}
  out.push(input.slice(begin).trim());return out;
}
function angle(value:string):number|undefined {
  const table:Record<string,number>={'to top':0,'to right':90,'to bottom':180,'to left':270,'to top right':45,'to right top':45,'to bottom right':135,'to right bottom':135,'to bottom left':225,'to left bottom':225,'to top left':315,'to left top':315};
  if(value in table)return table[value];
  const m=/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(deg|turn|rad|grad)$/.exec(value);
  if(!m)return;
  const n=Number(m[1]);return n*({deg:1,turn:360,rad:180/Math.PI,grad:.9}[m[2]]!);
}
function mapRoleColor(value:string):LayerColor|undefined {
  const varName=/^var\(--(?:theme-node-|ac-)?([a-zA-Z][\w-]*)\)$/.exec(value.trim());
  if(varName){const role=knownRole(varName[1]);return role?{kind:'role',role}:undefined}
  return literal(value);
}
function gradient(value:string):Paint|undefined {
  const call=/^(linear|radial)-gradient\((.*)\)$/s.exec(value);
  if(!call)return;
  const p=parts(call[2]);if(p.length<2)return;
  let geometry:Extract<Paint,{kind:'gradient'}>['geometry']={kind:'linear',angle:180};
  const readStop=(s:string)=>{
    const m=/^(.*?)(?:\s+([+-]?\d+(?:\.\d+)?%))?$/.exec(s);
    if(!m)return;
    const color=mapRoleColor(m[1]);return color?{color,at:m[2]?Number.parseFloat(m[2])/100:undefined}:undefined
  };
  if(call[1]==='linear'){
    if(!readStop(p[0])) { const a=angle(p.shift()!);if(a===undefined)return;geometry={kind:'linear',angle:a} }
  }else{
    geometry={kind:'radial',center:[.5,.5]};
    if(!readStop(p[0])){
      const [descriptor,center]=p.shift()!.split(/\s+at\s+/);
      const [x,y]=position(center)??[];
      if(typeof x!=='number'||typeof y!=='number'||x<0||x>1||y<0||y>1)return;
      const match=/^(?:(circle|ellipse)\s*)?(closest-side|closest-corner|farthest-side|farthest-corner)?$/.exec(descriptor.trim());
      if(!match)return;geometry={kind:'radial',center:[x,y],shape:match[1] as 'circle'|'ellipse'|undefined,size:match[2]};
    }
  }
  const stops=p.map(readStop);if(stops.length<2||stops.some(s=>!s))return;
  const a=stops as {color:LayerColor;at?:number}[];
  a[0].at??=0;a[a.length-1].at??=1;
  for(let i=1;i<a.length;i++){
    if(a[i].at===undefined){let j=i;while(a[j].at===undefined)j++;const from=a[i-1].at!,to=a[j].at!;for(let h=i;h<j;h++)a[h].at=from+(to-from)*(h-i+1)/(j-i+1)}
    a[i].at=Math.max(a[i-1].at!,a[i].at!);
  }
  if(a.some(s=>s.at!<0||s.at!>1))return;
  return {kind:'gradient',geometry,stops:a.map(s=>({color:s.color,at:s.at!}))}
}

export function compileContentTheme(raw:ThemeDef,owner:ThemeOwner,revision:string,group?:ColorGroupDef,options:CompileOptions={}):CompiledTheme{
  const root=owner.path??'theme';const issues:Issue[]=[],fieldMap:FieldMap[]=[];
  const source=(path:string)=>{
    if(path.startsWith('group/')&&options.groupOwner){
      const g=options.groupOwner;return [g.pack??'session',g.type,g.id,path.slice('group/'.length)].join('/');
    }
    return [owner.pack??'session',owner.type,owner.id,root,path].filter(Boolean).join('/');
  };
  const issue=(code:string,path:string,refs:string[]=[])=>issues.push({code,ownerId:owner.id,path:source(path),refs});
  const record=(path:string,target:string,rule:FieldMap['rule'],raw?:unknown,winner?:string)=>fieldMap.push({source:source(path),target,rule,raw,winner});
  const reject=(path:string,raw:unknown,code='unsupported-field')=>{record(path,'', 'rejected',raw);issue(code,path,[JSON.stringify(raw)])};
  const scopeIssues=themeScopeIssues(raw,owner.id);
  for(const problem of scopeIssues){record(problem.path,'','rejected');issue(problem.code,problem.path,[...problem.refs]);}
  const scopeValid=(path:string)=>!scopeIssues.some(i=>i.path===path||i.path.startsWith(path+'/'));
  const color=(v:string,path:string)=>{const c=literal(v);if(!c)reject(path,v,'invalid-role-color');return c};
  function roleMap(values:Partial<Record<string,string>>|undefined,path:string):Partial<Record<Role,PaintColor>> {
    const out:Partial<Record<Role,PaintColor>>={};
    for(const [key,v] of Object.entries(values??{})){
      if(v===undefined)continue;const role=knownRole(key);
      // Historical bubble-specific foregrounds become semantic controls and are now solved from surface ink.
      if(['playerBubbleText','npcBubbleText'].includes(key)){record(path+'/'+key,'surface.ink','derived',v);continue}
      if(!role){reject(path+'/'+key,v);continue;}const c=color(v,path+'/'+key);if(c){out[role]=c;record(path+'/'+key,'roles/'+role,'direct',v)}
    }return out
  }
  const tokens=roleMap(raw.tokens as Record<string,string>|undefined,'tokens');
  const nodes=roleMap(raw.nodes as Record<string,string>|undefined,'nodes');
  for(const role of Object.keys(nodes) as Role[])if(tokens[role]){
    const losing=fieldMap.find(m=>m.target==='roles/'+role);if(losing){losing.rule='shadowed';losing.winner=source('nodes/'+role);issue('node-overrides-token','nodes/'+role,[losing.source,losing.winner])}
  }
  let palette:Slot[]=[];
  // Anonymous legacy slots are local to this palette revision, not to unrelated host edits.
  const paletteRevision=JSON.stringify([raw.palette,options.paletteUiEnabled]);
  for(const [i,v] of (raw.palette??[]).entries()){const c=color(v,'palette/'+i);if(c)palette.push({id:owner.id+'/legacy/'+paletteRevision+'/'+i,color:c,enabled:options.paletteUiEnabled?.[i]!==false});record('palette/'+i,'palette/'+i,'direct',v)}
  if(raw.paletteV2){
    palette=raw.paletteV2.entries.map((entry,i)=>{
      record('paletteV2/entries/'+i,'palette/'+entry.id,'direct',entry);
      return {...entry};
    });
    if(raw.palette)record('palette','palette','shadowed',raw.palette,'paletteV2');
  }
  const roleColors=raw.roleColors??{};
  for(const [role,v] of Object.entries(roleColors))record('roleColors/'+role,'roles/'+role,'direct',v);
  let compiledGroup:GroupSpec|undefined;
  if(group){
    const gp:Slot[]=[];
    for(const [i,s] of group.slots.entries()){
      const c=color(s.color,'group/slots/'+i+'/color');
      if(c)gp.push({id:group.id+'/legacy/'+JSON.stringify(group.slots)+'/'+i,color:c,role:s.role});
      record('group/slots/'+i,'groups/'+group.id+'/palette/'+i,'direct',s);
    }
    const groupRoles=roleMap(group.theme as Record<string,string>|undefined,'group/theme');
    const namespace=(id:string)=>id.startsWith(group.id+'/')?id:group.id+'/'+id;
    const ns=(color:PaintColor):PaintColor=>color.kind==='slot'?{kind:'slot',id:namespace(color.id)}:color;
    if(group.paletteV2){
      gp.splice(0,gp.length,...group.paletteV2.entries.map((entry,i)=>{
        record('group/paletteV2/entries/'+i,'groups/'+group.id+'/palette/'+namespace(entry.id),'direct',entry);
        return {...entry,id:namespace(entry.id),color:ns(entry.color)};
      }));
      record('group/slots','groups/'+group.id+'/palette','shadowed',group.slots,'group/paletteV2');
    }
    for(const [role,value] of Object.entries(group.roleColors??{})){
      if(value){groupRoles[role as Role]=ns(value);record('group/roleColors/'+role,'groups/'+group.id+'/roles/'+role,'direct',value);}
    }
    compiledGroup={id:group.id,palette:gp,roles:groupRoles};
    record('group/compositionType','group/compositionType','direct',group.compositionType);
    if(group.systemColorLayerIgnored!==undefined) record('group/systemColorLayerIgnored','omitCanvasBase','direct',group.systemColorLayerIgnored);
  }
  if(raw.colorGroupId){record('colorGroupId','groupId','direct',raw.colorGroupId);if(!group)issue('missing-group','colorGroupId',[raw.colorGroupId])}
  const layer=(d:BackgroundLayerDef,path:string):Layer|undefined=>{
    let paint:Paint|undefined;
    const pos=position(d.position);
    if(!pos){reject(path+'/position',d.position);return}
    switch(d.kind){
      case 'empty':paint={kind:'empty'};break;
      case 'solid':{const c=mapRoleColor(d.value);if(c)paint={kind:'solid',color:c};break;}
      case 'gradient':paint=gradient(d.value);break;
      case 'image':if(d.value&&!/[\x00-\x1f]/.test(d.value))paint={kind:'image',picId:d.value,fit:d.size==='contain'?'contain':'cover',position:pos};break;
    }
    if(!paint){reject(path+'/value',d.value,'invalid-layer-paint');return}
    const repeat=d.repeat as Layer['repeat'];
    if(repeat&&!['repeat','repeat-x','repeat-y','no-repeat','space','round'].includes(repeat)){reject(path+'/repeat',repeat);return}
    if(d.size&&!/^(?:(?:cover|contain)|(?:auto|(?:0|[0-9]+(?:\.[0-9]+)?(?:%|px|rem|em|vh|vw)))(?: (?:auto|(?:0|[0-9]+(?:\.[0-9]+)?(?:%|px|rem|em|vh|vw))))?)$/.test(d.size)){reject(path+'/size',d.size);return}
    if(d.blendMode&&!['normal','multiply','screen','overlay','darken','lighten','hard-light','soft-light','difference','exclusion','color','hue','saturation','luminosity','color-dodge','color-burn'].includes(d.blendMode)){reject(path+'/blendMode',d.blendMode);return}
    const result:Layer={id:d.id,paint,opacity:d.opacity,enabled:d.enabled,scale:d.scale,rotation:d.rotation,repeat,attachment:d.attachment,size:d.size,blendMode:d.blendMode,position:pos};
    for(const [key,v] of Object.entries(d)) record(path+'/'+key,'stack/'+(d.id??path)+'/'+key,'direct',v);
    return result;
  };
  const layers=(input:readonly BackgroundLayerDef[]|undefined,path:string)=>input?.flatMap((d,i)=>{const l=layer(d,path+'/'+i);return l?[l]:[]});
  const decoration=(d:PresentationDecorationDef|undefined,path:string):Decoration|undefined=>{
    if(!d)return;const c=d.color?mapRoleColor(d.color):undefined;
    if(d.color&&!c)reject(path+'/color',d.color);
    for(const [k,v] of Object.entries(d))record(path+'/'+k,'decoration/'+k,'direct',v);
    return {...d,color:c};
  };
  const fixedInk=(mode?:'auto'|'light'|'dark'):PaintColor|undefined=>mode&&mode!=='auto'?{kind:'literal',hex:mode==='light'?'#ffffff':'#172033'}:undefined;
  const surfaces:SurfaceSpec[]=[];
  const variant=raw.backgroundVariants?.find(v=>v.id===options.variant);
  raw.backgroundVariants?.forEach((v,i)=>record('backgroundVariants/'+i,'global/base/layers',v===variant?'direct':'shadowed',v,variant?.id??'background'));
  const global=raw.presentation?.hosts?.find(h=>h.id==='global');
  const globalLayers=global?.layers??variant?.layers??raw.background;
  if(raw.background)record('background','global/base/layers',global?.layers||variant?'shadowed':'direct',raw.background,global?.layers?'presentation/hosts/global/layers':variant?.id);
  const globalPath=global?.layers?'presentation/hosts/global/layers':variant?'backgroundVariants/'+raw.backgroundVariants!.indexOf(variant)+'/layers':'background';
  const globalSurface:SurfaceSpec={hostId:'global',base:{layers:layers(globalLayers,globalPath),order:global?.layerOrder??options.backgroundLayerOrder,clearBase:raw.systemColorLayerIgnored??group?.systemColorLayerIgnored??false}};
  surfaces.push(globalSurface);
  const hostNames=new Set<string>();
  function fromLocalTheme(h:PresentationHostDef,path:string):LocalThemeSource|undefined{
    const local=h.localTheme;if(!local||!scopeValid(path))return;
    const palette=local.paletteV2?.entries??[],roles=local.roleColors??{};
    if(!palette.length&&!Object.keys(roles).length)return;
    record(path,'surface/'+h.id+'/localTheme','direct',local);
    return {ownerId:owner.id,path:source(path),revision,reach:local.reach??'self',
      palette:structuredClone(palette),roles:structuredClone(roles)};
  }
  function fromHost(h:PresentationHostDef,path:string):SurfaceSpec{
    const states:Partial<Record<SurfaceState,Patch>>={};
    for(const [state,p] of Object.entries(h.states??{})){
      if(!p)continue;const sp=path+'/states/'+state;
      states[state as SurfaceState]={layers:layers(p.layers,sp+'/layers'),order:p.layerOrder,decoration:decoration(p.decoration,sp+'/decoration'),fixedInk:fixedInk(p.textColorMode)};
      record(sp,'surface/'+h.id+'/states/'+state,'direct',p);
    }
    const localTheme=fromLocalTheme(h,path+'/localTheme');
    const policyPath=path+'/paintPolicy';
    const paintPolicy=h.paintPolicy&&scopeValid(policyPath)?structuredClone(h.paintPolicy):undefined;
    if(paintPolicy)record(policyPath,'surface/'+h.id+'/paintPolicy','direct',paintPolicy);
    return {hostId:h.id,parentHostId:h.parent,
      ...(localTheme?{localTheme}:{}),
      ...(paintPolicy?{paintPolicy,paintPolicySource:{ownerId:owner.id,path:source(policyPath),revision}}:{}),geometry:{shape:h.shape,cornerRadius:h.cornerRadius,skewXDeg:h.skewXDeg},decoration:decoration(h.decoration,path+'/decoration'),
      base:{layers:layers(h.layers,path+'/layers'),order:h.layerOrder,opacity:h.opacity,fixedInk:fixedInk(h.textColorMode)},states}
  }
  for(const [i,h] of (raw.presentation?.hosts??[]).entries()){
    const path='presentation/hosts/'+i;
    if(!h||typeof h.id!=='string'||hostNames.has(h.id))continue;
    hostNames.add(h.id);
    const spec=fromHost(h,path);record(path,'surface/'+h.id,'direct',h);
    if(h.id==='global'){surfaces[0]={...spec,base:{...spec.base,...Object.fromEntries(Object.entries(globalSurface.base).filter(([,v])=>v!==undefined))}};continue}
    surfaces.push(spec);
  }
  // Old panels/regions are raw declarations; explicit host fields supersede only same field.
  for(const [i,p] of (raw.presentation?.panels??[]).entries()){
    const idx=surfaces.findIndex(s=>s.hostId===p.region),base:Patch={layers:layers(p.layers,'presentation/panels/'+i+'/layers'),opacity:p.opacity};
    if(idx<0)surfaces.push({hostId:p.region,base});else surfaces[idx]={...surfaces[idx],base:{...base,...Object.fromEntries(Object.entries(surfaces[idx].base).filter(([,v])=>v!==undefined))}};
    record('presentation/panels/'+i,'surface/'+p.region,'direct',p); // panel header/empty state metadata available below.
  }
  const regions=new Map<string,BackgroundLayerDef[]>();
  for(const l of raw.presentation?.layers??[]){const items=regions.get(l.region)??[];items.push(l);regions.set(l.region,items)}
  for(const [region,defs] of regions){
    const i=surfaces.findIndex(s=>s.hostId===region),stack=layers(defs,'presentation/layers/'+region);
    if(i<0)surfaces.push({hostId:region,base:{layers:stack}});else if(!surfaces[i].base.layers)surfaces[i]={...surfaces[i],base:{...surfaces[i].base,layers:stack}};
  }
  for(const [scope,rs] of Object.entries(options.scopes??{})){
    const converted=roleMap(rs,'scopes/'+scope),i=surfaces.findIndex(s=>s.hostId===scope);
    if(i<0)surfaces.push({hostId:scope,base:{roles:converted}});else surfaces[i]={...surfaces[i],base:{...surfaces[i].base,roles:converted}};
  }
  if(raw.systemColorLayerIgnored!==undefined)record('systemColorLayerIgnored','omitCanvasBase','direct',raw.systemColorLayerIgnored);
  const components=raw.presentation?.components??[];
  components.forEach((c,i)=>record('presentation/components/'+i,'components/'+c.id,'direct',c));
  const presentationMetadata={infoItems:raw.presentation?.infoItems,motions:raw.presentation?.motions,states:raw.presentation?.states,panels:raw.presentation?.panels};
  for(const [key,v] of Object.entries(presentationMetadata))if(v!==undefined)record('presentation/'+key,'presentationMetadata/'+key,'direct',v);
  const reach=isThemeReach(raw.reach)?raw.reach:undefined;
  if(reach)record('reach','reach','direct',reach);
  return {spec:{id:owner.id,revision,...(reach?{reach}:{}),groupId:raw.colorGroupId,palette,roles:{...tokens,...nodes,...roleColors},surfaces,omitCanvasBase:globalSurface.base.clearBase??false},issues,fieldMap,group:compiledGroup,components,presentationMetadata};
}

/** Source owner caches a bounded number of raw declaration adaptations. Identity must include
 * raw author/session values as well as revision: a draft may change without a new pack revision.
 * No DOM or computed colors enter the cache. */
export class ThemeContentCompileCache {
  private readonly values=new Map<string,CompiledTheme>();
  compile(raw:ThemeDef,owner:ThemeOwner,revision:string,group?:ColorGroupDef,options:CompileOptions={}):CompiledTheme {
    const key=JSON.stringify([raw,owner,revision,group,options]);
    const cached=this.values.get(key);
    if(cached){this.values.delete(key);this.values.set(key,cached);return cached;}
    const compiled=structuredClone(compileContentTheme(raw,owner,revision,group,options));
    this.values.set(key,compiled);
    if(this.values.size>96){const oldest=this.values.keys().next().value;if(oldest!==undefined)this.values.delete(oldest)}
    return compiled;
  }
  clear(){this.values.clear()}
}
