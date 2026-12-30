import type { ColorGroupDef } from '../contracts/color';
import type { ThemeDef } from '../../engine/types/theme';
import { parseColor } from '../../engine/core/color';
import { namespaceGroupPalette, paletteDocumentIssues } from '../../engine/theme-next/palette-document';
import { parseEntityId } from '../../engine/core/entity-id';

/** Author writes use the very same palette contract as ThemeContentEditorService.
 * The caller supplies the unique author-scope groups, never the live registry. */
export function validateAuthoredThemeMember(table:string,field:string,row:Record<string,unknown>,groups?:ReadonlyMap<string,ColorGroupDef>,entityKeys?:ReadonlySet<string>):void {
  const id=String(row.id??table);
  if(table==='colorGroups'){
    if(!['slots','paletteV2','roleColors'].includes(field))return;
    const group=row as unknown as ColorGroupDef;
    if(field==='slots'&&(group.slots.length>6||group.slots.some(slot=>!parseColor(slot.color))))throw Error('色槽须为有效颜色，最多六个。');
    const issue=paletteDocumentIssues(group,id)[0];
    if(issue)throw Error(`色板 ${issue.path}：${issue.code} ${issue.refs.join(' → ')}`);
    return;
  }
  if(table==='themeDesigns'&&field==='entityKey'&&row.entityKey!==undefined){
    const key=String(row.entityKey),i=key.indexOf(':'),type=key.slice(0,i),entity=parseEntityId(key.slice(i+1));
    if(!['area','variant','init','enhancement'].includes(type)||entity?.type!==type||entityKeys&&!entityKeys.has(key))throw Error('当前作者来源无法唯一定位主题设计的适用对象。');
  }
  if(!['themes','themeDesigns','colorEquipments'].includes(table)||field!=='theme'||row.theme===undefined)return;
  const theme=row.theme as ThemeDef;
  const group=theme.colorGroupId?groups?.get(theme.colorGroupId):undefined;
  if(theme.colorGroupId&&groups&&!group)throw Error('当前作者来源无法唯一定位引用色组。');
  if(theme.palette&&(theme.palette.length>6||theme.palette.some(color=>!parseColor(color))))throw Error('主题色板须为有效颜色，最多六个。');
  const issue=paletteDocumentIssues(theme,id,group?namespaceGroupPalette(group):[])[0];
  if(issue)throw Error(`色板 ${issue.path}：${issue.code} ${issue.refs.join(' → ')}`);
}
