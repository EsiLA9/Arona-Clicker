import {finiteStates,canPrecomputeFollow,compileNativeFollow} from './next-native-follow';
import {BindingIssue,placementEdges} from './next-control-relations';
import type { UIContext } from '../runtime/context';
import type { Role, Scheme, GroupSpec, ThemeSpec } from '../../engine/theme-next/types';
import type { Recipe } from '../../engine/theme-next/recipe-params';
import { resolveScheme } from '../../engine/theme-next/scheme';
import type { SurfaceSpec, SurfaceState, SurfaceKey } from '../../engine/theme-next/surface-contract';
import { compileContentTheme } from '../../arona-clicker/services/presentation/next-theme-content';
import type { ThemeDef, ComponentPlacementDef, PaintPart, PaintPolicy, ThemeReach } from '../../engine/types/theme';
import { resolveSurface, surfaceState, type ResolvedSurface, SurfaceResolver } from './next-surfaces';
import { compilePlan, type RenderPlan } from './next-render-plan';
import { resolveEntityPresentation } from '../components/presentation/entity-presentation';
import {buildControlForest,controlKey,scopeAt,resolvePaintOwnership,canUseFixedNativeState,type ControlNode,type ControlNodeInput,type ControlKind,type ControlRenderer,type Capabilities,type ScopedSource,type SurfaceOwnership} from './next-control-forest';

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
function ownTheme(ctx:UIContext,host:HTMLElement):ThemeDef|undefined {
  const kind=host.dataset.nextThemeKind,id=host.dataset.nextThemeId;
  if(kind==='spot'&&id){
    const spot=ctx.game.world.spots.get(id);
    return spot&&(resolveEntityPresentation(ctx,'spot',id)?.theme??spot.theme??(spot.colorGroupId?{colorGroupId:spot.colorGroupId}:undefined));
  }
  if(kind==='enhancement'&&id){
    const enhancement=ctx.game.registry.enhancements.get(id);
    return enhancement&&(resolveEntityPresentation(ctx,'enhancement',id)?.theme??enhancement.theme);
  }
  if(kind==='design'&&id)return ctx.game.registry.themeDesigns.get(id)?.theme;
  if(kind==='area'&&id)return ctx.game.registry.areas.get(id)?.theme;
  if(kind==='character'&&id){
    const character=ctx.game.registry.characterVariants.get(id);
    return character&&(character.theme??(character.colorGroupId?{colorGroupId:character.colorGroupId}:undefined));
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
  readonly counts={roots:0,local:0,plans:0};
  root(input:ThemeConsumerInput,recipe:Recipe|undefined){
    const chroma=(s:typeof input.local)=>s&&[s.id,s.groupId,s.palette,s.roles];
    const key=JSON.stringify([chroma(input.local),chroma(input.init),[...input.groups],recipe]);
    const old=this.roots.get(key);
    if(old)return old;
    const result=resolveScheme(input,recipe);this.counts.roots++;
    if(this.roots.size>=96)this.roots.delete(this.roots.keys().next().value!);
    this.roots.set(key,result);return result;
  }
  declaration(ctx:UIContext,input:ThemeConsumerInput,theme:ThemeDef,id:string){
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

export function makeConsumerTheme(ctx:UIContext,input:ThemeConsumerInput,recipe?:Recipe,cache?:ConsumerThemeCache){
  const root=cache?.root(input,recipe)??resolveScheme(input,recipe), viewId=input.display.viewId;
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
  function selectSurface(hostId:string,entitySpec?:ThemeSpec<SurfaceSpec>):SurfaceSpec|undefined{
    const authoredLocal=selectSpec(entitySpec,hostId);
    const entityCanvas=hostId==='card'?selectSpec(entitySpec,'global'):undefined;
    const exact=selectSpec(input.local,hostId)??selectSpec(input.init,hostId);
    // Base panel declaration is applied at the one actual outer column.
    const panelId=/^(leftPanel|centerPanel|rightPanel)(?:\.[^.]+)+$/.exec(hostId)?.[1];
    const generic=panelId&&!/\.(action|button|tab|tabs)$/.test(hostId)?selectSpec(input.local,panelId)??selectSpec(input.init,panelId):undefined;
    const global=exact??(generic?{...generic,hostId}:undefined);
    return authoredLocal??(entityCanvas?.base.layers?.length?{...global,base:{...global?.base,...entityCanvas.base},hostId}:global);
  }
  interface BoundInputs {
    scheme:Scheme;entitySpec?:ThemeSpec<SurfaceSpec>;controlKind:ControlKind;ownership:SurfaceOwnership;
    provider?:{opacity:number;picId:string};scrim?:boolean;
  }
  function resolveHost(key:SurfaceKey,parent:ResolvedSurface|undefined,state:SurfaceState='default',theme?:ThemeDef,role?:Role,scope?:string,bound?:BoundInputs,variant?:SurfaceState){
    const local=bound?{scheme:bound.scheme,spec:bound.entitySpec}:entity(theme,parent?.scheme??root,key.instanceId);
    const declared=selectSurface(key.hostId,local.spec);
    const scopeRoles:Record<string,unknown>={};
    if(scope){
      const names=scope.split('.');
      for(let i=1;i<=names.length;i++){
        const scoped=selectSpec(input.local,names.slice(0,i).join('.'))??selectSpec(input.init,names.slice(0,i).join('.'));
        Object.assign(scopeRoles,scoped?.base.roles);
      }
    }
    const painted=role??(key.hostId==='global'?'bg':key.hostId==='card'||key.hostId==='narration'||key.hostId==='modal.panel'?'panel':key.hostId==='bubble'?'npcBubble':/^(leftPanel|centerPanel|rightPanel|header|footer)(?:$|\.)/.test(key.hostId)&&!/(?:\.action|\.button|\.tab)$/.test(key.hostId)?'panel':key.hostId.endsWith('.action')||key.hostId.endsWith('.button')||key.hostId.endsWith('.tab')?'active':undefined);
    const fill=painted&&(!declared?.base.clearBase)&&!declared?.base.layers?.some(l=>l.id==='system-color-background'||l.paint.kind==='empty')
      ? [{id:'@semantic-base',paint:{kind:'solid' as const,color:{kind:'role' as const,role:painted}}}] : [];
    let spec:SurfaceSpec={...declared,hostId:key.hostId,parentHostId:parent?.key.hostId,geometry:{...declared?.geometry,positioned:key.hostId==='global'||declared?.geometry?.positioned||false},base:{...declared?.base,roles:{...scopeRoles,...declared?.base.roles},layers:[...fill,...(declared?.base.layers??[])]}};
    const context=bound&&{controlKind:bound.controlKind,ownership:bound.ownership,provider:bound.provider,scrim:bound.scrim};
    return cache?cache.surfaces.resolveOne(key,parent,spec,state,resources,root,local.scheme,context,variant):resolveSurface(key,parent,spec,state,resources,root,local.scheme,context);
  }
  return {input,root,get canvas(){return resolveHost({viewId,hostId:'global',instanceId:'fallback-canvas'},undefined);},resolveHost,entity,compileEntity,applyDeclaration,selectSurface,resources,cache,geometryOf:(hostId:string)=>selectSpec(input.local,hostId)?.geometry??selectSpec(input.init,hostId)?.geometry??{}};
}
export type ConsumerTheme = ReturnType<typeof makeConsumerTheme>;
/** One stable logical registration per actual drawing owner. Layout wrappers do not
 * become controls. Explicitly registered portals may use a different logical and
 * physical parent; neither relationship is guessed from CSS. */
const anonymous = new WeakMap<Element,string>();
let counter=0;
const anonymousId=(node:Element)=>{if(!anonymous.has(node))anonymous.set(node,'host:'+ ++counter);return anonymous.get(node)!;};
const businessAttributes=['data-next-instance','data-column-instance','data-flow-entry-key','data-upgrade','data-purchase-enh','data-remove-enh','data-collect-function','data-open-spot-gacha','data-open-spot-shop','data-open-variant-training','data-variant-training-functionality','data-park-init','data-retire-init-run','data-ui-spot-card','data-ui-enhancement-card','data-column-action','data-workspace-navigation','data-service','data-topbar-action','data-editor-key','data-node-id','data-modal-action','id'];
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
  surface:ResolvedSurface;
  plan:RenderPlan;
  colorSources:readonly ScopedSource<ColorDeclaration>[];
  exportedColors:readonly ScopedSource<ColorDeclaration>[];
  policySources:readonly ScopedSource<PaintPolicy>[];
  exportedPolicies:readonly ScopedSource<PaintPolicy>[];
  state:()=>SurfaceState;
  solve:(backing:ResolvedSurface|undefined)=>ResolvedSurface;
  project:(surface:ResolvedSurface)=>RenderPlan;
}
export interface ThemePlacement {
  host:HTMLElement;
  hostId:string;
  instanceId:string;
  kind?:ControlKind;
  paint?:boolean;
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
  selectorPlan?:(surface:ResolvedSurface,host:HTMLElement)=>RenderPlan;
}
const allParts=['background','backgroundEffect','decoration','edge','body','muted','icon','protection'] as const satisfies readonly PaintPart[];
function templateCapabilities(host:HTMLElement,kind:ControlKind,paint:boolean,template?:ThemePlacement['template']):Capabilities {
  if(template==='spot-gacha')return {id:'spot-gacha-'+kind,own:true,parts:kind==='portal'?[]:allParts,take:[],nativeState:kind==='button'?'finite-follow-css':undefined};
  if(kind==='selector-node')return {id:'selector-node',parts:allParts,take:allParts,own:true,requestedRoles:['primary','panel','warning','line','muted','icon','text']};
  const image=host.dataset.nextBackgroundProvider==='image'&&!!host.dataset.nextBackgroundPic&&!!host.querySelector('[data-next-card-picture]');
  const bodyParts:PaintPart[]=['body','muted','icon','protection'];
  const paintParts:PaintPart[]=['background','backgroundEffect','decoration'];
  const edge=kind==='button'||host.querySelector('[data-next-ink="edge"]')||image;
  const parts=[...bodyParts,...(paint?paintParts:[]),...(edge&&paint?['edge' as const]:[])];
  const nativeState=kind==='button'&&host.tagName==='BUTTON'?(host.id==='theme-palette-btn'?'finite-follow-css':host.classList.contains('mini-action')?'fixed-css':undefined):undefined;
  const own=(kind==='button'&&host.classList.contains('mini-action'))||image;
  return {id:image?'image-card':kind,parts,take:image?['background','backgroundEffect']:[],own,reconnect:host.dataset.nextControlReentry==='true',ownBackground:image,nativeState};
}
export const markedHosts='[data-theme-host-id],[data-next-host-id]';
export function markedPlacement(host:HTMLElement):ThemePlacement {
  const hostId=host.dataset.nextHostId??host.dataset.themeHostId!;
  const renderer=host.dataset.nextControlRenderer==='selector-node'?'selector-node':host.dataset.nextControlRenderer==='custom'?'custom':'standard';
  return {host,hostId,instanceId:placementIdentity(host),renderer,group:host.dataset.nextControlGroup==='new'||hostId==='card'||hostId==='header'||host.hasAttribute('data-column-instance')};
}
export function collectNextConsumerPlans(container:ParentNode,ctx:UIContext,parent?:ResolvedSurface,options:ConsumerForestOptions={}):ConsumerBinding[] {
  if(!ctx.next)return [];
  const next=ctx.next;
  type Draft={host:HTMLElement;placement:ThemePlacement;key:SurfaceKey;active:ConsumerTheme;entity?:ThemeSpec<SurfaceSpec>;hostEntity?:ThemeSpec<SurfaceSpec>;owner?:HTMLElement;group?:GroupSpec;kind:ControlKind;renderer:ControlRenderer;paint:boolean;declared?:SurfaceSpec};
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
  const {nearest,edges}=placementEdges(candidates,next.input.display.viewId,doc,options.root,options.canvas);
  const drafts=new Map<HTMLElement,Draft>();
  const inputByKey=new Map<string,Draft>();
  const activeThemes=new Map<HTMLElement,ConsumerTheme>(),assigning=new Set<HTMLElement>();
  function themeOf(host:HTMLElement):ConsumerTheme{
    const old=activeThemes.get(host);if(old)return old;
    if(assigning.has(host))throw Error('control-context-cycle '+placementIdentity(host));
    assigning.add(host);const placement=candidates.get(host)!;
    let theme=placement.theme;
    if(!theme&&placement.hostId==='preview'&&ctx.previewThemeInput)
      theme=makeConsumerTheme(ctx,{...ctx.previewThemeInput,display:{...ctx.previewThemeInput.display,viewId:next.input.display.viewId}},next.root.recipe,next.cache);
    if(!theme&&placement.renderer==='selector-node')theme=options.selectorTheme?.(host);
    if(!theme&&!placement.independent){
      const p=edges.get(host)?.logical;
      if(p&&p!==host)theme=themeOf(p);
    }
    theme??=next;activeThemes.set(host,theme);assigning.delete(host);return theme;
  }
  for(const [host,placement] of candidates){
    const active=themeOf(host),renderer=placement.renderer??'standard';
    const kind=placement.kind??(renderer==='selector-node'?'selector-node':renderer==='custom'?'custom':host.tagName.toLowerCase()==='button'||/\.(action|button|tab)$/.test(placement.hostId)?'button':'surface');
    const paint=placement.paint??renderer==='standard';
    const key={viewId:next.input.display.viewId,hostId:placement.hostId==='preview'&&ctx.previewThemeInput?'global':placement.hostId,instanceId:placement.instanceId};
    const declaration=placement.hostId==='preview'?undefined:ownTheme(ctx,host);
    const id=host.dataset.nextThemeKind&&host.dataset.nextThemeId?host.dataset.nextThemeKind+':'+host.dataset.nextThemeId:key.hostId;
    const compiled=active.compileEntity(declaration,id);
    const draft={host,placement,key,active,kind,renderer,paint,entity:compiled?.spec,group:compiled?.group};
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
    d.declared=d.host===options.root?undefined:d.active.selectSurface(d.key.hostId,d.hostEntity);
  }
  const keyOf=(element:HTMLElement|undefined)=>element&&drafts.get(element)?.key;
  const registrations:ControlNodeInput[]=[];
  const ownColor=new Map<string,ColorDeclaration[]>();
    function independent(d:Draft){return d.placement.independent||d.placement.hostId==='preview'||d.renderer==='selector-node';}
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
    registrations.push({key:d.key,kind:d.kind,themeParent,backingParent:backing,styleParent,newGroup:type.group||independent(d),sourceIds,policy:d.declared?.paintPolicy,renderer:d.renderer,capabilities:templateCapabilities(host,d.kind,d.paint,type.template)});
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
    const scheme=colors.effective.reduce((scheme,s)=>d.active.applyDeclaration(scheme,s.declaration),d.active.root);
    scopes.set(id,{effective:colors.effective,exported:colors.exported,policies:policies.effective,exportedPolicies:policies.exported,scheme,ownership:resolvePaintOwnership(node,policies.effective)});
  }
  const bindings=new Map<string,ConsumerBinding>();
  function compose(id:string):ConsumerBinding{
    const existing=bindings.get(id);if(existing)return existing;
    const d=inputByKey.get(id)!,node=forest.nodes.get(id)!,s=scopes.get(id)!;
    const backing=node.backingParent?compose(controlKey(node.backingParent)):undefined;
    const role:Role|undefined=d.host.classList.contains('chat-bubble-player')?'playerBubble':undefined;
    const state=()=>surfaceState({disabled:d.host.hasAttribute('disabled')||d.host.dataset.themeState==='disabled',active:d.host.dataset.themeState==='active',inactive:d.host.dataset.themeState==='inactive',hover:(d.kind==='button'||!!d.declared?.states?.hover)&&d.host.matches(':hover')});
    const dependents=!!forest.backings.get(id)?.length||!!forest.styles.get(id)?.length||!!options.hasExternalDependents?.(d.host);
    const nativeState=canUseFixedNativeState(node,s.ownership,dependents);
    // A structural refresh while the pointer is over a fixed own leaf also
    // retains its one state-independent plan. The live state is queried separately.
    const solveState=(base:ResolvedSurface|undefined,requested:SurfaceState,variant?:SurfaceState)=>d.active.resolveHost(d.key,base??(options.canvas?undefined:parent??next.canvas),requested,undefined,role,d.host.dataset.themeScope,
      {scheme:s.scheme,entitySpec:d.hostEntity,controlKind:d.kind,ownership:s.ownership,
       provider:d.host.dataset.nextBackgroundProvider==='image'?{opacity:Number(d.host.dataset.nextBackgroundOpacity??1),picId:d.host.dataset.nextBackgroundPic!}:undefined,
       scrim:d.placement.scrim},variant);
    const originalProject=(value:ResolvedSurface)=>d.renderer==='selector-node'&&options.selectorPlan?options.selectorPlan(value,d.host):d.paint?next.cache?.plan(value)??compilePlan(value):compilePlan(value,{paint:false});
    let nativePlans:Record<SurfaceState,RenderPlan>|undefined,nativeSurfaces:Record<SurfaceState,ResolvedSurface>|undefined,nativePlan:RenderPlan|undefined;
    if(node.capabilities.nativeState==='finite-follow-css'&&s.ownership.mode==='follow'&&!dependents&&d.paint&&!d.declared?.geometry?.skewXDeg&&!d.declared?.decoration){
      const initial=solveState(backing?.surface,'default','default');
      if(canPrecomputeFollow(initial)){
        const states=Object.fromEntries(finiteStates.map(x=>[x,x==='default'?initial:solveState(backing?.surface,x,x)])) as Record<SurfaceState,ResolvedSurface>;
        if(finiteStates.every(x=>canPrecomputeFollow(states[x]))){
          const plans=Object.fromEntries(finiteStates.map(x=>[x,originalProject(states[x])])) as Record<SurfaceState,RenderPlan>;
          nativePlan=compileNativeFollow(plans);if(nativePlan){nativePlans=plans;nativeSurfaces=states;}
        }
      }
    }
    const solve=(base:ResolvedSurface|undefined)=>nativeSurfaces?.default??solveState(base,nativeState?'default':state());
    const project=(value:ResolvedSurface)=>nativePlan??originalProject(value);
    const surface=solve(backing?.surface);
    const resources=new Set<string>();
    if(d.host.dataset.nextBackgroundPic)resources.add(d.host.dataset.nextBackgroundPic);
    for(const block of [d.declared?.base,...Object.values(d.declared?.states??{})])for(const layer of block?.layers??[])if(layer.paint.kind==='image')resources.add(layer.paint.picId);
    const binding:ConsumerBinding={nativePlans,nativeSurfaces,placement:d.placement,declarationOwner:d.owner,resources:[...resources],host:d.host,node,children:[],backing,backingChildren:[],styleChildren:[],surface,plan:project(surface),state,solve,project,colorSources:s.effective,exportedColors:s.exported,policySources:s.policies,exportedPolicies:s.exportedPolicies};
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
