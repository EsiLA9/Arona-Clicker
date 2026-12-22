import { writeZipArchive, jsonArchiveEntry } from '../../../src/data-services/archive/archive-writer';
import { parsePackFromZipBuffer } from '../../../src/data-services/datapack/pack-parser';
import { describe,it,expect } from 'vitest';
import { ThemeContentEditorService } from '../../../src/arona-clicker/services/presentation/theme-content-editor-service';
import { type ColorSystem } from '../../../src/arona-clicker/services/progression/color-system';
import { PackManager, type StoredPack } from '../../../src/data-services/datapack/pack-manager';
import { baseDatapack } from '../../../src/data/test-datapack';
import { copyPaletteSlot, createPaletteSlot, editablePalette, legacyGroupSlots, paletteDocumentIssues, withoutLegacyPalette } from '../../../src/engine/theme-next/palette-document';
import { type ColorGroupDef } from '../../../src/data-services/contracts/color';
import { checkCurrentFragment } from '../../../src/data-services/authoring/schema/read';
import { compileContentTheme } from '../../../src/arona-clicker/services/presentation/next-theme-content';
import { resolveScheme } from '../../../src/engine/theme-next';
const groupId='base:color-group:palette-v2-fixture';
const original:ColorGroupDef={id:groupId,name:'Example',compositionType:'gradient',slots:[{role:'primary',color:'#112233'},{role:'secondary',color:'#abcdef'}]};
function packManager(){
  const pack:StoredPack={id:'editor-test',manifest:{name:'Example',modName:'base',version:'dev',dependencies:[]},
    datapack:{...structuredClone(baseDatapack),colorGroups:[original]},images:[],sourceKind:'editing',editingMode:'editing',importedAt:1};
  return new PackManager({packs:[pack],enabledIds:[],order:[pack.id]});
}
const target={kind:'color-group',packRecordId:'editor-test',contentId:groupId} as const;
const editor=(manager:PackManager)=>new ThemeContentEditorService({packRecords:manager,colorSystem:{} as ColorSystem});
describe('0720 V2 persistent palette identities',()=>{
  it('creates IDs only in the editing clone; moves/copies refs survive actual PackManager save/reopen',async()=>{
    const manager=packManager(),service=editor(manager);
    const opened=service.beginEdit(target);
    if(!opened.ok)throw Error(opened.message);
    const draft=opened.value.draft as ColorGroupDef;
    const [first,second]=draft.paletteV2!.entries;
    expect(first.id).not.toBe(second.id);
    expect(manager.getPack(target.packRecordId)!.datapack.colorGroups![0].paletteV2).toBeUndefined();
    const copied=copyPaletteSlot(first);
    expect(copied.id).not.toBe(first.id);
    const linked={...createPaletteSlot(),color:{kind:'slot' as const,id:first.id}};
    draft.paletteV2={version:2,entries:[second,linked,first,copied]};
    draft.roleColors={text:{kind:'slot',id:first.id}};
    const saved=await service.save(opened.value.sessionId,draft);
    if(!saved.ok)throw Error(saved.message);
    const stored=manager.getPack(target.packRecordId)!.datapack.colorGroups![0];
    expect(stored.slots).toEqual([]);
    expect(stored.paletteV2).toEqual(draft.paletteV2);
    expect(legacyGroupSlots(stored).map(s=>s.color)).toEqual(['#abcdef','#112233','#112233','#112233']);
    expect(checkCurrentFragment({colorGroups:[stored]})).toEqual([]);
    const restoredManager=new PackManager(JSON.parse(JSON.stringify(manager.snapshot())));
    const reopened=editor(restoredManager).beginEdit(target);
    if(!reopened.ok)throw Error(reopened.message);
    const restored=reopened.value.draft as ColorGroupDef;
    expect(restored.paletteV2).toEqual(draft.paletteV2);
    expect(restored.roleColors).toEqual({text:{kind:'slot',id:first.id}});
    const next=compileContentTheme({colorGroupId:groupId}, {id:'context',type:'fixture'},'r1',restored);
    expect(next.group?.palette.map(x=>x.id)).toContain(groupId+'/'+first.id);
    const scheme=resolveScheme({local:next.spec,groups:new Map([[groupId,next.group!]])});
    expect(scheme.roles.text.origin.slotId).toBe(groupId+'/'+first.id);
    // Removing the referenced slot is rejected atomically and saved data remains unmodified.
    restored.paletteV2={version:2,entries:restored.paletteV2!.entries.filter(s=>s.id!==first.id)};
    const secondEditor=editor(restoredManager),reopenedAgain=secondEditor.beginEdit(target);
    if(!reopenedAgain.ok)throw Error(reopenedAgain.message);
    expect(await secondEditor.save(reopenedAgain.value.sessionId,restored)).toMatchObject({ok:false,code:'invalid-draft'});
    expect(restoredManager.getPack(target.packRecordId)!.datapack.colorGroups![0]).toEqual(stored);
  });
  it('rejects malformed contracts and keeps disabled references and transparent literal declarations distinct',()=>{
    const invalid={paletteV2:{version:2 as const,entries:[{id:'bad',color:{kind:'slot' as const,id:'missing'}}]}};
    expect(paletteDocumentIssues(invalid,'doc')[0]).toMatchObject({code:'slot-missing',refs:['bad','missing']});
    const good={paletteV2:{version:2 as const,entries:[{id:'x',color:{kind:'literal' as const,hex:'#00000000'},enabled:false}]}};
    expect(paletteDocumentIssues(good,'doc')).toHaveLength(0);
    expect(editablePalette(good)).toEqual(good.paletteV2);
    expect(withoutLegacyPalette({...good,palette:['#ffffff']})).toEqual(good);
  });
  it('validates the actual V2 ingress from authored ZIP and reports a precise invalid slot branch',async()=>{
    const group={...original,slots:[],paletteV2:{version:2,entries:[
      {id:'slot-z',color:{kind:'literal',hex:'#12345678'}},
      {id:'slot-ref',color:{kind:'slot',id:'slot-z'}}
    ]},roleColors:{primary:{kind:'slot',id:'slot-ref'}}};
    const archive=(value:unknown)=>writeZipArchive({entries:[
      jsonArchiveEntry('datapack.json',{formatVersion:2,definitions:['group.json'],modName:'base',name:'Palette',version:'dev',order:{colorGroups:[groupId]}}),
      jsonArchiveEntry('group.json',{colorGroups:[value]})
    ]});
    const result=await parsePackFromZipBuffer(await archive(group));
    expect(result.datapack.colorGroups?.[0]).toEqual(group);
    const broken={...group,paletteV2:{version:2,entries:[{id:'slot-z',color:{kind:'slot'}}]}};
    await expect(parsePackFromZipBuffer(await archive(broken))).rejects.toMatchObject({
      diagnostics:expect.arrayContaining([expect.objectContaining({
        path:'group.json',documentPointer:'/colorGroups/0/paletteV2/entries/0/color/id'
      })])
    });
  });

});
