import type { ThemeNodeName, ThemeReach } from '../types/theme';

export type Color = Readonly<{r:number;g:number;b:number;a:number}>;
export type Role = ThemeNodeName | 'icon' | 'edge';
export const roles = ['primary','primaryStrong','bg','bgAlt','panel','panelLight','text','muted','line','active','highlight','success','warning','danger','accent','playerBubble','npcBubble','icon','edge'] as const satisfies readonly Role[];
export type State = 'default'|'hover'|'active'|'disabled';
export type PaletteRole = 'primary'|'secondary'|'accent'|'highlight'|'shadow'|'edge';
export type PaintColor = {kind:'literal';hex:string}|{kind:'slot';id:string};
export type LayerColor = PaintColor|{kind:'role';role:Role};
export type Slot = Readonly<{id:string;color:PaintColor;role?:PaletteRole;enabled?:boolean}>;
export type PaletteSpecV2 = {version:2;entries:readonly Slot[]};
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
export type Scheme = Readonly<{slots:import('./slots').SlotResolution;recipe:import('./recipe-params').Recipe;selection?:import('./recipe').AnchorSelection;roles:Readonly<Record<Role,Decision>>;controls:Readonly<Record<State,Control>>;issues:readonly Issue[]}>;
export type Samples = {colors:readonly Color[];confidence:'known'|'estimated'|'unknown';causes:readonly string[]};
export type Ink = Readonly<{
  color:Color;target:number;minimum:number|null;confidence:Samples['confidence'];
  status:'pass'|'risk'|'unknown';plate?:Color;reason:string;fixed:boolean;
  beforeMinimum:number|null;region:string;
}>;
