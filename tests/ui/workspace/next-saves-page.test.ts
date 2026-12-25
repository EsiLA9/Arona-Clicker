// @vitest-environment happy-dom
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {webcrypto} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createAppRuntimeWithLibrary,DEFAULT_INIT_ID,loadDefaultDatapack} from '../../../src/app/runtime-bootstrap';
import {IndexedDbPackSnapshotStore} from '../../../src/data-services/datapack/pack-storage';
import {UIController} from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

beforeEach(()=>{localStorage.clear();vi.stubGlobal('crypto',webcrypto);vi.stubGlobal('IDBKeyRange',IDBKeyRange);vi.stubGlobal('BroadcastChannel',undefined);});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();localStorage.clear();});
async function setup(formal:boolean){
  const product=createAppRuntimeWithLibrary(),game=product.game;
  if(formal){
    const store=IndexedDbPackSnapshotStore.openGameLibrary('0865-ui',new IDBFactory() as unknown as globalThis.IDBFactory);
    await product.library.restore(store);
    game.attachAdoptionStorage(store,async path=>'data:image/'+(path.endsWith('.png')?'png':'svg+xml')+';base64,'+(await readFile('.'+path)).toString('base64'));
    await game.bootAdoptedSession();
    expect(game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
    await game.persistProgress();
  }else {loadDefaultDatapack(game);expect(game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);}
  game.storyService.resetPlayback();
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root,undefined,product.configuration);
  ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
  const q=<T extends HTMLElement=HTMLElement>(selector:string,scope:ParentNode=root):T=>{
    const found=scope.querySelector<T>(selector);expect(found,selector).not.toBeNull();return found!;
  };
  const click=(selector:string,scope:ParentNode=root)=>q<HTMLButtonElement>(selector,scope).click();
  async function open(){
    click('[data-next-hud-menu-toggle]');click('[data-service="saves"]');
    await vi.waitFor(()=>expect(q('[data-next-saves-page]')).toBeTruthy(),{timeout:5000});
    await vi.waitFor(()=>expect(q('[data-saves-count]').textContent).not.toBe('正在检查'),{timeout:5000});
  }
  const clean=()=>{ui.destroy();game.dispose();root.remove();};
  return {ui,game,root,q,click,open,clean};
}

it('one real saved record stays distinct from live progress and reacts to real automatic/manual writes',async()=>{
  const {ui,game,root,q,click,open,clean}=await setup(true);
  try{
    const restore=vi.spyOn(game,'restoreProgress');
    await open();
    expect(q('[data-saves-count]').textContent).toBe('1 份');
    expect(root.querySelectorAll('[data-saves-list] [data-saves-select]')).toHaveLength(1);
    const card=q('[data-saves-list] [data-saves-select]'),saved=q('[data-saves-detail]').textContent;
    click('[data-saves-recent] [data-saves-select]');
    expect(restore).not.toHaveBeenCalled();
    const current=q('[data-saves-live-frames]').textContent;
    game.tick();ui.refreshLight();
    expect(q('[data-saves-live-frames]').textContent).not.toBe(current);
    expect(q('[data-saves-list] [data-saves-select]')).toBe(card);
    expect(q('[data-saves-detail]').textContent).toBe(saved);
    const before=await game.inspectSavedProgress();
    await game.persistProgress(); // identical command path used by the application's automatic save
    await vi.waitFor(()=>expect(q('[data-saves-detail]').textContent).not.toBe(saved),{timeout:5000});
    expect(root.querySelectorAll('[data-saves-list] [data-saves-select]')).toHaveLength(1);
    const write=vi.spyOn(game,'persistProgress');
    const save=q<HTMLButtonElement>('[data-saves-action="save"]');save.click();save.click();
    await vi.waitFor(()=>expect(write).toHaveBeenCalledTimes(1),{timeout:5000});
    await vi.waitFor(()=>expect(save.disabled).toBe(false),{timeout:5000});
    expect((await game.inspectSavedProgress()).summary?.identity.saveRevision).toBeGreaterThan(before.summary!.identity.saveRevision);
    const inspect=vi.spyOn(game,'inspectSavedProgress').mockRejectedValueOnce(new Error('读取失败'));
    click('[data-saves-action="refresh"]');
    await vi.waitFor(()=>expect(q('[data-saves-write-status]').textContent).toContain('读取失败'),{timeout:5000});
    expect(root.querySelectorAll('[data-saves-list] [data-saves-select]')).toHaveLength(1);
    expect(q<HTMLButtonElement>('[data-saves-action="load"]').disabled).toBe(true);
    inspect.mockRestore();
    click('[data-saves-action="refresh"]');
    await vi.waitFor(()=>expect(q<HTMLButtonElement>('[data-saves-action="load"]').disabled).toBe(false),{timeout:5000});
  }finally{clean();}
},60_000);

it('explicit load/reset confirmation is cancellable, stale revisions cannot act, and a fresh load restores the game',async()=>{
  const {ui,game,root,q,click,open,clean}=await setup(true);
  try{
    const restore=vi.spyOn(game,'restoreProgress'),reset=vi.spyOn(game,'resetSavedProgress');
    await open();
    click('[data-saves-action="reset"]');
    click('.app-modal .modal-close',document);
    expect(reset).not.toHaveBeenCalled();
    click('[data-saves-action="load"]');
    click('.app-modal .modal-close',document);
    expect(restore).not.toHaveBeenCalled();
    click('[data-saves-action="load"]');
    await game.persistProgress();
    // Confirm against the displayed identity, not an implicitly newer auto-save.
    click('[data-modal-action="saves-confirm"]',document);
    await vi.waitFor(()=>expect(document.querySelector('[data-modal-action="saves-confirm"]')).toBeNull());
    await vi.waitFor(()=>expect(q<HTMLButtonElement>('[data-saves-action="load"]').disabled).toBe(false),{timeout:5000});
    expect(game.state.activeInit).toBe(DEFAULT_INIT_ID);
    const attempts=restore.mock.calls.length; // controller precheck or runtime exact revision rejection, both retain the current game
    click('[data-saves-action="load"]');
    const confirm=q<HTMLButtonElement>('[data-modal-action="saves-confirm"]',document);confirm.click();confirm.click();
    await vi.waitFor(()=>expect(root.querySelector('[data-next-saves-page]')).toBeNull(),{timeout:5000});
    expect(restore.mock.calls.length).toBe(attempts+1);
    expect(game.state.activeInit).toBe(DEFAULT_INIT_ID);
    expect(reset).not.toHaveBeenCalled();
  }finally{clean();}
},60_000);

it('temporary session offers no formal save or load, cancel preserves it and confirm returns to selection',async()=>{
  const {game,root,q,click,open,clean}=await setup(false);
  try{
    await open();
    expect(q<HTMLButtonElement>('[data-saves-action="save"]').disabled).toBe(true);
    expect(root.querySelector('[data-saves-action="load"]')).toBeNull();
    expect(q('[data-saves-write-status]').textContent).toContain('临时会话');
    click('[data-saves-action="reset"]');click('.app-modal .modal-close',document);
    expect(game.state.activeInit).toBe(DEFAULT_INIT_ID);
    click('[data-saves-action="reset"]');click('[data-modal-action="saves-confirm"]',document);
    await vi.waitFor(()=>expect(root.querySelector('[data-next-saves-page]')).toBeNull(),{timeout:5000});
    expect(game.state.activeInit).toBe('');
    expect(root.querySelector('.selector-shell')).toBeTruthy();
  }finally{clean();}
},60_000);


it('visits the actual associated pack combination, keeps an unapplied draft and returns to the same save record',async()=>{
  const {game,root,q,click,open,clean}=await setup(true);
  try{
    const added=await game.createEmptyAuthorEditingPack({modId:'saves-roundtrip-proof',versionId:'1'});
    expect(added.ok).toBe(true);
    const candidate=added.packRecordId!;
    await open();
    const saved=(await game.inspectSavedProgress()).summary!,record=q('[data-saves-list] [data-saves-record]').dataset.savesRecord;
    const inspector=q('[data-saves-detail]');
    inspector.scrollTop=133;
    click('[data-saves-detail] [data-service="datapack"]');
    expect(root.querySelector('[data-next-datapack-page]')).not.toBeNull();
    const toggle=q<HTMLButtonElement>('[data-pack-list="disabled"] [data-pack-enabled-toggle="'+candidate+'"]');
    expect(toggle.disabled).toBe(false);
    toggle.click();
    expect(root.querySelector('[data-pack-list="enabled"] [data-pack-enabled-toggle="'+candidate+'"]')).not.toBeNull();
    click('[data-next-game-hud] [data-service="game"]');
    click('.app-modal .modal-close',document);
    expect(root.querySelector('[data-next-datapack-page]')).not.toBeNull();
    click('[data-next-game-hud] [data-service="game"]');
    const keep=q<HTMLButtonElement>('[data-modal-action="keep-pack-draft"]',document);
    keep.click();
    await vi.waitFor(()=>expect(q('[data-saves-list] [data-saves-record]').dataset.savesRecord).toBe(record),{timeout:5000});
    expect(q('[data-saves-detail]').textContent).toContain('尚未应用的变化不会改变这份存档');
    expect((await game.inspectSavedProgress()).summary?.identity).toEqual(saved.identity);
    expect(q('[data-saves-detail]').scrollTop).toBe(133);
    click('[data-next-game-hud] [data-service="game"]');
    expect(root.querySelector('[data-next-saves-page]')).toBeNull();
    expect(game.state.activeInit).toBe(DEFAULT_INIT_ID);
  }finally{clean();}
},60_000);

it('keeps an accepted write alive when its Next page is left, without posting feedback on the next surface',async()=>{
  const {ui,game,root,q,click,open,clean}=await setup(true);
  try{
    let release!:()=>void;
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const persist=game.persistProgress.bind(game);
    const write=vi.spyOn(game,'persistProgress').mockImplementationOnce(async data=>{await gate;await persist(data);});
    const toast=vi.spyOn(ui.toast,'show');
    await open();
    const before=(await game.inspectSavedProgress()).summary!.identity.saveRevision;
    click('[data-saves-action="save"]');
    expect(write).toHaveBeenCalledTimes(1);
    ui.navigateToService('settings');ui.render();
    expect(root.querySelector('[data-next-saves-page]')).toBeNull();
    expect(root.querySelector('[data-next-settings-page]')).toBeTruthy();
    release();
    await vi.waitFor(async()=>expect((await game.inspectSavedProgress()).summary!.identity.saveRevision).toBeGreaterThan(before),{timeout:5000});
    await new Promise<void>(done=>setTimeout(done,0));
    expect(root.querySelector('[data-next-settings-page]')).toBeTruthy();
    expect(toast).not.toHaveBeenCalledWith('存档已保存','success');
  }finally{clean();}
},60_000);

it.each(['load','reset'] as const)('replaces a formal session without sending old replay or return navigation to the new game on %s',async action=>{
  const {ui,game,root,click,open,clean}=await setup(true);
  try{
    const oldStory=game.story;
    const cancel=vi.spyOn(Object.getPrototypeOf(oldStory),'cancelReplayStory');
    const activate=vi.spyOn(Object.getPrototypeOf(oldStory),'activateOwner');
    const mayClose=vi.spyOn(ui.storyPage,'mayCloseWorkspace');
    expect(ui.commands.replayStory('base:activestory:schale_welcome',null).success).toBe(true);
    ui.flushUIUpdates();ui.render();
    const replay=ui.panelState.storyReplay!;
    expect(replay.replayId).toBeTruthy();
    expect(replay.completed).not.toBe(true);
    expect(oldStory.getReplayPlaybackView(replay.replayId!)?.runId).toBe(replay.runId);
    await open();
    expect(ui.panelState.storyReplay).toBe(replay);
    cancel.mockClear();activate.mockClear();mayClose.mockClear();
    click('[data-saves-action="'+action+'"]');
    click('[data-modal-action="saves-confirm"]',document);
    await vi.waitFor(()=>expect(root.querySelector('[data-next-saves-page]')).toBeNull(),{timeout:5000});
    const newStory=game.story;
    expect(newStory).not.toBe(oldStory);
    expect(mayClose).not.toHaveBeenCalled();
    expect(cancel.mock.calls.filter((_args,i)=>cancel.mock.contexts[i]===newStory)).toEqual([]);
    expect(activate.mock.calls.filter((_args,i)=>activate.mock.contexts[i]===newStory)).toEqual([]);
    expect(ui.panelState.storyReplay).toBeUndefined();
    expect(ui.committedWorkspaceRoute()).toEqual({kind:'game'});
    expect(game.state.activeInit).toBe(action==='load'?DEFAULT_INIT_ID:'');
    expect(root.querySelector('.selector-shell')!==null).toBe(action==='reset');
  }finally{clean();}
},60_000);
