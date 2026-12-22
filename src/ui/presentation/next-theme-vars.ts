import { css } from '../../engine/theme-next/color';
import type { Ink, Role, Scheme } from '../../engine/theme-next/types';
import { chooseInk } from '../../engine/theme-next/foreground';

// Temporary compatibility table: concrete Next role -> existing CSS custom property.
// CSS consumers are existing game templates and stylesheet selectors; legacy value builders are not used.
// As templates move to --theme-node-* (0730/0731), aliases can be retired with Legacy after 0732.
const roleAliases:Readonly<Partial<Record<Role,readonly string[]>>> = {
  primary:['--cyan','--primary','--ac-primary','--theme-primary'],
  primaryStrong:['--ac-primaryStrong','--ink-strong'],
  bg:['--canvas','--bg','--ac-bg'],
  bgAlt:['--bg-alt','--ac-bgAlt'],
  panel:['--panel','--ac-panel','--surface'],
  panelLight:['--panel-light','--ac-panelAlt'],
  text:['--ink','--text','--ac-text'],
  muted:['--muted','--text-dim','--ac-muted','--ac-textDim'],
  line:['--line','--ac-line','--ac-border'],
  active:['--ac-active'],highlight:['--ac-highlight'],
  success:['--lime','--success','--ac-success'],warning:['--orange','--ac-warning'],
  danger:['--danger','--ac-danger'],accent:['--accent','--theme-accent','--ac-accent'],
  playerBubble:['--player-bubble','--ac-playerBubble'],
  npcBubble:['--npc-bubble','--ac-npcBubble'],
};
const kebab=(v:string)=>v.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());
export type SurfaceInk = Readonly<Record<'body'|'muted'|'icon'|'edge',Ink>>;
export function nextThemeVars(scheme:Scheme,ink?:SurfaceInk):Readonly<Record<string,string>>{
  const out:Record<string,string>={};
  for(const [role,decision] of Object.entries(scheme.roles)){
    const value=css(decision.value);
    out['--theme-node-'+kebab(role)]=value;
    for(const alias of roleAliases[role as Role]??[])out[alias]=value;
  }
  const p=scheme.roles.primary.value;
  out['--primary-rgb']=[p.r*255,p.g*255,p.b*255].join(', ');
  out['--ac-primary-rgb']=out['--primary-rgb'];
  const palette=[...scheme.slots.values.values()];
  for(let i=0;i<6;i++)out['--theme-palette-'+(i+1)]=css(palette[i]??p);
  const backgrounds:Readonly<Record<string,Role>>={
    primary:'primary',cyan:'primary',panel:'panel','panel-light':'panelLight',canvas:'bg',
    active:'active',highlight:'highlight','npc-bubble':'npcBubble','player-bubble':'playerBubble'
  };
  for(const [name,role] of Object.entries(backgrounds)){
    const value=scheme.roles[role].value;
    const samples={colors:[value],confidence:value.a===1?'known':'unknown',causes:[]} as const;
    out['--ink-on-'+name]=css(chooseInk(samples,scheme.roles.text.value,scheme.recipe.textMin).color);
    out['--muted-on-'+name]=css(chooseInk(samples,scheme.roles.muted.value,scheme.recipe.textMin).color);
  }
  out['--ac-playerBubbleText']=out['--ink-on-player-bubble'];
  out['--ac-npcBubbleText']=out['--ink-on-npc-bubble'];
  out['--hero-gradient']='linear-gradient(125deg, '+css(scheme.roles.bg.value)+' 0%, '+css(scheme.roles.panelLight.value)+' 55%, '+css({...p,a:p.a*.22})+' 100%)';
  for(const [key,s] of Object.entries(scheme.controls)){
    const suffix=key==='default'?'':'-'+key;
    out['--ui-button-bg'+suffix]=css(s.fill.value);
    out['--ui-button-text'+suffix]=css(s.ink.value);
    out['--ui-button-line'+suffix]=css(s.border.value);
  }
  if(ink){
    out['--next-surface-body-ink']=css(ink.body.color);
    out['--next-surface-muted-ink']=css(ink.muted.color);
    out['--next-surface-icon-ink']=css(ink.icon.color);
    out['--next-surface-edge-ink']=css(ink.edge.color);
    out['--ink']=out['--text']=out['--next-surface-body-ink'];
    out['--muted']=out['--next-surface-muted-ink'];
    out['--ink-strong']=out['--next-surface-body-ink'];
    // A surface's visible background, not its nominal node role, determines generic panel text.
    out['--ink-on-panel']=out['--next-surface-body-ink'];
    out['--muted-on-panel']=out['--next-surface-muted-ink'];
  }
  return Object.freeze(out);
}

