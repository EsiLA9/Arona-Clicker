// 0736: authored declaration sources are independent of template/DOM identity.
import { expect, test } from 'vitest';
import type { ThemeDef } from '../../../src/engine/types/theme';
import type { ThemeReach } from '../../../src/engine/types/theme';
import { themeScopeIssues } from '../../../src/engine/theme-next/scope-document';
import { resolveSlots, resolvePaintColor } from '../../../src/engine/theme-next/slots';
import { literal } from '../../../src/engine/theme-next/color';
import { compileContentTheme } from '../../../src/arona-clicker/services/presentation/next-theme-content';
import { validateUserThemeDraft } from '../../../src/arona-clicker/services/presentation/user-theme-service';
import { checkCurrentFragment } from '../../../src/data-services/authoring/schema/read';
import { writeZipArchive, jsonArchiveEntry } from '../../../src/data-services/archive/archive-writer';
import { parsePackFromZipBuffer } from '../../../src/data-services/datapack/pack-parser';

const paint=(hex:string)=>({kind:'literal',hex} as const);
const slot=(id:string)=>({kind:'slot',id} as const);
const owner={id:'sample',type:'spot',pack:'demo@1'};
const local=(hex:string,reach:ThemeReach='group')=>({
  reach,paletteV2:{version:2 as const,entries:[{id:'primary',color:paint(hex)}]},
  roleColors:{primary:slot('primary')},
});
const authored=(reach:ThemeReach='subtree'):ThemeDef=>({
  reach,
  presentation:{hosts:[
    {id:'card',localTheme:local('#ff0000'),paintPolicy:{mode:'patch',take:['edge'],reach:'self'}},
    {id:'card.action',localTheme:local('#0000ff','self'),paintPolicy:{mode:'follow',reach:'group'}},
    {id:'header.button',localTheme:{reach:'subtree'}},
  ]},
});
const fragment=(value:unknown)=>({themeDesigns:[{id:'demo:themedesign:scope',name:'Scope proof',theme:value}]});

test('compiled local source keeps owner/revision/path and resolves same-named slots only within its own declaration',()=>{
  const raw=authored();
  expect(checkCurrentFragment(fragment(raw))).toEqual([]);
  expect(themeScopeIssues(raw,owner.id)).toEqual([]);
  const {spec,issues,fieldMap}=compileContentTheme(raw,owner,'draft7');
  expect(issues).toEqual([]);
  expect(spec.reach).toBe('subtree');
  const [card,button,header]=['card','card.action','header.button'].map(id=>spec.surfaces.find(s=>s.hostId===id)!);
  expect(card.localTheme).toMatchObject({ownerId:'sample',path:'demo@1/spot/sample/theme/presentation/hosts/0/localTheme',revision:'draft7',reach:'group'});
  expect(card.paintPolicy).toEqual({mode:'patch',take:['edge'],reach:'self'});
  expect(card.paintPolicySource).toMatchObject({ownerId:'sample',path:'demo@1/spot/sample/theme/presentation/hosts/0/paintPolicy',revision:'draft7'});
  expect(button.localTheme?.reach).toBe('self');
  expect(button.paintPolicy).toEqual({mode:'follow',reach:'group'});
  for(const [source,color] of [[card.localTheme!, '#ff0000'],[button.localTheme!,'#0000ff']] as const){
    expect(resolvePaintColor(source.roles.primary!,resolveSlots(source.palette,source.ownerId),source.ownerId,source.path))
      .toEqual({ok:true,value:literal(color)});
  }
  expect(header.localTheme).toBeUndefined();
  expect(fieldMap.some(row=>row.source===card.localTheme!.path&&row.rule==='direct')).toBe(true);
  delete raw.presentation!.hosts![0].paintPolicy;
  const next=compileContentTheme(raw,owner,'draft8').spec.surfaces.find(s=>s.hostId==='card')!;
  expect(next.paintPolicy).toBeUndefined();
  expect(next.localTheme).toMatchObject({reach:'group',revision:'draft8'});
  delete raw.presentation!.hosts![0].localTheme;
  expect(compileContentTheme(raw,owner,'draft9').spec.surfaces.find(s=>s.hostId==='card')!.localTheme).toBeUndefined();
  expect(compileContentTheme({},owner,'old').spec).not.toHaveProperty('reach');
});
test('invalid mode, extras, duplicates, missing slots and cycles identify the precise original path',()=>{
  const bad={
    reach:'around',
    paletteV2:{version:2,entries:[{id:'outer',color:paint('#000000')}]},
    presentation:{hosts:[
      {id:'global',parent:'card',localTheme:{roleColors:{primary:slot('outer')}},paintPolicy:{mode:'patch',take:['edge','edge','css']}},
      {id:'card',parent:'global',localTheme:{paletteV2:{version:2,entries:[{id:'a',color:slot('a')}]},className:'escape'},
        paintPolicy:{mode:'own',take:['body'],css:'color:red'}},
      {id:'global',localTheme:{reach:'where'}},
    ]},
  };
  const intended=[
    ['invalid-reach','reach'],['slot-missing','presentation/hosts/0/localTheme/roleColors/primary'],
    ['duplicate-paint-part','presentation/hosts/0/paintPolicy/take/1'],['invalid-paint-part','presentation/hosts/0/paintPolicy/take/2'],
    ['host-parent-cycle','presentation/hosts/0/parent'],['unsupported-field','presentation/hosts/1/localTheme/className'],
    ['slot-cycle','presentation/hosts/1/localTheme/paletteV2/entries/0/color'],
    ['unsupported-field','presentation/hosts/1/paintPolicy/take'],['unsupported-field','presentation/hosts/1/paintPolicy/css'],
    ['duplicate-host','presentation/hosts/2/id'],
  ];
  const issues=themeScopeIssues(bad,'sample');
  for(const [code,path] of intended)expect(issues).toContainEqual(expect.objectContaining({code,path,ownerId:'sample'}));
  const converted=compileContentTheme(bad as unknown as ThemeDef,owner,'draft-bad');
  expect(converted.issues).toContainEqual(expect.objectContaining({code:'slot-missing',path:'demo@1/spot/sample/theme/presentation/hosts/0/localTheme/roleColors/primary'}));
  expect(converted.spec.surfaces.find(s=>s.hostId==='global')?.paintPolicy).toBeUndefined();
  expect(validateUserThemeDraft({version:1,...bad} as never)).toContainEqual(expect.stringContaining('localTheme/className'));
});
test('actual ZIP reader rejects semantically invalid claims; valid type-shaped author data roundtrips',async()=>{
  const archive=(value:unknown)=>writeZipArchive({entries:[
    jsonArchiveEntry('datapack.json',{formatVersion:2,modName:'demo',name:'Demo',version:'1',definitions:['definitions.json'],order:{themeDesigns:['demo:themedesign:scope']}}),
    jsonArchiveEntry('definitions.json',fragment(value)),
  ]});
  await expect(parsePackFromZipBuffer(await archive(authored('self')))).resolves.toBeDefined();
  const duplicate={presentation:{hosts:[{id:'card',paintPolicy:{mode:'patch',take:['edge','edge']}}]}};
  await expect(parsePackFromZipBuffer(await archive(duplicate))).rejects.toMatchObject({diagnostics:expect.arrayContaining([
    expect.objectContaining({path:'definitions.json',documentPointer:'/themeDesigns/0/theme/presentation/hosts/0/paintPolicy/take/1',code:'theme.duplicate-paint-part'}),
  ])});
  const extra={presentation:{hosts:[{id:'card',localTheme:{css:'color:red'}}]}};
  await expect(parsePackFromZipBuffer(await archive(extra))).rejects.toMatchObject({diagnostics:expect.arrayContaining([
    expect.objectContaining({path:'definitions.json',documentPointer:'/themeDesigns/0/theme/presentation/hosts/0/localTheme/css'}),
  ])});
});

test('0744 all historical layer locations and component geometry keep a single closed declaration contract',async()=>{
  const attach={kind:'solid',value:'#ffffff',attachment:'local'};
  const valid={background:[attach],backgroundVariants:[{id:'a',layers:[attach]}],presentation:{
    layers:[{...attach,region:'header'}],panels:[{region:'header',layers:[{...attach,region:'header'}]}],
    hosts:[{id:'card',layers:[attach],states:{active:{layers:[attach]}}}],
    components:[{id:'asset',parent:'header',anchor:'center',fit:'contain',
      offset:{x:1,y:2,unit:'px'},size:{width:42,unit:'percent'}}],
  }};
  const archive=(value:unknown)=>writeZipArchive({entries:[
    jsonArchiveEntry('datapack.json',{formatVersion:2,modName:'demo',name:'Demo',version:'1',definitions:['definitions.json'],
      order:{themeDesigns:['demo:themedesign:scope']}}),
    jsonArchiveEntry('definitions.json',fragment(value)),
  ]});
  expect(themeScopeIssues(valid,'valid')).toEqual([]);
  expect(checkCurrentFragment(fragment(valid))).toEqual([]);
  await expect(parsePackFromZipBuffer(await archive(valid))).resolves.toBeDefined();
  const cases: Array<[unknown,string]>=[
    [{background:[{...attach,css:'not-an-option'}]},'background/0/css'],
    [{backgroundVariants:[{id:'a',layers:[{...attach,filter:'not-an-option'}]}]},'backgroundVariants/0/layers/0/filter'],
    [{presentation:{layers:[{...attach,region:'header',css:'not-an-option'}]}},'presentation/layers/0/css'],
    [{presentation:{panels:[{region:'header',layers:[{...attach,region:'header',attachment:'sticky'}]}]}},'presentation/panels/0/layers/0/attachment'],
    [{presentation:{hosts:[{id:'card',states:{active:{layers:[{...attach,attachment:'sticky'}]}}}]}},'presentation/hosts/0/states/active/layers/0/attachment'],
    [{presentation:{components:[{id:'asset',parent:'header',anchor:'center',fit:'stretch'}]}},'presentation/components/0/fit'],
    [{presentation:{components:[{id:'asset',parent:'header',anchor:'center',offset:{x:1,y:2,unit:'em'}}]}},'presentation/components/0/offset/unit'],
    [{presentation:{components:[{id:'asset',parent:'header',anchor:'center',size:{width:'42',unit:'px'}}]}},'presentation/components/0/size/width'],
  ];
  for(const [candidate,path] of cases){
    expect(themeScopeIssues(candidate,'invalid')).toContainEqual(expect.objectContaining({path}));
    expect(checkCurrentFragment(fragment(candidate))).toContainEqual(expect.objectContaining({pointer:'/themeDesigns/0/theme/'+path}));
    await expect(parsePackFromZipBuffer(await archive(candidate))).rejects.toMatchObject({diagnostics:expect.arrayContaining([
      expect.objectContaining({path:'definitions.json',documentPointer:'/themeDesigns/0/theme/'+path}),
    ])});
    expect(validateUserThemeDraft({version:1,...candidate as Record<string,unknown>} as never)).toContainEqual(expect.stringContaining(path));
  }
});
