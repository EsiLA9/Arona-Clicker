import { themeScopeIssues } from '../../engine/theme-next/scope-document';

const themeTables=new Set(['inits','areas','spots','enhancements','colorEquipments','themeDesigns','themes','shops','characterVariants']);
const record=(value:unknown):Record<string,unknown>|undefined=>
  value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:undefined;

/** Enumerate declared ThemeDef positions; ColorGroup.theme is an old role map,
 * and an Extra with the key 'theme' is not a presentation declaration. */
export function declarationThemeScopeIssues(table:string,input:unknown){
  const row=record(input);
  if(!row||!themeTables.has(table))return [];
  const owner=typeof row.id==='string'?row.id:table;
  const inspect=(theme:unknown,path:string)=>theme===undefined?[]:
    themeScopeIssues(theme,owner).map(issue=>({...issue,path:path+(issue.path?'/'+issue.path:'')}));
  const issues=inspect(row.theme,'theme');
  const presentation=record(row.presentation);
  if(presentation){
    issues.push(...inspect(record(presentation.default)?.theme,'presentation/default/theme'));
    if(Array.isArray(presentation.additions))for(const [i,option] of presentation.additions.entries()){
      issues.push(...inspect(record(record(option)?.override)?.theme,'presentation/additions/'+i+'/override/theme'));
    }
  }
  return issues;
}
