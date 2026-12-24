// @vitest-environment happy-dom
import {afterEach,expect,it,vi} from 'vitest';
import {createAppRuntimeWithLibrary,loadDefaultDatapack,DEFAULT_INIT_ID} from '../../../src/app/runtime-bootstrap';
import {UIController} from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

const cleanup:Array<()=>void>=[];
afterEach(()=>{cleanup.splice(0).reverse().forEach(fn=>fn());vi.restoreAllMocks();localStorage.clear();});
async function setup(){
  const {game,library}=createAppRuntimeWithLibrary();
  cleanup.push(()=>game.dispose());
  const storage={load:async()=>null,save:async()=>{},clear:async()=>{},loadWorkingCopies:async()=>[],saveWorkingCopy:async()=>{}};
  await library.restore(storage);await game.workingCopies.restore(storage);
  loadDefaultDatapack(game);expect(game.inits.enterInit(DEFAULT_INIT_ID)).toBe(true);
  const first=game.createEmptyEditingPack({modId:'next-proof',versionId:'1.0.0'});
  const second=game.createEmptyEditingPack({modId:'next-proof',versionId:'2.0.0'});
  expect(first.ok&&second.ok).toBe(true);
  const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
  cleanup.push(()=>{ui.destroy();host.remove();});
  ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
  ui.navigateToService('datapack');ui.render();
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=host.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const draft=()=>ui.packConfiguration.read()!;
  return {game,library,ui,host,q,click,draft,first:first.packRecordId!,second:second.packRecordId!};
}
it('separates actual runtime, whole successful composition and draft; filtering/selection/reordering never publishes',async()=>{
  const {game,ui,q,click,draft,first,second}=await setup(),facts=game.getPackCombinations();
  expect(facts.running.kind).toBe('temporary');
  expect(facts.running.items.length).toBeGreaterThan(0);
  expect(q('[data-next-datapack-page]')).toBeTruthy();
  const running=JSON.stringify(facts.running),root=q('[data-next-datapack-page]');
  const search=q<HTMLInputElement>('[data-next-pack-search]');
  search.value='next-proof';search.dispatchEvent(new Event('input',{bubbles:true}));
  expect(q('[data-pack-id="'+first+'"]').hidden).toBe(false);
  const original=draft().revision;
  click('[data-pack-select="'+first+'"]');
  expect(draft().revision).toBe(original);
  expect(q('[data-next-pack-part="right"]').textContent).toContain('next-proof');
  q('[data-next-pack-scroll="right"]').scrollTop=72;
  click('[data-pack-select="'+second+'"]');expect(q('[data-next-pack-scroll="right"]').scrollTop).toBe(0);
  q('[data-next-pack-scroll="right"]').scrollTop=18;
  click('[data-pack-select="'+first+'"]');expect(q('[data-next-pack-scroll="right"]').scrollTop).toBe(72);
  click('[data-pack-enabled-toggle="'+first+'"]');
  expect(draft().draftEnabledIds).toContain(first);
  expect(q('[data-pack-dropzone="enabled"] [data-pack-id="'+first+'"]')).toBeTruthy();
  expect(q('[data-next-datapack-page]')).toBe(root);
  expect(JSON.stringify(game.getPackCombinations().running)).toBe(running);
  expect(q('[data-pack-id="'+second+'"]').hidden).toBe(false);
});
it('requires confirmation before replacing a draft; leaves actual runtime unchanged',async()=>{
  const {game,ui,q,click,draft,first,host}=await setup(),facts=game.getPackCombinations();
  click('[data-pack-enabled-toggle="'+first+'"]');
  const changed=[...draft().draftEnabledIds];
  if(facts.lastSuccessful?.refill){
    click('[data-next-pack-refill]');expect(ui.modal.isOpen()).toBe(true);
    ui.modal.close();expect(draft().draftEnabledIds).toEqual(changed);
    click('[data-next-pack-refill]');
    const confirm=document.querySelector<HTMLButtonElement>('[data-modal-action="next-pack-refill-confirm"]');
    expect(confirm).not.toBeNull();confirm!.click();
    expect(draft().draftEnabledIds).toEqual(facts.lastSuccessful.refill);
  }else{
    expect(host.querySelector('[data-next-pack-refill]')).toBeNull();
    expect(draft().draftEnabledIds).toEqual(changed);
  }
  expect(game.getPackCombinations().running).toEqual(facts.running);
});

it('preserves exclusive mod identity across confirm/cancel and shows real quick-check without adoption',async()=>{
  const {game,ui,q,click,draft,first,second}=await setup();
  const facts=game.getPackCombinations();
  click('[data-pack-enabled-toggle="'+first+'"]');
  click('[data-pack-enabled-toggle="'+second+'"]');
  expect(ui.modal.isOpen()).toBe(true);
  ui.modal.close();
  expect(draft().draftEnabledIds).toContain(first);
  expect(draft().draftEnabledIds).not.toContain(second);
  click('[data-pack-enabled-toggle="'+second+'"]');
  document.querySelector<HTMLButtonElement>('[data-modal-action="swap-datapack-entry"]')!.click();
  expect(draft().draftEnabledIds).toContain(second);
  expect(draft().draftEnabledIds).not.toContain(first);
  const report=game.validatePackConfiguration({enabledIds:[...draft().draftEnabledIds],order:[...draft().draftOrder]});
  click('[data-pack-validate]');
  expect(draft().validation?.ok).toBe(report.ok);
  expect(draft().validation).toBeDefined();
  expect(q('[data-next-pack-part="right"]').querySelector('[data-pack-work-state]')).not.toBeNull();
  expect(game.getPackCombinations()).toEqual(facts);
});
it('uses existing import entry and keeps late callbacks from selecting a pack on another page',async()=>{
  const {game,ui,q,click,host}=await setup();
  const pick=vi.spyOn(ui.io,'importDatapack').mockImplementation(()=>{});
  click('[data-pack-import]');
  expect(pick).toHaveBeenCalledOnce();
  const callback=pick.mock.calls[0][0]!;
  expect(callback.isCurrent!()).toBe(true);
  // Actual registration is separately verified through the existing ZIP/IDB integration.
  const newPack=game.createEmptyEditingPack({modId:'import-proof',versionId:'1.0.0'});
  expect(newPack.ok).toBe(true);
  callback.onImported!(newPack.packRecordId!);
  ui.render();
  expect(q('[data-next-pack-part="right"]').textContent).toContain('import-proof');
  ui.navigateToService('game');ui.render();
  expect(callback.isCurrent!()).toBe(false);
  callback.onImported!('late@id');
  expect(host.querySelector('[data-next-datapack-page]')).toBeNull();
});
