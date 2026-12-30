// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { app } from './r1-regressions-fixture';

it('keeps old Story, Entry, World and Entity tabs isolated when a different record of the Mod is adopted', () => {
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
    // Old descriptors and tabs retain their actual record, not the new sibling.
    for(const tab of [storyTab,entryTab,initTab,itemTab]){
      editor.activateEditorBrowseInstance(tab);
      expect(editor.browseInstances.get(tab)?.packHint?.recordId).toBe(initial);
    }
    const newStory=opened(()=>editor.storyEditor.openFromExplorer({kind:'story',id:storyId},'pack:'+nextId));
    const newItem=opened(()=>editor.openAuthorDeclaration(nextId,'items',itemId));
    expect(newStory).not.toBe(storyTab);
    expect(newItem).not.toBe(itemTab);
    expect(editor.browseInstances.get(newStory)?.packHint?.recordId).toBe(nextId);
    expect(editor.browseInstances.get(newItem)?.packHint?.recordId).toBe(nextId);
    expect(editor.browseInstances.get(newStory)?.state).not.toBe(staleStory.state);
    const restored=editor.workbench.seedForDescription({view:'record',kind:'story',id:JSON.stringify([oldSource,'story',storyId,''])});
    expect(restored).toBeUndefined();
    expect(editor.workbench.seedForDescription({view:'record',kind:'story',id:JSON.stringify([oldSource,'story','base:story:not_here',''])})).toBeUndefined();
  } finally{controller.destroy();game.dispose();}
});
