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

import {validateDatapacks} from '../../../src/data-services/datapack/content-build';
import type {Datapack} from '../../../src/data-services/contracts/datapack';


it('checks the final enabled-pack theme graph and permits a later override to remove a temporary cycle',()=>{
 const a={id:'base:theme:a',baseThemeId:'base:theme:b'};
 const base=(themes:ThemeDeclaration[],modName:string):Datapack=>({name:modName,modName,version:'1',inits:[],areas:[],spots:[],enhancements:[],stories:[],activeStories:[],passiveStories:[],items:[],characters:[],funcletDefs:[],themes});
 const p1=base([a,{id:'base:theme:b',theme:{palette:['#000099']}}],'base');
 const p2=base([{id:'base:theme:b',baseThemeId:a.id}],'extension');
 const p3=base([{id:'base:theme:b',theme:{palette:['#00aa00']}}],'repair');
 expect(()=>validateDatapacks([p1,p2])).toThrow(/Theme inheritance cycle.*a.*b.*a/);
 expect(validateDatapacks([p1,p2,p3]).themes.get(a.id)?.theme.palette).toEqual(['#00aa00']);
 expect(()=>validateDatapacks([p1,p3,p2])).toThrow(/Theme inheritance cycle/);
});
it('refuses invalid replacement palettes and uses legacy semantic colors without positional guessing',()=>{
 const base:ThemeDeclaration={id:'base:theme:a',theme:{colorGroupId:blue.id,presentation:{hosts:[{id:'left.panel',localTheme:{roleColors:{accent:{kind:'slot',id:blue.id+'/legacy/'+JSON.stringify(blue.slots)+'/0'}}}}]}}};
 const derived={id:'base:theme:b',baseThemeId:base.id,colorId:red.id};
 const defs=new Map([[base.id,base],[derived.id,derived]]);
 expect(resolveThemeDeclarations(defs,groups).get(derived.id)?.theme.presentation?.hosts?.[0].localTheme?.roleColors?.accent).toEqual({kind:'slot',id:red.id+'/legacy/'+JSON.stringify(red.slots)+'/0'});
 const invalid={...red,paletteV2:{version:2 as const,entries:[{id:'bad',role:'primary' as const,color:{kind:'slot' as const,id:'missing'}}]}};
 expect(()=>resolveThemeDeclarations(defs,new Map([[blue.id,blue],[red.id,invalid]]))).toThrow(/colorId.*missing/);
});

import {compileContentTheme} from '../../../src/arona-clicker/services/presentation/next-theme-content';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import {RecipeDraft} from '../../../src/ui/controller/theme-lab-draft';
import {roles} from '../../../src/engine/theme-next/types';
import type {ThemeDef} from '../../../src/engine/types/theme';


it('the actual game compiler and recipe lab resolve every role/control identically from a temporary or reusable replacement',()=>{
 const a:ThemeDeclaration={id:'base:theme:a',theme:{colorGroupId:blue.id,roleColors:{accent:{kind:'literal',hex:'#003399'}},background:[{kind:'solid',value:'#dddddd'}],presentation:{hosts:[{id:'left.panel',shape:'rounded-rectangle',cornerRadius:7,localTheme:{roleColors:{text:{kind:'literal',hex:'#112244'}}}}]}}};
 const b:ThemeDeclaration={id:'base:theme:b',baseThemeId:a.id,colorId:red.id};
 const themes=resolveThemeDeclarations(new Map([[a.id,a],[b.id,b]]),groups);
 const temporary=applyPlayTheme(a.theme,{colorId:red.id},{views:new Map(),themes,colorGroups:groups},a.id)!;
 const input=(theme:ThemeDef)=>{
  const compiled=compileContentTheme(theme,{id:'same-display',type:'scene'},'same-revision',groups.get(theme.colorGroupId!));
  return {local:compiled.spec,groups:new Map([[compiled.group!.id,compiled.group!]])};
 };
 const former=resolveScheme(input(a.theme!)),direct=resolveScheme(input(temporary)),derived=resolveScheme(input(themes.get(b.id)!.theme));
 const lab=new RecipeDraft().compare(input(temporary)).draft;
 for(const role of roles){expect(lab.roles[role].value).toEqual(direct.roles[role].value);expect(derived.roles[role].value).toEqual(direct.roles[role].value)}
 expect(lab.controls).toEqual(direct.controls);expect(derived.controls).toEqual(direct.controls);
 expect(former.roles.primary.value).not.toEqual(direct.roles.primary.value);
 expect(temporary.presentation?.hosts?.[0].localTheme?.roleColors?.text).toEqual({kind:'literal',hex:'#112244'});
 expect(temporary.background).toEqual(a.theme!.background);
});
