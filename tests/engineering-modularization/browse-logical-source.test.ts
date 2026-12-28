// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { app } from './r1-regressions-fixture';

it('rebinds existing Story, Entry, World and Entity tabs to the unique current mod without copying old bindings', () => {
  const {game,controller,library,root}=app();
  const editor=controller.editor;
  const initial=game.getRunningPackId('base')!, oldSource='pack:'+initial;
  const storyId='base:story:schale_welcome',entryId='base:activestory:schale_welcome';
  const initId='base:init:schale_office',itemId=game.registry.items.keys().next().value!;
  const opened=(fn:()=>boolean)=>{expect(fn()).toBe(true);return editor.browseInstances.activeId!;};
  try {
    const initTab=opened(()=>editor.openWorldResource({kind:'init',id:initId},true,oldSource));
    const storyTab=opened(()=>editor.storyEditor.openFromExplorer({kind:'story',id:storyId},oldSource));
    const entryTab=opened(()=>editor.storyEditor.openFromExplorer({kind:'entry',id:entryId,table:'activeStories'},oldSource));
    const itemTab=opened(()=>editor.openAuthorDeclaration(initial,'items',itemId));
    const staleStory=editor.browseInstances.get(storyTab)!;
    expect(staleStory.packHint?.recordId).toBe(initial);
    const old=library.getPack(initial)!;
    const nextId='base@browse-proof', nextVersion='browse-proof';
    const datapack=structuredClone(old.datapack);
    Object.assign(datapack,{version:nextVersion});
    Object.assign(datapack.stories!.find(row=>row.id===storyId)!,{name:'New version of same Story'});
    Object.assign(datapack.items!.find(row=>row.id===itemId)!,{name:'New version of same Item'});
    library.savePack({...old,id:nextId,packRecordId:nextId,sourceKind:'zip',
      manifest:{...old.manifest,version:nextVersion},datapack,contentDigest:undefined});
    const selected=library.configuration();
    expect(game.applyPackConfiguration({...selected,enabledIds:selected.enabledIds.map(id=>id===initial?nextId:id)}).ok).toBe(true);
    expect(game.getRunningPackId('base')).toBe(nextId);
    // Explicitly select an already opened old source tab rather than opening a new one.
    const toast=vi.spyOn(controller.editorToast,'show');
    for(const tab of [storyTab,entryTab,initTab,itemTab]){
      expect(editor.activateEditorBrowseInstance(tab)).toBe(true);
      const current=editor.browseInstances.active!;
      expect(current.id).toBe(tab);
      expect(current.packHint?.recordId).toBe(nextId);
      expect(current.sourceNotice).toContain('数据包来源已变化');
      expect(root.textContent).not.toContain('载入原资料后可再次选择该实例');
      if(tab===storyTab)expect(editor.storyEditor.state.target?.id).toBe(storyId);
      if(tab===entryTab)expect(editor.storyEditor.state.target?.id).toBe(entryId);
    }
    expect(toast.mock.calls.some(call=>String(call[0]).includes('数据包来源已变化'))).toBe(true);
    expect(editor.browseInstances.get(storyTab)?.state).not.toBe(staleStory.state);
    expect(opened(()=>editor.storyEditor.openFromExplorer({kind:'story',id:storyId},'pack:'+nextId))).toBe(storyTab);
    expect(opened(()=>editor.openAuthorDeclaration(nextId,'items',itemId))).toBe(itemTab);
    // Old persisted descriptors without a new mod hint can still resolve the old catalog record.
    const restored=editor.workbench.seedForDescription({view:'record',kind:'story',id:JSON.stringify([oldSource,'story',storyId,''])});
    expect(restored?.packHint?.recordId).toBe(nextId);
    expect(restored?.sourceNotice).toContain('数据包来源已变化');
    expect(editor.workbench.seedForDescription({view:'record',kind:'story',id:JSON.stringify([oldSource,'story','base:story:not_here',''])})).toBeUndefined();
  } finally{controller.destroy();game.dispose();}
});
