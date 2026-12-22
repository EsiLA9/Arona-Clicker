import { compositeLayer, parseColor, type VarLookup } from '../../engine/core/color';
import { foreground, hex, read, resolvePalette, resolveColors, type Color, type Nodes } from '../../engine/core/theme-next';
import type { ThemeDef } from '../../engine/types/theme';
import type { ColorGroupDef } from '../../data-services/contracts/color';
import type { BackgroundView } from './background-service';
import { parseGradient } from './theme-layer-value';
import { buildScopedThemeNodeVars, buildThemeCompatibilityVars } from './theme-palette';

export function nextCardStyle(ctx:import('../runtime/context').UIContext,theme?:ThemeDef) {
  if(!theme || (!theme.colorGroupId && !theme.nodes && !theme.palette && !theme.tokens)) return '';
  const group=theme.colorGroupId?ctx.game.colorSystem.getGroup(theme.colorGroupId as import('../../engine/types/character').ColorGroupId):undefined;
  const init=ctx.view.activeInit?ctx.world.inits.get(ctx.view.activeInit)?.theme:undefined;
  const {nodes}=nextTheme(withGroup(theme,group),init);
  const safe=Object.fromEntries(Object.entries(nodes).map(([key,v])=>[key,hex(read(v)!)])) as Nodes;
  const vars={...nextVars(safe),'--card-bg':safe.panel,'--card-border':safe.line,
    '--card-text':safe.text,'--card-text-dim':safe.muted,'--card-accent':safe.primaryStrong,
    '--card-btn-text':safe.primaryStrong,'--card-text-strong':safe.text};
  return 'style="'+Object.entries(vars).map(([key,v])=>key+':'+v).join(';')+'"';
}

export function withGroup(theme:ThemeDef, group?:ColorGroupDef):ThemeDef {
  const primary=group && resolvePalette(group.slots.map((s,i)=>({...s,id:group.id+'/'+s.role+'/'+i}))).primary;
  const named={...group?.theme,...theme.tokens};
  if (group && theme.palette?.every((v,i)=>v===group.slots[i]?.color) && !named.primary) named.primary=primary;
  if(!theme.palette?.length && !named.primary) named.primary=primary;
  return {...theme,palette:theme.palette?.length?theme.palette:group?.slots.map(s=>s.color),tokens:named};
}

export function surfaceInk(view:BackgroundView,vars:VarLookup,base?:string) {
  const bottom=read(base);
  let samples:Color[]=bottom?[bottom]:[{r:0,g:0,b:0,a:0}];
  let unknown=false;
  for(const layer of view.layers) {
    if(layer.enabled===false || layer.opacity===0 || layer.kind==='empty' ||
      (view.systemColorLayerIgnored && layer.id==='system-color-background')) continue;
    const gradient=parseGradient(layer.value);
    const colors=(gradient?.stops.map(stop=>stop.color)??[layer.value]).map(v=>parseColor(v,vars));
    if(colors.some(c=>!c) || layer.blendMode!=='normal' || layer.rotation || (layer.scale??1)<1) {
      unknown=true;
      continue;
    }
    if(layer.opacity===1 && colors.every(c=>c?.a===1)) unknown=false;
    if(samples.length*colors.length>64) {unknown=true;continue;}
    samples=samples.flatMap(bg=>colors.map(c=>compositeLayer(bg,c!,layer.opacity)));
  }
  return foreground(unknown?[]:samples);
}

export function nextVars(nodes:Nodes) {
  const vars:Record<string,string>={...buildThemeCompatibilityVars(),...buildScopedThemeNodeVars(nodes)};
  for(const [name,bg] of Object.entries({primary:nodes.primary,panel:nodes.panel,'panel-light':nodes.panelLight,
    active:nodes.active,highlight:nodes.highlight,'npc-bubble':nodes.npcBubble,'player-bubble':nodes.playerBubble,canvas:nodes.bg})) {
    const sample=read(bg);
    if(!sample) continue;
    vars['--ink-on-'+name]=foreground([sample],nodes.text).text;
    vars['--muted-on-'+name]=foreground([sample],nodes.muted).text;
  }
  return vars;
}

export function nextTheme(local:ThemeDef,init?:ThemeDef) {
  const result=resolveColors(local,init);
  const n=result.nodes;
  return {...result,tokens:{...n,border:n.line,textDim:n.muted,panelAlt:n.panelLight}};
}
