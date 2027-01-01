import {it,expect} from 'vitest';
import {applyPlayTheme,resolveThemeDeclarations} from '../../../src/data-services/registry/play-theme';
import type {ThemeDeclaration,ColorGroupDef} from '../../../src/data-services/contracts/color';
const group=(id:string,color:string):ColorGroupDef=>({id,name:id,compositionType:'solid',slots:[{role:'primary',color}]});
const blue=group('base:colorgroup:blue','#1155bb'),red=group('base:colorgroup:red','#bd343a');
const groups=new Map([[blue.id,blue],[red.id,red]]);
it('derives a reusable replacement without retaining older root color or changing surfaces',()=>{
 const a:ThemeDeclaration={id:'base:theme:a',theme:{colorGroupId:blue.id,palette:['#0000ff'],roleColors:{accent:{kind:'literal',hex:'#0000ff'}},background:[{kind:'solid',value:'#eee'}],presentation:{hosts:[{id:'left.panel',shape:'rounded-rectangle',cornerRadius:5}]}}};
 const b:ThemeDeclaration={id:'base:theme:b',baseThemeId:a.id,colorId:red.id};
 const c:ThemeDeclaration={id:'base:theme:c',baseThemeId:b.id,theme:{presentation:{hosts:[{id:'left.panel',cornerRadius:9}]}}};
 const themes=resolveThemeDeclarations(new Map([[a.id,a],[b.id,b],[c.id,c]]),groups);
 expect(themes.get(b.id)!.theme).toEqual(applyPlayTheme(a.theme,{colorId:red.id},{views:new Map(),themes,colorGroups:groups},'test'));
 expect(themes.get(b.id)!.theme.roleColors).toBeUndefined();
 expect(themes.get(c.id)!.theme.background).toEqual(a.theme!.background);
 expect(themes.get(c.id)!.theme.presentation!.hosts).toEqual([{id:'left.panel',shape:'rounded-rectangle',cornerRadius:9}]);
 expect(b.theme).toBeUndefined();
 expect(()=>resolveThemeDeclarations(new Map([[a.id,{id:a.id,baseThemeId:c.id}],[b.id,b],[c.id,c]]),groups)).toThrow(/cycle.*a.*c.*b.*a/i);
 expect(()=>resolveThemeDeclarations(new Map([[b.id,b]]),groups)).toThrow(/Missing base theme/);
});

it('maps a retained surface slot by a unique semantic role and refuses missing mapping',()=>{
 const a={...blue,paletteV2:{version:2 as const,entries:[{id:'main',role:'primary' as const,color:{kind:'literal' as const,hex:'#112255'}}]}};
 const b={...red,paletteV2:{version:2 as const,entries:[{id:'new',role:'primary' as const,color:{kind:'literal' as const,hex:'#ee4422'}}]}};
 const source:ThemeDeclaration={id:'base:theme:a',theme:{colorGroupId:a.id,presentation:{hosts:[{id:'left.panel',localTheme:{roleColors:{accent:{kind:'slot',id:a.id+'/main'}}}}]}}};
 const derived={id:'base:theme:b',baseThemeId:source.id,colorId:b.id};
 const resolved=resolveThemeDeclarations(new Map([[source.id,source],[derived.id,derived]]),new Map([[a.id,a],[b.id,b]]));
 expect(resolved.get(derived.id)!.theme.presentation!.hosts![0].localTheme!.roleColors!.accent).toEqual({kind:'slot',id:b.id+'/new'});
 expect(()=>resolveThemeDeclarations(new Map([[source.id,source],[derived.id,derived]]),groups)).toThrow(/cannot rebind inherited color slot/);
});
