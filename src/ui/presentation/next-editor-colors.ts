import {css,literal,over,contrast} from '../../engine/theme-next/color';
import {chooseInk} from '../../engine/theme-next/foreground';
import {checked,type Color,type Scheme} from '../../engine/theme-next/types';
import {resolveNativeColors} from './next-native-colors';
import {schemeThemeVars} from './next-theme-vars';

/** Editor chrome and ordinary controls own their geometry in CSS. Adapt the
 * same native Next page colors to their existing semantic variable names. */
const cache=new WeakMap<Scheme,Readonly<Record<string,string>>>();
export function nextEditorColors(scheme:Scheme):Readonly<Record<string,string>> {
  const hit=cache.get(scheme);if(hit)return hit;
  const {paint:base,canvas,paper,surface}=resolveNativeColors(scheme),out={...schemeThemeVars(scheme)};
  const aliases=(value:string,...keys:string[])=>{for(const key of keys)out[key]=value;};
  const game=(name:string)=>base['--game-'+name];
  aliases(game('canvas'),'--canvas','--bg','--ac-bg','--theme-node-bg');
  aliases(game('paper'),'--panel','--surface','--ac-panel','--theme-node-panel');
  aliases(game('surface'),'--panel-light','--ac-panelAlt','--theme-node-panel-light','--bg-alt','--ac-bgAlt','--theme-node-bg-alt');
  aliases(game('paper-ink'),'--ink','--text','--ac-text','--theme-node-text','--ink-strong','--theme-node-primary-strong','--ink-on-panel');
  aliases(game('surface-ink'),'--ink-on-panel-light');
  aliases(game('canvas-ink'),'--ink-on-canvas');
  aliases(game('paper-muted'),'--muted','--text-dim','--ac-muted','--ac-textDim','--theme-node-muted','--muted-on-panel');
  aliases(game('surface-muted'),'--muted-on-panel-light');
  const compose=(under:Color,top:Color)=>checked(over(under,top));
  const ink=(fill:Color,preferred:Color)=>chooseInk({colors:[fill],confidence:'known',causes:[]},preferred,scheme.recipe.textMin);
  aliases(css(ink(canvas,scheme.roles.muted.value).color),'--muted-on-canvas');
  aliases(game('line'),'--line','--ac-line','--ac-border','--theme-node-line');

  // A label or icon must be legible on the editor's panel, not merely a raw
  // saturated palette swatch. Keep primary/slot declarations intact for the
  // theme author, and use the conventional accent aliases for functional UI.
  const accentFor=(role:'primary'|'accent'|'success'|'warning'|'danger')=>{
    const candidate=compose(paper,scheme.roles[role].value);
    // Prefer the Next-derived stronger color when raw primary is too pale.
    const preferred=role==='primary'&&!([paper,surface].every(bg=>checked(contrast(candidate,bg))>=scheme.recipe.textMin))
      ?compose(paper,scheme.roles.primaryStrong.value):candidate;
    const c=chooseInk({colors:[paper,surface],confidence:'known',causes:[]},preferred,scheme.recipe.textMin);
    return c.plate?ink(paper,scheme.roles.text.value).color:c.color;
  };
  const accent=accentFor('primary');
  aliases(css(accent),'--cyan','--theme-accent','--accent','--ac-accent','--theme-node-accent');
  const strong=ink(paper,scheme.roles.primaryStrong.value);
  aliases(css(strong.plate?ink(paper,scheme.roles.text.value).color:strong.color),'--ac-primaryStrong','--theme-node-primary-strong');
  const accentInk=ink(accent,scheme.roles.text.value);
  aliases(css(accentInk.color),'--ink-on-cyan');
  aliases(css(ink(accent,scheme.roles.muted.value).color),'--muted-on-cyan');
  const primary=compose(paper,scheme.roles.primary.value);
  aliases(css(ink(primary,scheme.roles.text.value).color),'--ink-on-primary');
  aliases(css(ink(primary,scheme.roles.muted.value).color),'--muted-on-primary');
  aliases(css(accentFor('success')),'--lime','--success','--ac-success','--theme-node-success','--ui-success');
  aliases(css(accentFor('warning')),'--orange','--ac-warning','--theme-node-warning','--ui-warning');
  aliases(css(accentFor('danger')),'--danger','--ac-danger','--theme-node-danger','--ui-danger');

  // Next derives all states, and chooses their ink against the actual opaque
  // fill (including alpha). Native CSS selects the state; no DOM hover solver.
  for(const [state,control] of Object.entries(scheme.controls)){
    const suffix=state==='default'?'':'-'+state;
    const fill=compose(paper,control.fill.value),decision=ink(fill,control.ink.value);
    aliases(css(decision.plate??fill),'--ui-button-bg'+suffix);
    aliases(css(decision.color),'--ui-button-text'+suffix);
    aliases(css(control.border.value),'--ui-button-line'+suffix);
  }
  aliases(out['--ui-button-bg-active'],'--theme-node-active','--ac-active');
  aliases(out['--ui-button-text-active'],'--ink-on-active');
  const result=Object.freeze(out);cache.set(scheme,result);return result;
}

/** Native input/scrollbar chrome follows the actual opaque paper. */
export function editorColorMode(scheme:Scheme):'dark'|'light'{
  const {paper}=resolveNativeColors(scheme);
  return checked(contrast(literal('#ffffff'),paper))>checked(contrast(literal('#000000'),paper))?'dark':'light';
}
