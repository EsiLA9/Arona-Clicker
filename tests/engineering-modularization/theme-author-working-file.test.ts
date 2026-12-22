import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe,it,expect } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import type { ColorGroupDef } from '../../src/data-services/contracts/color';
import { changeWorkingDefinitions } from '../../src/data-services/datapack/working-definitions';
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
      const id=created.packRecordId!,copy=await runtime.openAuthoringWorkingView(id);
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
