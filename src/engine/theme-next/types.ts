import type { Role, PaletteRole, PaintColor, Slot, ThemeReach } from '../contracts/theme-palette';
export type { PaletteSpecV2, Role, PaletteRole, PaintColor, Slot } from '../contracts/theme-palette';

export type Color = Readonly<{r:number;g:number;b:number;a:number}>;
export const roles = ['primary','primaryStrong','bg','bgAlt','panel','panelLight','text','muted','line','active','highlight','success','warning','danger','accent','playerBubble','npcBubble','icon','edge'] as const satisfies readonly Role[];
export type State = 'default'|'hover'|'active'|'disabled';
export type LayerColor = PaintColor|{kind:'role';role:Role};
export type ThemeSpec<S=unknown> = Readonly<{
  id:string;revision:string;reach?:ThemeReach;groupId?:string;palette:readonly Slot[];
  roles:Partial<Record<Role,PaintColor>>;surfaces:readonly S[];omitCanvasBase:boolean;
}>;
export type GroupSpec = Readonly<{id:string;palette:readonly Slot[];roles?:Partial<Record<Role,PaintColor>>}>;
export type SchemeInput = Readonly<{local?:ThemeSpec;init?:ThemeSpec;groups?:ReadonlyMap<string,GroupSpec>;parent?:Scheme}>;
export type Issue = Readonly<{code:string;ownerId:string;path:string;refs:readonly string[]}>;
export type Location = Readonly<{ownerId:string;path:string}>;
export type Result<T> = {ok:true;value:T}|{ok:false;issue:Issue};
export const ok = <T>(value:T):Result<T> => ({ok:true,value});
export const fail = <T=never>(code:string,location:Location,refs:readonly string[]=[]):Result<T> =>
  ({ok:false,issue:{code,...location,refs}});
export function checked<T>(result:Result<T>):T {
  if(result.ok) return result.value;
  throw Error(result.issue.code+' @ '+result.issue.ownerId+':'+result.issue.path+' '+result.issue.refs.join(' -> '));
}
export type Origin = Readonly<{ownerId:string;field:string;slotId?:string;tier:'local'|'init'|'system';method:'explicit'|'derived'}>;
export type Candidate = Readonly<{origin:Origin;status:'selected'|'invalid'|'missing'|'skipped';issue?:Issue;reason?:string}>;
export type Decision = Readonly<{value:Color;origin:Origin;issues:readonly Issue[];chain?:readonly Candidate[]}>;
export type Control = Readonly<{fill:Decision;border:Decision;ink:Decision}>;
export type Anchor = Readonly<{id:string;value:Color;role?:PaletteRole;ownerId:string}>;
export type AnchorChoice=Readonly<{anchor:Anchor;reason:string;rejected:readonly {id:string;reason:string}[]}>;
export type AnchorSelection=Readonly<Record<'primary'|'secondary'|'highlight'|'accent'|'edge'|'shadow',AnchorChoice>>;
export type Recipe = Readonly<{version:number;canvas:number;panel:number;chroma:number;step:number;textMin:number;controlMin:number;minStateDistance:number}>;
export type SlotResolution = Readonly<{values:ReadonlyMap<string,Color>;results:ReadonlyMap<string,Result<Color>>;issues:readonly Issue[]}>;
export type Scheme = Readonly<{slots:SlotResolution;recipe:Recipe;selection?:AnchorSelection;roles:Readonly<Record<Role,Decision>>;controls:Readonly<Record<State,Control>>;issues:readonly Issue[]}>;
export type Samples = {colors:readonly Color[];confidence:'known'|'estimated'|'unknown';causes:readonly string[]};
export type Ink = Readonly<{
  color:Color;target:number;minimum:number|null;confidence:Samples['confidence'];
  status:'pass'|'risk'|'unknown';plate?:Color;reason:string;fixed:boolean;
  beforeMinimum:number|null;region:string;
}>;
