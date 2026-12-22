import { distance,fromLch,toLch,literal } from './color';
import { checked,type Color,type PaletteRole,type Role,type State } from './types';
import { defaultRecipe,roleParameters,validateRecipe,type Recipe } from './recipe-params';

export type Anchor = Readonly<{id:string;value:Color;role?:PaletteRole;ownerId:string}>;
export type AnchorChoice=Readonly<{anchor:Anchor;reason:string;rejected:readonly {id:string;reason:string}[]}>;
export type AnchorSelection=Readonly<Record<'primary'|'secondary'|'highlight'|'accent'|'edge'|'shadow',AnchorChoice>>;
function choose(primary:Anchor,candidates:readonly Anchor[],role:PaletteRole,used:readonly Anchor[],minimum:number):AnchorChoice{
  // Exact role can override closeness. Generic candidates must improve distance; identities break ties.
  const score=(a:Anchor)=>Math.min(...used.map(b=>checked(distance(a.value,b.value))));
  const ranked=candidates.filter(a=>a.id!==primary.id)
    .map(a=>({a,hint:a.role===role?2:a.role===undefined?1:0,dist:score(a)}))
    .sort((a,b)=>b.hint-a.hint||b.dist-a.dist||(a.a.id<b.a.id?-1:a.a.id>b.a.id?1:0));
  const winner=ranked.find(a=>a.hint===2 || (a.hint===1 && a.dist>=minimum));
  return {anchor:winner?.a??primary,reason:winner?(winner.hint===2?'role-hint':'max-min-distance'):'primary-fallback',
    rejected:ranked.filter(a=>a!==winner).map(a=>({id:a.a.id,reason:a.hint===0?'other-role':a.dist<minimum&&a.hint!==2?'insufficient-distance':'ranked-lower'}))};
}
export function selectAnchors(primary:Anchor,candidates:readonly Anchor[],recipe:Recipe):AnchorSelection{
  checked(validateRecipe(recipe));
  const used:Anchor[]=[primary];
  const select=(r:PaletteRole)=>{const result=choose(primary,candidates,r,used,.035);used.push(result.anchor);return result;};
  return {primary:{anchor:primary,reason:'declared-precedence',rejected:[]},
    secondary:select('secondary'),highlight:select('highlight'),accent:select('accent'),edge:select('edge'),shadow:select('shadow')};
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function tone(anchor:Color,l:number,c:number):Color {
  const lc=checked(toLch(anchor));
  return checked(fromLch({l:clamp(l),c:Math.min(c,lc.c),h:lc.h,alpha:1}));
}
/** All generated colors originate here. Roles never inspect surface geometry. */
export function deriveRoles(selection:AnchorSelection,recipe:Recipe=defaultRecipe):Record<Role,Color>{
  checked(validateRecipe(recipe));
  const out={} as Record<Role,Color>;
  for(const role of Object.keys(roleParameters) as Role[]){
    const p=roleParameters[role],anchor=selection[p.slot].anchor.value;
    if(role==='primary'||role==='accent'){out[role]=anchor;continue;}
    if(role==='success'||role==='warning'||role==='danger'){
      const hue={success:145,warning:68,danger:25}[role],saturation=checked(toLch(anchor)).c;
      out[role]=checked(fromLch({l:clamp(p.l!+(recipe.canvas-.957)*.25),c:Math.min(p.c!,Math.max(.09,saturation)),h:hue,alpha:1}));
      continue;
    }
    const l=role==='bg'?recipe.canvas:role==='bgAlt'?recipe.canvas-.04:role==='panel'?recipe.panel:p.l!;
    out[role]=tone(anchor,l,p.c??recipe.chroma);
  }
  return out;
}
export type StateColors=Readonly<Record<State,{fill:Color;border:Color;ink:Color;distanceLimited:boolean}>>;
/** Fixed role colors enter the state recipe unchanged; step only changes hover/active. */
export function deriveControls(r:Readonly<Record<Role,Color>>,recipe:Recipe):StateColors{
  const defaultFill=r.panelLight,active=r.active;
  const a=checked(toLch(active)),l=checked(toLch(defaultFill)).l;
  const hoverL=l>=.5?l-recipe.step:l+recipe.step;
  const hoverCandidate=tone(active,hoverL,Math.max(.18,checked(toLch(active)).c));
  const disabledCandidate=tone(r.panel,.88,.012);
  // Preserve manually declared base/active colors. For automatically generated states first
  // seek the nearest lightness correction; only if impossible use a contrasting edge.
  const adjustState=(candidate:Color,against:readonly Color[])=>{
    const passes=(color:Color)=>against.every(other=>checked(distance(color,other))>=recipe.minStateDistance);
    if(passes(candidate))return candidate;
    const lc=checked(toLch(candidate));
    const min=recipe.minStateDistance;
    for(const delta of [min/2,min,min*2,1]){
      for(const sign of [-1,1]){
        const c=tone(candidate,clamp(lc.l+sign*delta),lc.c);
        if(passes(c))return c;
      }
    }
    return candidate;
  };
  const hover=adjustState(hoverCandidate,[defaultFill,active]),disabled=adjustState(disabledCandidate,[defaultFill]);
  const state=(fill:Color,against:readonly Color[]=[])=>{
    const limited=against.some(other=>checked(distance(fill,other))<recipe.minStateDistance);
    const border=limited?(checked(toLch(fill)).l>=.5?literal('#000000'):literal('#ffffff')):r.edge;
    return {fill,border,ink:r.text,distanceLimited:limited};
  };
  // When hover and active are visually close, edge difference plus diagnostics is mandatory.
  return {default:state(defaultFill),hover:state(hover,[defaultFill,active]),active:state(active,[hover,defaultFill]),disabled:state(disabled,[defaultFill])};
}
