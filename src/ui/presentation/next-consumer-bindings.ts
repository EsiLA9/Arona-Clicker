import {finiteStates,canPrecomputeFollow,compileNativeFollow} from './next-native-follow';
import {BindingIssue,placementEdges} from './next-control-relations';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { Role, Scheme, GroupSpec, ThemeSpec, Samples, Color, Ink } from '../../engine/theme-next/types';
import type { Recipe } from '../../engine/theme-next/types';
import { applyRolePatch, resolveScheme } from '../../engine/theme-next/scheme';
import { checked } from '../../engine/theme-next/types';
import { literal, over, parseLiteral } from '../../engine/theme-next/color';
import { chooseInk } from '../../engine/theme-next/foreground';
import { resolvePaintColor } from '../../engine/theme-next/slots';
import { hostVisualContract, readHostIntent, readHostBacking, readHostFixedParts, type HostIntent, type BackingContribution, type HostVisualContract } from './host-visual-intent';
import type { SurfaceSpec, SurfaceState, SurfaceKey } from '../../engine/theme-next/surface-contract';
import { compileContentTheme } from '../../arona-clicker/services/presentation/next-theme-content';
import type { ThemeDef, ComponentPlacementDef, PaintPart, PaintPolicy, ThemeReach } from '../../engine/types/theme';
import { resolveSurface, surfaceState, type ResolvedSurface, type SurfaceBackdrop, SurfaceResolver } from './next-surfaces';
import { compilePlan, compileScopePlan, compileContentPlan, compileOwnPlan, bindRenderParts, type RenderPlan, type BoundPart } from './next-render-plan';
import { resolveEntityPresentation, type EntityPresentationReadContext } from '../components/presentation/entity-presentation';
import {buildControlForest,controlKey,scopeAt,resolvePaintOwnership,canUseFixedNativeState,type ControlNode,type ControlNodeInput,type ControlKind,type ControlRenderer,type ScopedSource,type SurfaceOwnership} from './next-control-forest';

export interface ThemeLookupContext extends EntityPresentationReadContext {
  game: EntityPresentationReadContext['game'] & {
    readonly world: Pick<GameReadModel['world'], 'spots'>;
    readonly registry: Pick<GameReadModel['registry'], 'enhancements'|'themeDesigns'|'areas'|'characterVariants'|'colorGroups'>;
    readonly pics: Pick<GameReadModel['pics'], 'urlOf'>;
  };
}
interface ThemePlanContext extends ThemeLookupContext {
  next?: ConsumerTheme;
  previewThemeInput?: ThemeConsumerInput;
}

export interface ThemeConsumerInput {
  display:{viewId:string;contentRevision:string;sessionRevision:number};
  local?:ThemeSpec<SurfaceSpec>;
  init?:ThemeSpec<SurfaceSpec>;
  groups:ReadonlyMap<string,GroupSpec>;
  definition?:ThemeDef;
  components?:readonly ComponentPlacementDef[];
}
function selectSpec(theme:ThemeSpec<SurfaceSpec>|undefined,hostId:string):SurfaceSpec|undefined {
  return theme?.surfaces.find(s=>s.hostId===hostId);
}
function ownTheme(ctx:ThemeLookupContext,host:HTMLElement):ThemeDef|undefined {
  const kind=host.dataset.nextThemeKind,id=host.dataset.nextThemeId;
  if(kind==='spot'&&id){
    const spot=ctx.game.world.spots.get(id);
    if(!spot)return;
    const selected=resolveEntityPresentation(ctx,'spot',id), slot=ctx.game.state.entityThemeSlots?.['spot:'+id];
    const fallback=spot.colorGroupId&&(!slot||slot.kind==='default')?{colorGroupId:spot.colorGroupId}:undefined;
    return selected?selected.theme??fallback:spot.theme??fallback;
  }
  if(kind==='enhancement'&&id){
    const enhancement=ctx.game.registry.enhancements.get(id);
    const selected=resolveEntityPresentation(ctx,'enhancement',id);
    return selected?selected.theme??undefined:enhancement?.theme;
  }
  if(kind==='design'&&id)return ctx.game.registry.themeDesigns.get(id)?.theme;
  if(kind==='area'&&id){const selected=resolveEntityPresentation(ctx,'area',id);return selected?selected.theme??undefined:ctx.game.registry.areas.get(id)?.theme;}
  if(kind==='character'&&id){
    const character=ctx.game.registry.characterVariants.get(id);
    if(!character)return;
    const selected=resolveEntityPresentation(ctx,'variant',id,{equippedEquipmentId:ctx.game.state.roster?.[id]?.colorEquipment}),slot=ctx.game.state.entityThemeSlots?.['variant:'+id];
    const fallback=character.colorGroupId&&(!slot||slot.kind==='default')?{colorGroupId:character.colorGroupId}:undefined;
    return selected?selected.theme??fallback:character.theme??fallback;
  }
}
interface ColorDeclaration {id:string;spec:ThemeSpec<SurfaceSpec>;group?:GroupSpec;reach:ThemeReach;}
const hasColorSource=(spec:ThemeSpec<SurfaceSpec>)=>!!spec.groupId||spec.palette.length>0||Object.keys(spec.roles).length>0;
/** The raw declarations are cache identities, never DOM keys. Separate surface
 * identity from the shared set of semantic decisions. */
export class ConsumerThemeCache {
  readonly surfaces=new SurfaceResolver();
  private roots=new Map<string,Scheme>();
  private entitySchemes=new WeakMap<Scheme,Map<string,Scheme>>();
  private declarations=new Map<string,ReturnType<typeof compileContentTheme>>();
  private plans=new WeakMap<ResolvedSurface,RenderPlan>();
  readonly counts={roots:0,local:0,plans:0,contentInk:0,contentPlans:0,scopePlans:0,specializedPlans:0};
  root(input:ThemeConsumerInput,recipe:Recipe|undefined){
    const chroma=(s:typeof input.local)=>s&&[s.id,s.groupId,s.palette,s.roles];
    const key=JSON.stringify([chroma(input.local),chroma(input.init),[...input.groups],recipe]);
    const old=this.roots.get(key);
    if(old)return old;
    const result=resolveScheme(input,recipe);this.counts.roots++;
    if(this.roots.size>=96)this.roots.delete(this.roots.keys().next().value!);
    this.roots.set(key,result);return result;
  }
  declaration(ctx:ThemeLookupContext,input:ThemeConsumerInput,theme:ThemeDef,id:string){
    const group=theme.colorGroupId?ctx.game.registry.colorGroups.get(theme.colorGroupId):undefined;
    const key=JSON.stringify([id,theme,group,input.display.contentRevision]);
    const old=this.declarations.get(key);if(old)return old;
    const fresh=compileContentTheme(theme,{type:'entity',id},input.display.contentRevision,group);
    if(this.declarations.size>=512)this.declarations.delete(this.declarations.keys().next().value!);
    this.declarations.set(key,fresh);return fresh;
  }
  entity(parent:Scheme,key:string,build:()=>Scheme){
    let map=this.entitySchemes.get(parent);
    if(!map){map=new Map();this.entitySchemes.set(parent,map);}
    const result=map.get(key);if(result)return result;
    const fresh=build();this.counts.local++;if(map.size>=192)map.delete(map.keys().next().value!);
    map.set(key,fresh);return fresh;
  }
  plan(surface:ResolvedSurface){
    let result=this.plans.get(surface);
    if(!result){result=compilePlan(surface);this.counts.plans++;this.plans.set(surface,result);}
    return result;
  }
  clear(){this.roots.clear();this.declarations.clear();this.entitySchemes=new WeakMap();this.plans=new WeakMap();this.surfaces.clear();}
}

export function makeConsumerTheme(ctx:ThemeLookupContext,input:ThemeConsumerInput,recipe?:Recipe,cache?:ConsumerThemeCache){
  const root=cache?.root(input,recipe)??resolveScheme(input,recipe);
  const resources={urlOf:(id:string)=>ctx.game.pics.urlOf(id),revision:input.display.contentRevision};
  function compileEntity(theme:ThemeDef|undefined,id:string){
    if(!theme)return;
    if(cache)return cache.declaration(ctx,input,theme,id);
    const group=theme.colorGroupId?ctx.game.registry.colorGroups.get(theme.colorGroupId):undefined;
    return compileContentTheme(theme,{type:'entity',id},input.display.contentRevision,group);
  }
  function applyDeclaration(parent:Scheme,declaration:ColorDeclaration):Scheme{
    if(!hasColorSource(declaration.spec))return parent;
    const build=()=>{
      const groups=new Map(input.groups);if(declaration.group)groups.set(declaration.group.id,declaration.group);
      return resolveScheme({local:declaration.spec,init:input.init,groups,parent},recipe);
    };
    return cache?cache.entity(parent,JSON.stringify([declaration.spec.id,declaration.spec.revision,declaration.spec.palette,declaration.spec.roles,declaration.spec.groupId,declaration.group,input.init?.revision]),build):build();
  }
  function entity(theme:ThemeDef|undefined,parent:Scheme,id:string){
    const result=compileEntity(theme,id);if(!result)return{scheme:parent,spec:undefined};
    return {scheme:applyDeclaration(parent,{spec:result.spec,group:result.group,id,reach:result.spec.reach??'subtree'}),spec:result.spec};
  }
  function selectSurface(hostId:string,entitySpec?:ThemeSpec<SurfaceSpec>,fallbackHostId?:string,inheritEntityCanvas=false):SurfaceSpec|undefined{
    const authoredLocal=selectSpec(entitySpec,hostId);
    const entityCanvas=inheritEntityCanvas?selectSpec(entitySpec,'global'):undefined;
    const exact=selectSpec(input.local,hostId)??selectSpec(input.init,hostId);
    // Only the outer column template supplies its optional general declaration.
    const generic=fallbackHostId?selectSpec(input.local,fallbackHostId)??selectSpec(input.init,fallbackHostId):undefined;
    const global=exact??(generic?{...generic,hostId}:undefined);
    return authoredLocal??(entityCanvas?.base.layers?.length?{...global,base:{...global?.base,...entityCanvas.base},hostId}:global);
  }
  interface BoundInputs {
    scheme:Scheme;entitySpec?:ThemeSpec<SurfaceSpec>;controlKind:ControlKind;ownership:SurfaceOwnership;
    provider?:{opacity:number;picId:string};scrim?:boolean;fallbackHostId?:string;contract?:HostVisualContract;inheritEntityCanvas?:boolean;sampleOverride?:Samples;decorationEdge?:'bottom';
  }
  function resolveHost(key:SurfaceKey,parent:SurfaceBackdrop|undefined,state:SurfaceState='default',theme?:ThemeDef,role?:Role,scope?:string,bound?:BoundInputs,variant?:SurfaceState){
    const local=bound?{scheme:bound.scheme,spec:bound.entitySpec}:entity(theme,parent?.scheme??root,key.instanceId);
    const declared=selectSurface(key.hostId,local.spec,bound?.fallbackHostId,bound?.inheritEntityCanvas);
    const scopeRoles:Record<string,unknown>={};
    if(scope){
      const names=scope.split('.');
      for(let i=1;i<=names.length;i++){
        const scoped=selectSpec(input.local,names.slice(0,i).join('.'))??selectSpec(input.init,names.slice(0,i).join('.'));
        Object.assign(scopeRoles,scoped?.base.roles);
      }
    }
    const painted=role??bound?.contract?.baseRole;
    const fill=painted&&(!declared?.base.clearBase)&&!declared?.base.layers?.some(l=>l.id==='system-color-background'||l.paint.kind==='empty')
      ? [{id:'@semantic-base',paint:{kind:'solid' as const,color:{kind:'role' as const,role:painted}}}] : [];
    const geometry=bound?.contract ? {
      ...declared?.geometry,
      cornerRadius:!bound.sampleOverride&&bound.contract.geometry.includes('radius')?declared?.geometry?.cornerRadius:undefined,
      skewXDeg:!bound.sampleOverride&&bound.contract.geometry.includes('backgroundSkew')?declared?.geometry?.skewXDeg:0,
      shape:bound.contract.geometry.includes('backgroundSkew')?declared?.geometry?.shape:undefined,
    } : declared?.geometry;
    const spec:SurfaceSpec={...declared,hostId:key.hostId,parentHostId:parent?.key.hostId,geometry,base:{...declared?.base,roles:{...scopeRoles,...declared?.base.roles},layers:[...fill,...(declared?.base.layers??[])]}};
    const context=bound&&{controlKind:bound.controlKind,ownership:bound.ownership,provider:bound.provider,scrim:bound.scrim,sampleOverride:bound.sampleOverride,decorationEdge:bound.decorationEdge};
    return cache?cache.surfaces.resolveOne(key,parent,spec,state,resources,root,local.scheme,context,variant):resolveSurface(key,parent,spec,state,resources,root,local.scheme,context);
  }
  return {input,root,resolveHost,entity,compileEntity,applyDeclaration,selectSurface,resources,cache,geometryOf:(hostId:string)=>selectSpec(input.local,hostId)?.geometry??selectSpec(input.init,hostId)?.geometry??{}};
}
export type ConsumerTheme = ReturnType<typeof makeConsumerTheme>;
/** One stable logical registration per actual drawing owner. Layout wrappers do not
 * become controls. Explicitly registered portals may use a different logical and
 * physical parent; neither relationship is guessed from CSS. */
const anonymous = new WeakMap<Element,string>();
let counter=0;
const anonymousId=(node:Element)=>{if(!anonymous.has(node))anonymous.set(node,'host:'+ ++counter);return anonymous.get(node)!;};
const businessAttributes=['data-next-instance','data-column-instance','data-flow-entry-key','data-upgrade','data-purchase-enh','data-remove-enh','data-collect-function','data-spot-function','data-open-spot-gacha','data-open-spot-shop','data-open-variant-training','data-variant-training-functionality','data-park-init','data-retire-init-run','data-ui-spot-card','data-ui-enhancement-card','data-column-action','data-workspace-navigation','data-service','data-topbar-action','data-editor-key','data-node-id','data-modal-action','id'];
function businessId(node:Element):string|undefined{
  const attributes=businessAttributes.flatMap(name=>node.hasAttribute(name)?[name+'='+node.getAttribute(name)]:[]);
  return attributes.length?attributes.join('&'):undefined;
}
const placementSelector='[data-column-instance],[data-flow-entry-key],[data-ui-spot-card],[data-ui-enhancement-card]';
function placementIdentity(host:HTMLElement):string{
  // An explicitly named placement scopes its business identity, not its DOM position.
  const business=businessId(host);
  if(!business)return anonymousId(host);
  const ancestors:string[]=[];
  for(let node=host.parentElement;node;node=node.parentElement)
    if(node.matches(placementSelector)){
      const id=businessId(node);
      if(id)ancestors.push(id);
    }
  return [...ancestors.reverse(),business].join('/');
}
export interface ConsumerBinding {
  placement:ThemePlacement;
  styleParent?:ConsumerBinding;
  resources:readonly string[];
  nativePlans?:Record<SurfaceState,RenderPlan>;
  nativeSurfaces?:Record<SurfaceState,ResolvedSurface>;
  declarationOwner?:HTMLElement;
  host:HTMLElement;
  node:ControlNode;
  parent?:ConsumerBinding;
  children:ConsumerBinding[];
  backing?:ConsumerBinding;
  backingChildren:ConsumerBinding[];
  styleChildren:ConsumerBinding[];
  surface?:ResolvedSurface;
  plan?:RenderPlan;
  /** Relation and real backing survive absent theme output. */
  samples:Samples;
  ownership:SurfaceOwnership;
  parts:readonly BoundPart[];
  committedState:SurfaceState;
  stateDriven:boolean;
  unconsumedVisual?:string;
  fixedInkRisk():Ink|{status:'unknown';reason:string;value:string}|undefined;
  colorSources:readonly ScopedSource<ColorDeclaration>[];
  exportedColors:readonly ScopedSource<ColorDeclaration>[];
  policySources:readonly ScopedSource<PaintPolicy>[];
  exportedPolicies:readonly ScopedSource<PaintPolicy>[];
  state:()=>SurfaceState;
  solve:(backing:Samples|undefined)=>BindingOutput;
}
export interface BindingOutput {samples:Samples;surface?:ResolvedSurface;plan?:RenderPlan;committedState:SurfaceState;}
export interface ThemePlacement {
  host:HTMLElement;
  hostId:string;
  instanceId:string;
  kind?:ControlKind;
  intent?:HostIntent;
  backingContribution?:BackingContribution;
  fallbackHostId?:string;
  fixedParts?:readonly PaintPart[];
  fixedInk?:string;
  scope?:boolean;
  physicalParent?:HTMLElement;
  group?:boolean;
  independent?:boolean;
  logicalParent?:HTMLElement;
  backing?:HTMLElement;
  opener?:HTMLElement|null;
  viewId?:string;
  styleParent?:HTMLElement;
  parts?:readonly HTMLElement[];
  sourcePath?:string;
  template?:'spot-gacha';
  renderer?:ControlRenderer;
  theme?:ConsumerTheme;
  scrim?:boolean;
}
export interface ConsumerForestOptions {
  exact?:boolean;
  hasExternalDependents?:(host:HTMLElement)=>boolean;
  placements?:readonly ThemePlacement[];
  root?:HTMLElement;
  canvas?:HTMLElement;
  selectorTheme?:(host:HTMLElement)=>ConsumerTheme|undefined;
  selectorPlan?:(surface:Pick<ResolvedSurface,'key'|'scheme'|'samples'|'resourceRevision'>,host:HTMLElement)=>RenderPlan;
  reuseParts?:(host:HTMLElement)=>readonly BoundPart[]|undefined;
}
export const markedHosts='[data-theme-host-id],[data-next-host-id]';
export function markedPlacement(host:HTMLElement):ThemePlacement {
  const hostId=host.dataset.nextHostId??host.dataset.themeHostId!;
  const intent=readHostIntent(host);
  const renderer=intent==='selector-node'?'selector-node':'standard';
  return {host,hostId,instanceId:placementIdentity(host),intent,backingContribution:readHostBacking(host),fallbackHostId:host.dataset.uiHostFallback,fixedParts:readHostFixedParts(host),fixedInk:host.dataset.uiHostFixedInk,renderer,group:host.dataset.nextControlGroup==='new'};
}
export function collectNextConsumerPlans(container:ParentNode,ctx:ThemePlanContext,parent?:ResolvedSurface,options:ConsumerForestOptions={}):ConsumerBinding[] {
  if(!ctx.next)return [];
  const next=ctx.next;
  type Draft={host:HTMLElement;placement:ThemePlacement;key:SurfaceKey;active:ConsumerTheme;entity?:ThemeSpec<SurfaceSpec>;hostEntity?:ThemeSpec<SurfaceSpec>;owner?:HTMLElement;group?:GroupSpec;kind:ControlKind;renderer:ControlRenderer;contract:HostVisualContract;declared?:SurfaceSpec};
  const candidates=new Map<HTMLElement,ThemePlacement>();
  for(const placement of options.placements??[]){
    if(candidates.has(placement.host))throw new BindingIssue('duplicate-control-instance','instance',{viewId:next.input.display.viewId,hostId:placement.hostId,instanceId:placement.instanceId});
    candidates.set(placement.host,placement);
  }
  const marked=markedHosts;
  const scan=(root:ParentNode)=>{
    for(const host of Array.from(root.querySelectorAll<HTMLElement>(marked))){
      if(candidates.has(host)||host.closest('[data-next-decoration],[data-next-card-picture]'))continue;
      candidates.set(host,markedPlacement(host));
    }
  };
  if(!options.exact)scan(container);
  if(!options.exact)for(const placement of options.placements??[])if(placement.host!==options.root&&placement.host!==options.canvas&&!container.contains(placement.host))scan(placement.host);
  const doc=container.nodeType===9?container as Document:container.ownerDocument!;
  const {nearest,edges,partOwner}=placementEdges(candidates,next.input.display.viewId,doc,options.root,options.canvas);
  const drafts=new Map<HTMLElement,Draft>();
  const inputByKey=new Map<string,Draft>();
  const activeThemes=new Map<HTMLElement,ConsumerTheme>(),assigning=new Set<HTMLElement>();
  function themeOf(host:HTMLElement):ConsumerTheme{
    const old=activeThemes.get(host);if(old)return old;
    if(assigning.has(host))throw Error('control-context-cycle '+placementIdentity(host));
    assigning.add(host);const placement=candidates.get(host)!;
    let theme=placement.theme;
    if(!theme&&(placement.intent??readHostIntent(host))==='preview'&&ctx.previewThemeInput)
      theme=makeConsumerTheme(ctx,{...ctx.previewThemeInput,display:{...ctx.previewThemeInput.display,viewId:next.input.display.viewId}},next.root.recipe,next.cache);
    if(!theme&&(placement.intent??readHostIntent(host))==='selector-node')theme=options.selectorTheme?.(host);
    if(!theme&&!placement.independent){
      const p=edges.get(host)?.logical;
      if(p&&p!==host)theme=themeOf(p);
    }
    theme??=next;activeThemes.set(host,theme);assigning.delete(host);return theme;
  }
  for(const [host,placement] of candidates){
    const intent=placement.intent??readHostIntent(host),contract=hostVisualContract(intent);
    const active=themeOf(host),renderer=placement.renderer??(intent==='selector-node'?'selector-node':'standard');
    const kind=host===options.root?'root':contract.kind;
    const key={viewId:next.input.display.viewId,hostId:intent==='preview'&&ctx.previewThemeInput?'global':placement.hostId,instanceId:placement.instanceId};
    const declaration=intent==='preview'?undefined:ownTheme(ctx,host);
    const id=host.dataset.nextThemeKind&&host.dataset.nextThemeId?host.dataset.nextThemeKind+':'+host.dataset.nextThemeId:key.hostId;
    const compiled=active.compileEntity(declaration,id);
    const draft={host,placement:{...placement,intent,fixedParts:placement.fixedParts??readHostFixedParts(host),fixedInk:placement.fixedInk??host.dataset.uiHostFixedInk},key,active,kind,renderer,contract,entity:compiled?.spec,group:compiled?.group};
    drafts.set(host,draft);
    const k=controlKey(key);if(inputByKey.has(k))throw Error('duplicate-control-instance '+k);
    inputByKey.set(k,draft);
  }
  // Entity host recipes configure physical components of that entity, not
  // every node inheriting its colors. A portal changes logical groups without
  // becoming a physical embedded Spot; isolated previews stop this lookup.
  for(const d of drafts.values()){
    let owner:Draft|undefined=d;
    while(owner&&!owner.entity&&!owner.placement.independent&&owner.kind!=='portal'){
      const p=nearest(owner.host.parentElement);owner=p?drafts.get(p):undefined;
    }
    d.hostEntity=owner?.entity;
    // An entity may gain its first host declaration after these controls mount.
    const potential=d.host.closest<HTMLElement>('[data-next-theme-kind][data-next-theme-id]');
    d.owner=potential&&candidates.has(potential)?potential:owner?.entity?owner.host:undefined;
    d.declared=d.host===options.root?undefined:d.active.selectSurface(d.key.hostId,d.hostEntity,d.placement.fallbackHostId,d.placement.intent==='card'||d.placement.intent==='image-card');
  }
  const keyOf=(element:HTMLElement|undefined)=>element&&drafts.get(element)?.key;
  const registrations:ControlNodeInput[]=[];
  const ownColor=new Map<string,ColorDeclaration[]>();
    function independent(d:Draft){return d.placement.independent||d.placement.intent==='preview'||d.placement.intent==='selector-node';}
  for(const [host,d] of drafts){
    const type=d.placement;
    const edge=edges.get(host)!;
    const themeParent=keyOf(edge.logical),backing=keyOf(edge.backing),styleParent=keyOf(edge.style);
    const sourceIds:string[]=[],colors:ColorDeclaration[]=[];
    if(d.entity&&hasColorSource(d.entity)){
      colors.push({spec:d.entity,group:d.group,reach:d.entity.reach??'subtree',id:d.entity.id});
      sourceIds.push(d.entity.id);
    }
    const local=d.declared?.localTheme;
    if(local){
      const spec={id:local.ownerId+':'+local.path,revision:JSON.stringify([local.reach,local.palette,local.roles]),palette:local.palette,roles:local.roles,surfaces:[],omitCanvasBase:false};
      const id=spec.id;colors.push({spec,reach:local.reach,id});sourceIds.push(id);
    }
    const id=controlKey(d.key);
    ownColor.set(id,colors);
    if(d.declared?.paintPolicy)sourceIds.push(d.declared.paintPolicySource?.path??d.key.hostId);
    registrations.push({key:d.key,kind:d.kind,themeParent,backingParent:backing,styleParent,newGroup:type.group||independent(d),sourceIds,policy:d.declared?.paintPolicy,renderer:d.renderer,capabilities:{...d.contract.capabilities,inherent:[...new Set([...(d.contract.capabilities.inherent??[]),...(type.fixedParts??[]).filter(p=>d.contract.capabilities.parts.includes(p))])],reconnect:d.contract.capabilities.reconnect&&host.dataset.nextControlReentry==='true'}});
  }
  const forest=buildControlForest(registrations);
  // First resolve logical chains. Physical composition is subsequently evaluated on its own graph.
  type Scope={effective:readonly ScopedSource<ColorDeclaration>[];exported:readonly ScopedSource<ColorDeclaration>[];policies:readonly ScopedSource<PaintPolicy>[];exportedPolicies:readonly ScopedSource<PaintPolicy>[];scheme:Scheme;ownership:SurfaceOwnership};
  const scopes=new Map<string,Scope>();
  for(const [id,node] of forest.nodes){
    const d=inputByKey.get(id)!;
    const prev=node.themeParent&&scopes.get(controlKey(node.themeParent));
    const local=ownColor.get(id)!.map(declaration=>({id:declaration.id,owner:node.key,groupRoot:node.groupRoot,reach:declaration.reach,declaration}));
    const colors=scopeAt(node,prev?.exported??[],local);
    const policy=d.declared?.paintPolicy;
    const ps=policy?[{id:d.declared?.paintPolicySource?.path??id,owner:node.key,groupRoot:node.groupRoot,reach:policy.reach??'self',declaration:policy}]:[];
    const policies=scopeAt(node,prev?.exportedPolicies??[],ps);
    // A carrier stores declarations, not a derived scheme. A real reader will
    // derive once from the effective chain, with the existing cache.
    let scheme:Scheme|undefined;
    scopes.set(id,{effective:colors.effective,exported:colors.exported,policies:policies.effective,exportedPolicies:policies.exported,
      get scheme(){return scheme??=colors.effective.reduce((value,s)=>d.active.applyDeclaration(value,s.declaration),d.active.root);},
      ownership:resolvePaintOwnership(node,policies.effective)});
  }
  const bindings=new Map<string,ConsumerBinding>();
  const rootSamples:Samples={colors:[next.root.roles.bg.value],confidence:next.root.roles.bg.value.a===1?'known':'unknown',causes:[]};
  const rootBacking=parent?.samples??rootSamples;
  function visualParts(d:Draft,s:Scope):readonly BoundPart[]{
    const intent=d.placement.intent!;
    if(d.contract.role==='structure'||s.ownership.mode==='own'||intent==='selector-node')return [];
    const allowed=new Set(s.ownership.themeParts);
    const out:BoundPart[]=[];
    const visit=(el:HTMLElement)=>{
      if(el.hasAttribute('data-next-decoration')||el.hasAttribute('data-next-card-picture'))return;
      const owner=partOwner(el);
      if(owner&&owner!==d.host)return; // another real boundary, never reach through it
      const kind=el.dataset.nextInk;
      if(owner===d.host&&(kind==='body'||kind==='muted'||kind==='icon'||kind==='edge')&&allowed.has(kind))out.push({kind,target:el});
      for(const child of el.children)visit(child as HTMLElement);
    };
    const reused=options.exact?options.reuseParts?.(d.host):undefined;
    if(reused)return reused.filter(p=>allowed.has(p.kind));
    for(const child of d.host.children)visit(child as HTMLElement);
    return out;
  }
  function compositeTemplate(d:Draft,base:Samples,own:boolean):Samples{
    if(d.placement.scrim)return {colors:base.colors.map(c=>checked(over(c,literal('#0f1e3073')))),confidence:'unknown',causes:[...base.causes,'modal-backdrop-blur']};
    const contribution=d.placement.backingContribution??d.contract.backing;
    if(own&&d.host.dataset.nextBackgroundProvider==='image'){
      if(Number(d.host.dataset.nextBackgroundOpacity??1)===0)return base;
      return {colors:base.colors,confidence:'unknown',causes:[...base.causes,'control-background:'+d.host.dataset.nextBackgroundPic]};
    }
    if(contribution.kind==='pass-through')return base;
    if(contribution.kind==='template'&&contribution.color){
      const fill=contribution.color;
      return fill.a===0?base:fill.a===1?{colors:[fill],confidence:'known',causes:[]}:{...base,colors:base.colors.map(c=>checked(over(c,fill)))};
    }
    if(!own&&contribution.kind==='theme-surface'&&!d.placement.fixedParts?.includes('background'))return base; // visual surface solve supplies its samples
    return {colors:base.colors,confidence:'unknown',causes:[...base.causes,contribution.kind==='unknown'&&contribution.reason?contribution.reason:'template-background:'+d.key.hostId]};
  }
  function compose(id:string):ConsumerBinding{
    const existing=bindings.get(id);if(existing)return existing;
    const d=inputByKey.get(id)!,node=forest.nodes.get(id)!,s=scopes.get(id)!;
    const backing=node.backingParent?compose(controlKey(node.backingParent)):undefined;
    const intent=d.placement.intent!;
    const scope=d.placement.scope??d.contract.scope;
    const own=s.ownership.mode==='own';
    const ordinarySurface=(d.contract.role==='surface'||d.contract.role==='specialized')&&intent!=='selector-node'&&!own&&s.ownership.themeParts.length>0;
    const content=d.contract.role==='content'&&intent!=='native'&&!own;
    const state=()=>surfaceState({disabled:d.host.hasAttribute('disabled')||d.host.dataset.themeState==='disabled',active:d.host.dataset.themeState==='active',inactive:d.host.dataset.themeState==='inactive',hover:(d.kind==='button'||!!d.declared?.states?.hover)&&d.host.matches(':hover')});
    const dependents=!!forest.backings.get(id)?.length||!!forest.styles.get(id)?.length||!!options.hasExternalDependents?.(d.host);
    const nativeState=canUseFixedNativeState(node,s.ownership,dependents);
    const parts=visualParts(d,s);
    const styleProvider=edges.get(d.host)?.style;
    const solveState=(base:Samples,requested:SurfaceState,variant?:SurfaceState)=>
      d.active.resolveHost(d.key,backing?{key:backing.node.key,samples:base,scheme:d.active.root}:parent,requested,undefined,d.contract.baseRole,d.host.dataset.themeScope,
      {scheme:s.scheme,entitySpec:d.hostEntity,controlKind:d.kind,ownership:s.ownership,
       provider:d.host.dataset.nextBackgroundProvider==='image'?{opacity:Number(d.host.dataset.nextBackgroundOpacity??1),picId:d.host.dataset.nextBackgroundPic!}:undefined,
       scrim:d.placement.scrim,contract:d.contract,inheritEntityCanvas:intent==='card'||intent==='image-card',sampleOverride:d.placement.fixedParts?.includes('background')?compositeTemplate(d,base,false):undefined,fallbackHostId:d.placement.fallbackHostId,decorationEdge:intent==='tabs'?'bottom':undefined},variant);
    const originalProject=(value:ResolvedSurface)=>bindRenderParts(scope?(next.cache?.plan(value)??compilePlan(value)):compilePlan(value,{scope:false}),parts,styleProvider);
    let nativePlans:Record<SurfaceState,RenderPlan>|undefined,nativeSurfaces:Record<SurfaceState,ResolvedSurface>|undefined,nativePlan:RenderPlan|undefined;
    const initialBase=backing?.samples??rootBacking;
    if(node.capabilities.nativeState==='finite-follow-css'&&s.ownership.mode==='follow'&&!dependents&&ordinarySurface&&!d.declared?.geometry?.skewXDeg&&!d.declared?.decoration){
      const initial=solveState(initialBase,'default','default');
      if(canPrecomputeFollow(initial)){
        const states=Object.fromEntries(finiteStates.map(x=>[x,x==='default'?initial:solveState(initialBase,x,x)])) as Record<SurfaceState,ResolvedSurface>;
        if(finiteStates.every(x=>canPrecomputeFollow(states[x]))){
          const plans=Object.fromEntries(finiteStates.map(x=>[x,originalProject(states[x])])) as Record<SurfaceState,RenderPlan>;
          const compiled=compileNativeFollow(plans);if(compiled){nativePlan=bindRenderParts(compiled,parts,styleProvider);nativePlans=plans;nativeSurfaces=states;}
        }
      }
    }
    function effectiveContentScheme(requested:SurfaceState):Scheme{
      const roles:Record<string,unknown>={};
      const names=d.host.dataset.themeScope?.split('.')??[];
      for(let i=1;i<=names.length;i++)Object.assign(roles,d.active.selectSurface(names.slice(0,i).join('.'))?.base.roles);
      return applyRolePatch(s.scheme,{...roles,...d.declared?.base.roles,...d.declared?.states?.[requested]?.roles},s.scheme.slots,d.key.hostId);
    }
    function solve(incoming:Samples|undefined):BindingOutput{
      const base=incoming??rootBacking;
      const requested=nativeState||nativePlan?'default':state();
      if(ordinarySurface){
        const surface=nativeSurfaces?.default??solveState(base,requested);
        return {surface,samples:surface.samples,plan:nativePlan??originalProject(surface),committedState:requested};
      }
      const samples=compositeTemplate(d,base,own);
      let plan:RenderPlan|undefined;
      if(intent==='selector-node'&&options.selectorPlan){
        if(next.cache)next.cache.counts.specializedPlans++;
        plan=bindRenderParts(options.selectorPlan({key:d.key,scheme:s.scheme,samples,resourceRevision:d.active.resources.revision},d.host),[],styleProvider);
      }else if(content){
        const part=intent==='muted'||intent==='icon'?intent:'body';
        const scheme=effectiveContentScheme(requested);
        const fixed=d.declared?.states?.[requested]?.fixedInk??d.declared?.base.fixedInk;
        let color:Color|undefined;
        if(fixed){
          const result=resolvePaintColor(fixed,scheme.slots,controlKey(d.key),'fixedInk');if(result.ok)color=result.value;
        }
        plan=compileContentPlan(d.key,scheme,samples,s.ownership,part,color,scope);
        if(plan){if(next.cache){next.cache.counts.contentInk++;next.cache.counts.contentPlans++;}plan=bindRenderParts(plan,[],styleProvider);}
      }else if(own&&d.contract.role!=='structure'&&d.contract.capabilities.own&&d.contract.capabilities.parts.length){if(next.cache)next.cache.counts.specializedPlans++;plan=bindRenderParts(compileOwnPlan(d.key,s.ownership.hasOwnBackground),[],styleProvider);}
      else if(scope&&!own){if(next.cache)next.cache.counts.scopePlans++;plan=bindRenderParts(compileScopePlan(d.key,s.scheme),[],styleProvider);}
      return {samples,plan,surface:undefined,committedState:requested};
    }
    const output=solve(initialBase);
    const resources=new Set<string>();
    if(d.host.dataset.nextBackgroundPic)resources.add(d.host.dataset.nextBackgroundPic);
    if(ordinarySurface&&!d.placement.fixedParts?.includes('background'))for(const block of [d.declared?.base,...Object.values(d.declared?.states??{})])for(const layer of block?.layers??[])if(layer.paint.kind==='image')resources.add(layer.paint.picId);
    let riskFor:Samples|undefined,risk:ReturnType<ConsumerBinding['fixedInkRisk']>;
    const binding:ConsumerBinding={nativePlans,nativeSurfaces,placement:d.placement,declarationOwner:d.owner,resources:[...resources],host:d.host,node,children:[],backing,backingChildren:[],styleChildren:[],
      ownership:s.ownership,parts,state,solve,
      fixedInkRisk(){
        const raw=d.placement.fixedInk;if(raw===undefined)return;
        if(riskFor===this.samples)return risk;
        riskFor=this.samples;
        const hex=/^#[0-9a-f]{3,4}$/i.test(raw)?'#'+Array.from(raw.slice(1),ch=>ch+ch).join(''):raw;
        const parsed=parseLiteral(hex);
        if(!parsed.ok)return risk={status:'unknown',reason:'template-fixed-ink-unparsed',value:raw};
        return risk=chooseInk(this.samples,parsed.value,s.scheme.recipe.textMin,true,'body');
      },stateDriven:ordinarySurface||content||intent==='selector-node'||own&&d.kind==='button'&&dependents,
      ...output,unconsumedVisual:d.contract.role==='structure'&&d.declared&&(d.declared.base.layers?.length||d.declared.geometry||d.declared.decoration)?'template-does-not-own-surface':undefined,colorSources:s.effective,exportedColors:s.exported,policySources:s.policies,exportedPolicies:s.exportedPolicies};
    bindings.set(id,binding);return binding;
  }
  for(const id of forest.nodes.keys())compose(id);
  for(const binding of bindings.values()){
    const p=binding.node.themeParent&&bindings.get(controlKey(binding.node.themeParent));
    binding.parent=p;
    p?.children.push(binding);
    binding.backing?.backingChildren.push(binding);
    if(binding.node.styleParent){binding.styleParent=bindings.get(controlKey(binding.node.styleParent));binding.styleParent?.styleChildren.push(binding);}
  }
  return [...bindings.values()];
}
