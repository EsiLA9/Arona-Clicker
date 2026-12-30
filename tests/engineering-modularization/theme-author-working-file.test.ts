import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe,it,expect } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { ColorGroupDef } from '../../src/data-services/contracts/color';
import { changeWorkingDefinitions, createWorkingDefinitionFile } from '../../src/data-services/datapack/working-definitions';
const group:ColorGroupDef={id:'themeproof:colorgroup:a',name:'Theme A',compositionType:'solid',slots:[{role:'primary',color:'#112233'}]};
const other={...group,id:'themeproof:colorgroup:b',name:'Theme B'};
const path='themes/native.json';
describe('0731 authoritative author working-file theme save',()=>{
  it('reads and writes one actual author declaration, keeping a peer-visible revision and preserving other declarations',async()=>{
    const factory=new IDBFactory();
    const store=new IndexedDbPackSnapshotStore('theme-native-author',undefined,undefined,factory);
    const peer=new IndexedDbPackSnapshotStore('theme-native-author',undefined,undefined,factory);
    const runtime=new AronaClickerRuntime();
    try{
      await runtime.restorePackManager(store);
      const created=await runtime.createEmptyAuthorEditingPack({modId:'themeproof',versionId:'1'});
      expect(created.ok,created.message).toBe(true);
      const id=created.packRecordId!;
    const plan=runtime.getPackConfiguration();
    const adopted=await runtime.applyWorkspaceConfiguration({enabledIds:[...new Set([...plan.enabledIds,id])],order:plan.order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const copy=await runtime.openAuthoringWorkingView(id);
      await runtime.workingCopies.flush(runtime.workingCopies.writeFrom(copy,[{path,text:JSON.stringify({colorGroups:[group,other]}),create:true}]));
      const target={kind:'color-group',packRecordId:id,contentId:group.id} as const;
      const editor=runtime.themeContentEditor,opened=editor.beginEdit(target);
      if(!opened.ok)throw Error(opened.message);
      const draft=opened.value.draft as ColorGroupDef;
      draft.roleColors={primary:{kind:'slot',id:draft.paletteV2!.entries[0].id}};
      draft.paletteV2={version:2,entries:[{...draft.paletteV2!.entries[0],color:{kind:'literal',hex:'#556677'}}]};
      const before=await peer.pinAuthorFiles([id]);
      const head=before.get(id)!.root!.head;
      const saved=await editor.save(opened.value.sessionId,draft);
      if(!saved.ok)throw Error(saved.message);
      const after=(await peer.pinAuthorFiles([id])).get(id)!;
      expect(after.root!.head).toBe(head+1);
      const actual=JSON.parse(await after.files.find(f=>f.path===path)!.bytes.text()).colorGroups;
      expect(actual[0].paletteV2).toEqual(draft.paletteV2);
      expect(actual[0].roleColors).toEqual(draft.roleColors);
      expect(actual[0].slots).toEqual([]);
      expect(actual[1]).toEqual(other);
      const reopen=editor.beginEdit(target);
      if(!reopen.ok)throw Error(reopen.message);
      expect(reopen.value.draft).toMatchObject({paletteV2:draft.paletteV2});
      const newer=runtime.workingCopies.get(id)!;
      changeWorkingDefinitions(runtime.workingCopies,id,newer.revision,[{kind:'field',path,table:'colorGroups',id:group.id,field:'name',raw:'Concurrent',asText:true}]);
      expect(await editor.save(reopen.value.sessionId,reopen.value.draft)).toMatchObject({ok:false,code:'content-conflict'});
      expect((await peer.pinAuthorFiles([id])).get(id)!.root!.head).toBe(head+1);
    }finally{runtime.dispose();await peer.close();await store.close();}
  });
});

it('0736 persists reach and paint policy independently through the real theme author session',async()=>{
  const factory=new IDBFactory();
  const store=new IndexedDbPackSnapshotStore('scope-author-proof',undefined,undefined,factory);
  const peer=new IndexedDbPackSnapshotStore('scope-author-proof',undefined,undefined,factory);
  const runtime=new AronaClickerRuntime();
  const path='themes/native-scope.json';
  const design={id:'themeproof:themedesign:scope',name:'Scope',theme:{}};
  try{
    await runtime.restorePackManager(store);
    const created=await runtime.createEmptyAuthorEditingPack({modId:'themeproof',versionId:'1'});
    expect(created.ok,created.message).toBe(true);
    const id=created.packRecordId!;
    const plan=runtime.getPackConfiguration();
    const adopted=await runtime.applyWorkspaceConfiguration({enabledIds:[...new Set([...plan.enabledIds,id])],order:plan.order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const copy=await runtime.openAuthoringWorkingView(id);
    await runtime.workingCopies.flush(runtime.workingCopies.writeFrom(copy,[{path,text:JSON.stringify({themeDesigns:[design]}),create:true}]));
    const target={kind:'theme-design',packRecordId:id,contentId:design.id} as const;
    const editor=runtime.themeContentEditor,opened=editor.beginEdit(target);
    if(!opened.ok)throw Error(opened.message);
    const draft=opened.value.draft as import('../../src/data-services/contracts/color').ThemeDesignDef;
    draft.theme={reach:'self',presentation:{hosts:[{id:'card',localTheme:{reach:'subtree',
      paletteV2:{version:2,entries:[{id:'stable',color:{kind:'literal',hex:'#bc1234'}}]},
      roleColors:{primary:{kind:'slot',id:'stable'}}},paintPolicy:{mode:'follow',reach:'group'}}]}};
    const bad=structuredClone(draft);
    Object.assign(bad.theme.presentation!.hosts![0].paintPolicy!,{take:['body']});
    const previous=(await peer.pinAuthorFiles([id])).get(id)!.root!.head;
    expect(editor.preview(opened.value.sessionId,bad)).toMatchObject({ok:false,code:'invalid-draft'});
    expect(await editor.save(opened.value.sessionId,bad)).toMatchObject({ok:false,code:'invalid-draft'});
    expect((await peer.pinAuthorFiles([id])).get(id)!.root!.head).toBe(previous);
    expect(editor.preview(opened.value.sessionId,draft)).toMatchObject({ok:true});
    const saved=await editor.save(opened.value.sessionId,draft);
    if(!saved.ok)throw Error(saved.message);
    const reopen=editor.beginEdit(target);
    if(!reopen.ok)throw Error(reopen.message);
    expect(reopen.value.draft).toEqual(draft);
    const actual=(await peer.pinAuthorFiles([id])).get(id)!;
    expect(actual.root!.head).toBe(previous+1);
    expect(JSON.parse(await actual.files.find(f=>f.path===path)!.bytes.text()).themeDesigns[0].theme).toEqual(draft.theme);
  }finally{runtime.dispose();await peer.close();await store.close();}
});

it.each([
  ['unknown root layer field',{background:[{kind:'solid',value:'#ffffff',css:'not-an-option'}]},'background/0/css'],
  ['unsupported attachment',{background:[{kind:'solid',value:'#ffffff',attachment:'sticky'}]},'background/0/attachment'],
  ['unsupported component fit',{presentation:{components:[{id:'asset',parent:'shell',asset:'demo:asset(pic):sample',anchor:'center',fit:'stretch'}]}},'presentation/components/0/fit'],
  ['unsupported component offset unit',{presentation:{components:[{id:'asset',parent:'shell',anchor:'center',offset:{x:1,y:2,unit:'em'}}]}},'presentation/components/0/offset/unit'],
] as const)('0744 closes %s at the real author preview/save entry',async(_label,theme,path)=>{
  const factory=new IDBFactory();
  const store=new IndexedDbPackSnapshotStore('scope-closed-input',undefined,undefined,factory);
  const peer=new IndexedDbPackSnapshotStore('scope-closed-input',undefined,undefined,factory);
  const runtime=new AronaClickerRuntime();
  try{
    await runtime.restorePackManager(store);
    const created=await runtime.createEmptyAuthorEditingPack({modId:'themeproof',versionId:'1'});
    expect(created.ok,created.message).toBe(true);
    const id=created.packRecordId!;
    const plan=runtime.getPackConfiguration();
    const adopted=await runtime.applyWorkspaceConfiguration({enabledIds:[...new Set([...plan.enabledIds,id])],order:plan.order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const copy=await runtime.openAuthoringWorkingView(id);
    const design={id:'themeproof:themedesign:scope',name:'Scope',theme:{background:[{kind:'solid',value:'#113355',attachment:'scroll'}]}};
    const documentPath='themes/closed-input.json';
    await runtime.workingCopies.flush(runtime.workingCopies.writeFrom(copy,[{path:documentPath,text:JSON.stringify({themeDesigns:[design]}),create:true}]));
    const editor=runtime.themeContentEditor,target={kind:'theme-design',packRecordId:id,contentId:design.id} as const;
    const opened=editor.beginEdit(target);
    if(!opened.ok)throw Error(opened.message);
    const original=opened.value.draft as import('../../src/data-services/contracts/color').ThemeDesignDef;
    const baseline=(await peer.pinAuthorFiles([id])).get(id)!;
    const invalid={...original,theme} as unknown as import('../../src/data-services/contracts/color').ThemeDesignDef;
    expect(editor.preview(opened.value.sessionId,original)).toMatchObject({ok:true});
    const preview=editor.preview(opened.value.sessionId,invalid);
    expect(preview).toMatchObject({ok:false,code:'invalid-draft',message:expect.stringContaining(path)});
    expect(await editor.save(opened.value.sessionId,invalid)).toMatchObject({ok:false,code:'invalid-draft',message:expect.stringContaining(path)});
    const after=(await peer.pinAuthorFiles([id])).get(id)!;
    expect(after.root!.head).toBe(baseline.root!.head);
    expect(JSON.parse(await after.files.find(f=>f.path===documentPath)!.bytes.text()).themeDesigns[0]).toEqual(design);
  }finally{runtime.dispose();await peer.close();await store.close();}
});


it('1061 edits the referenced Theme author file without copying it into either consuming Area', async()=>{
  const factory=new IDBFactory();
  const store=new IndexedDbPackSnapshotStore('shared-theme-author',undefined,undefined,factory);
  const peer=new IndexedDbPackSnapshotStore('shared-theme-author',undefined,undefined,factory);
  const runtime=new AronaClickerRuntime();
  const themeId='themeproof:theme:shared';
  const area={id:'themeproof:area:one',initId:'base:init:schale_office',name:'One',description:'',defaultSpots:[],themeId};
  const other={...area,id:'themeproof:area:two',name:'Two'};
  const themePath='visual/themes/themeproof%3Atheme%3Ashared.json', firstPath='world/areas/one.json', secondPath='world/areas/two.json';
  try{
    await runtime.restorePackManager(store);
    const created=await runtime.createEmptyAuthorEditingPack({modId:'themeproof',versionId:'1'});
    expect(created.ok,created.message).toBe(true);
    const id=created.packRecordId!;
    const plan=runtime.getPackConfiguration();
    const adopted=await runtime.applyWorkspaceConfiguration({enabledIds:[...new Set([...plan.enabledIds,id])],order:plan.order},true);
    expect(adopted.ok,adopted.message).toBe(true);
    const copy=await runtime.openAuthoringWorkingView(id);
    const blank=createWorkingDefinitionFile(runtime.workingCopies,copy,'themes',{id:themeId,theme:{}});
    expect(blank.baseline.some(file=>file.path===themePath)).toBe(true);
    await runtime.workingCopies.flush(runtime.workingCopies.writeFrom(blank,[
      {path:firstPath,text:JSON.stringify({areas:[area]}),create:true},
      {path:secondPath,text:JSON.stringify({areas:[other]}),create:true},
    ]));
    const target={kind:'theme-def',packRecordId:id,contentId:area.id,owner:{table:'areas',path:{kind:'field'}}} as const;
    const editor=runtime.themeContentEditor,opened=editor.beginEdit(target);
    if(!opened.ok)throw Error(opened.message);
    expect(opened.value.target.contentId).toBe(themeId);
    expect(opened.value.target.owner?.table).toBe('themes');
    const next={tokens:{primary:'#abcdef'}};
    expect(editor.preview(opened.value.sessionId,next)).toMatchObject({ok:true});
    const result=await editor.save(opened.value.sessionId,next);
    if(!result.ok)throw Error(result.message);
    const after=(await peer.pinAuthorFiles([id])).get(id)!;
    const document=async(path:string)=>JSON.parse(await after.files.find(file=>file.path===path)!.bytes.text());
    expect((await document(themePath)).themes[0].theme.tokens.primary).toBe('#abcdef');
    expect((await document(firstPath)).areas[0]).toEqual(area);
    expect((await document(secondPath)).areas[0]).toEqual(other);
    const reopened=editor.beginEdit(target);
    expect(reopened).toMatchObject({ok:true,value:{draft:{tokens:{primary:'#abcdef'}}}});
  }finally{runtime.dispose();await peer.close();await store.close();}
});
