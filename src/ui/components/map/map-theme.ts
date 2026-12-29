import type { UIContext } from '../../runtime/context';
import type { ThemeDef } from '../../../engine/types/theme';
import type { ColorGroupDef } from '../../../data-services/contracts/color';
import { compileContentTheme } from '../../../arona-clicker/services/presentation/next-theme-content';
import { resolveScheme } from '../../../engine/theme-next/scheme';
import { nextEditorColors } from '../../presentation/next-editor-colors';
import type { CanvasResources } from './area-map-workspace';

/** Map palettes belong to the SVG, not its navigation or editor tools. */
export function mapThemeVars(ctx:UIContext,id:string,theme?:ThemeDef,group?:ColorGroupDef){
  if(!theme)return;
  const result=compileContentTheme(theme,{type:'entity',id},ctx.next?.input.display.contentRevision??'',group);
  const groups=new Map(ctx.next?.input.groups);
  if(result.group)groups.set(result.group.id,result.group);
  const scheme=resolveScheme({local:result.spec,groups,parent:ctx.next?.root,init:ctx.next?.input.init});
  const colors=nextEditorColors(scheme);
  return {...colors,'--map-local-label':colors['--ink-on-panel'],'--map-local-fill':colors['--panel'],
    '--map-local-accent':colors['--cyan'],'--map-local-canvas':colors['--canvas']};
}
export const mapThemeStyle=(vars:Readonly<Record<string,string>>)=>Object.entries(vars).map(([key,value])=>key+':'+value).join(';');
export function runtimeMapResources(ctx:UIContext,id:string,nameKnown=true):CanvasResources{
  const themeId=nameKnown?ctx.game.registry.areaMaps?.get(id)?.themeId:undefined;
  const theme=themeId?ctx.game.registry.themes?.get(themeId)?.theme:undefined;
  const group=theme?.colorGroupId?ctx.game.registry.colorGroups?.get(theme.colorGroupId):undefined;
  return {escapeHtml:ctx.escapeHtml,pics:ctx.game.pics,themeVars:mapThemeVars(ctx,id,theme,group)};
}
