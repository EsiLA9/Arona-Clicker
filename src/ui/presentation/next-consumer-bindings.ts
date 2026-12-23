import type { UIContext } from '../runtime/context';
import type { Role, Scheme, GroupSpec, ThemeSpec } from '../../engine/theme-next/types';
import type { Recipe } from '../../engine/theme-next/recipe-params';
import { resolveScheme } from '../../engine/theme-next/scheme';
import { serialize } from '../../engine/theme-next/color';
import { checked } from '../../engine/theme-next/types';
import type { SurfaceSpec, SurfaceState, SurfaceKey, Layer } from '../../engine/theme-next/surface-contract';
import { compileContentTheme } from '../../arona-clicker/services/presentation/next-theme-content';
import type { ThemeDef, ComponentPlacementDef } from '../../engine/types/theme';
import { resolveSurface, surfaceState, type ResolvedSurface, SurfaceResolver } from './next-surfaces';
import { compilePlan, type RenderPlan } from './next-render-plan';
import { resolveEntityPresentation } from '../components/presentation/entity-presentation';

/** Raw declaration only. DOM attributes below name business owners, never solved colors. */
export interface ThemeConsumerInput {
  display: {viewId:string;contentRevision:string;sessionRevision:number};
  local?:ThemeSpec<SurfaceSpec>;
  init?:ThemeSpec<SurfaceSpec>;
  groups:ReadonlyMap<string,GroupSpec>;
  definition?:ThemeDef;
  components?:readonly ComponentPlacementDef[];
}
function selectSpec(theme:ThemeSpec<SurfaceSpec>|undefined,hostId:string):SurfaceSpec|undefined {
  return theme?.surfaces.find(s=>s.hostId===hostId);
}
function ownTheme(ctx:UIContext,host:HTMLElement):ThemeDef|undefined {
  const kind=host.dataset.nextThemeKind, id=host.dataset.nextThemeId;
  if(kind==='spot'&&id){
    const spot=ctx.game.world.spots.get(id);
    return spot&&(resolveEntityPresentation(ctx,'spot',id)?.theme??spot.theme??{colorGroupId:spot.colorGroupId});
  }
  if(kind==='enhancement'&&id){
    const enhancement=ctx.game.registry.enhancements.get(id);
    return enhancement&&(resolveEntityPresentation(ctx,'enhancement',id)?.theme??enhancement.theme);
  }
  if(kind==='design'&&id)return ctx.game.registry.themeDesigns.get(id)?.theme;
  if(kind==='area'&&id)return ctx.game.registry.areas.get(id)?.theme;
  if(kind==='character'&&id){
    const character=ctx.game.registry.characterVariants.get(id);
    return character&&(character.theme??{colorGroupId:character.colorGroupId});
  }
  return;
}
/** One owner for the complete rendered session. Keep only bounded declaration
 * schemes; physical surfaces and render plans are invalidated with input/parent
 * revisions and never reconstructed from computed styles. */
export class ConsumerThemeCache {
  readonly surfaces=new SurfaceResolver();
  private roots=new Map<string,Scheme>();
  private entitySchemes=new WeakMap<Scheme,Map<string,{scheme:Scheme;spec:ThemeSpec<SurfaceSpec>}>>();
  private plans=new WeakMap<ResolvedSurface,RenderPlan>();
  root(input:ThemeConsumerInput,recipe:Recipe|undefined){
    const key=JSON.stringify([input.local,input.init,[...input.groups],recipe]);
    const previous=this.roots.get(key);
    if(previous)return previous;
    const result=resolveScheme(input,recipe);
    if(this.roots.size>=96)this.roots.delete(this.roots.keys().next().value!);
    this.roots.set(key,result);return result;
  }
  entity(parent:Scheme,key:string,build:()=>{scheme:Scheme;spec:ThemeSpec<SurfaceSpec>}){
    let map=this.entitySchemes.get(parent);
    if(!map){map=new Map();this.entitySchemes.set(parent,map);}
    const result=map.get(key);if(result)return result;
    const fresh=build();if(map.size>=192)map.delete(map.keys().next().value!);
    map.set(key,fresh);return fresh;
  }
  plan(surface:ResolvedSurface){
    let result=this.plans.get(surface);
    if(!result){result=compilePlan(surface);this.plans.set(surface,result);}
    return result;
  }
  clear(){this.roots.clear();this.entitySchemes=new WeakMap();this.plans=new WeakMap();this.surfaces.clear();}
}
/** One surface graph per rendered view. Unspecified entity themes inherit their parent. */
export function makeConsumerTheme(ctx:UIContext,input:ThemeConsumerInput,recipe?:Recipe,cache?:ConsumerThemeCache){
  const root=cache?.root(input,recipe)??resolveScheme(input,recipe), viewId=input.display.viewId;
  const resources={urlOf:(id:string)=>ctx.game.pics.urlOf(id),revision:input.display.contentRevision};
  function entity(theme:ThemeDef|undefined,parent:Scheme,id:string){
    if(!theme)return {scheme:parent,spec:undefined};
    const group=theme.colorGroupId?ctx.game.registry.colorGroups.get(theme.colorGroupId):undefined;
    const build=()=>{
      const result=compileContentTheme(theme,{type:'entity',id},input.display.contentRevision,group);
      const groups=new Map(input.groups);if(result.group)groups.set(result.group.id,result.group);
      return {scheme:resolveScheme({local:result.spec,init:input.init,groups,parent},recipe),spec:result.spec};
    };
    return cache?cache.entity(parent,JSON.stringify([id,theme,group,input.display.contentRevision,input.init?.revision]),build):build();
  }
  function resolveHost(key:SurfaceKey,parent:ResolvedSurface|undefined,state:SurfaceState='default',theme?:ThemeDef,role?:Role, scope?:string){
    const inherited=parent?.scheme??root;
    const local=entity(theme,inherited,key.instanceId);
    const authoredLocal=selectSpec(local.spec,key.hostId);
    const entityCanvas=key.hostId==='card'?selectSpec(local.spec,'global'):undefined;
    const global=selectSpec(input.local,key.hostId)??selectSpec(input.init,key.hostId);
    const declared=authoredLocal??(entityCanvas?.base.layers?.length?{...global,base:{...global?.base,...entityCanvas.base},hostId:key.hostId}:global);
    const scopeRoles:Record<string,unknown>={};
    if(scope){
      const names=scope.split('.');
      for(let i=1;i<=names.length;i++){
        const scoped=selectSpec(input.local,names.slice(0,i).join('.'))??selectSpec(input.init,names.slice(0,i).join('.'));
        Object.assign(scopeRoles,scoped?.base.roles);
      }
    }
    const painted=role??(key.hostId==='global'?'bg':key.hostId==='card'?'panel':key.hostId==='bubble'?'npcBubble':/^(leftPanel|centerPanel|rightPanel|header|footer)(?:$|\.)/.test(key.hostId)&&!/(?:\.action|\.button|\.tab)$/.test(key.hostId)?'panel':key.hostId.endsWith('.action')||key.hostId.endsWith('.button')||key.hostId.endsWith('.tab')?'active':undefined);
    // The authored list and the semantic base are one list, used identically by paint and contrast.
    const fill=painted&&(!declared?.base.clearBase)&&!declared?.base.layers?.some(l=>l.id==='system-color-background'||l.paint.kind==='empty')
      ? [{id:'@semantic-base',paint:{kind:'solid' as const,color:{kind:'role' as const,role:painted}}}] : [];
    const layers=[...fill,...(declared?.base.layers??[])];
    let spec:SurfaceSpec={...declared,hostId:key.hostId,parentHostId:parent?.key.hostId,geometry:{...declared?.geometry,positioned:key.hostId==='global'||declared?.geometry?.positioned||false},
      base:{...declared?.base,roles:{...scopeRoles,...declared?.base.roles},layers}};
    // Legacy state "inactive" means visible idle control. Hover and selected
    // controls receive semantic fill/ink rather than template-level forced darkness.
    const delta = state==='inactive'?'default':state;
    if(painted==='active'&&fill.length){
      const color=local.scheme.controls[delta].fill.value;
      const semantic:Layer={id:'@semantic-base',paint:{kind:'solid',color:{kind:'literal',hex:checked(serialize(color))}}};
      spec={...spec,base:{...spec.base,layers:[semantic,...(declared?.base.layers??[])]}};
    }
    return cache?cache.surfaces.resolveOne(key,parent,spec,state,resources,root,local.scheme):resolveSurface(key,parent,spec,state,resources,root,local.scheme);
  }
  const canvas=resolveHost({viewId,hostId:'global',instanceId:'canvas'},undefined);
  return {input,root,canvas,resolveHost,entity,resources,cache,geometryOf:(hostId:string)=>selectSpec(input.local,hostId)?.geometry??selectSpec(input.init,hostId)?.geometry??{}};
}
export type ConsumerTheme = ReturnType<typeof makeConsumerTheme>;

/** Stable business keys from existing UI contracts. Anonymous static controls use their
 * physical node identity, retained across local refresh and never an array index. */
const anonymous = new WeakMap<Element,string>();
let counter=0;
const businessAttributes=['data-next-instance','data-column-instance','data-flow-entry-key','data-upgrade','data-purchase-enh','data-remove-enh','data-collect-function','data-open-spot-gacha','data-open-spot-shop','data-park-init','data-retire-init-run','data-ui-spot-card','data-ui-enhancement-card','data-next-theme-id','data-tab','data-service','data-topbar-action','data-editor-key','id'];
function stableId(node:HTMLElement):string {
  const attributes=businessAttributes.flatMap(name=>node.hasAttribute(name)?[name+'='+node.getAttribute(name)]:[]);
  if(attributes.length)return attributes.join('&');
  if(!anonymous.has(node))anonymous.set(node,'host:'+ ++counter);
  return anonymous.get(node)!;
}
export interface ConsumerBinding {
  host:HTMLElement;
  parent?:ConsumerBinding;
  children:ConsumerBinding[];
  surface:ResolvedSurface;
  plan:RenderPlan;
  state:()=>SurfaceState;
  solve:(backing:ResolvedSurface|undefined)=>ResolvedSurface;
}
export function collectNextConsumerPlans(container:ParentNode,ctx:UIContext, parent?:ResolvedSurface):ConsumerBinding[] {
  if(!ctx.next)return [];
  const next=ctx.next, resolved=new Map<Element,ConsumerBinding>(),themes=new Map<Element,ConsumerTheme>(),handles=new Set<string>();
  // Next-only placements also exist on Legacy markup so switching never
  // requires remounting the conversation or invoking Legacy decorations.
  const hosts=Array.from(container.querySelectorAll<HTMLElement>('[data-theme-host-id],[data-next-host-id]'));
  for(const host of hosts){
    if(host.closest('[data-next-decoration]'))continue;
    let current=host.parentElement,ancestor:ConsumerBinding|undefined;
    let active=next;
    while(current){
      ancestor=resolved.get(current);
      if(ancestor){active=themes.get(current)??active;break;}
      current=current.parentElement;
    }
    const backing=ancestor?.surface??parent??next.canvas;
    const role:Role|undefined=host.classList.contains('chat-bubble-player')?'playerBubble':undefined;
    const business=host.closest<HTMLElement>('[data-flow-entry-key],[data-column-instance],[data-ui-spot-card],[data-ui-enhancement-card]')??host;
    let instance=backing.key.instanceId+'/'+stableId(business)+(business!==host?'/'+stableId(host):'');
    const hostId=host.dataset.nextHostId??host.dataset.themeHostId!;
    const unique=hostId+'|'+instance;
    if(handles.has(unique)){if(!anonymous.has(host))anonymous.set(host,'host:'+ ++counter);instance+='/'+anonymous.get(host);}
    handles.add(hostId+'|'+instance);
    const state=()=>surfaceState({disabled:host.hasAttribute('disabled')||host.dataset.themeState==='disabled',active:host.dataset.themeState==='active',inactive:host.dataset.themeState==='inactive',hover: host.matches(':hover')});
    let declaration=ownTheme(ctx,host);
    if(hostId==='preview'&&ctx.previewThemeInput){
      active=makeConsumerTheme(ctx,{...ctx.previewThemeInput,display:{...ctx.previewThemeInput.display,viewId:next.input.display.viewId}},next.root.recipe,next.cache);
      declaration=undefined;
    }
    const solve=(base:ResolvedSurface|undefined)=>active.resolveHost({viewId:next.input.display.viewId,hostId:hostId==='preview'&&ctx.previewThemeInput?'global':hostId,instanceId:instance},hostId==='preview'?undefined:base??parent??next.canvas,state(),declaration,role,host.dataset.themeScope);
    const surface=solve(backing);
    const binding:ConsumerBinding={host,parent:ancestor,children:[],state,solve,surface,plan:next.cache?.plan(surface)??compilePlan(surface)};
    ancestor?.children.push(binding);
    resolved.set(host,binding);themes.set(host,active);
  }
  return [...resolved.values()];
}
