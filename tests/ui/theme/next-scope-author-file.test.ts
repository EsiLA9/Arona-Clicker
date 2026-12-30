// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import {Blob as NodeBlob} from 'node:buffer';
import {IDBFactory} from 'fake-indexeddb';
import {expect,it,vi} from 'vitest';
import {createAppRuntimeWithLibrary} from '../../../src/app/runtime-bootstrap';
import {IndexedDbPackSnapshotStore} from '../../../src/data-services/datapack/pack-storage';
import {readWorkingProject,workingFileText} from '../../../src/data-services/datapack/working-copy';
import type {ThemeDef,ThemeReach} from '../../../src/engine/types/theme';
import {UIController} from '../../../src/ui/controller/controller';
import {createGameCommands} from '../../../src/arona-clicker/runtime/runtime-commands';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {renderProductionNodes} from '../../../src/ui/components/shared/production';
import {collectNextConsumerPlans} from '../../../src/ui/presentation/next-consumer-bindings';
import {literal} from '../../../src/engine/theme-next/color';
const printer='base:spot:credit_printer',sibling='base:spot:comms_terminal',pic='base:background(pic):hoshino';
function sample(reach:ThemeReach):ThemeDef{return {presentation:{hosts:[{id:'card',
  localTheme:{reach,roleColors:{primary:{kind:'literal',hex:'#b52840'}}},
  paintPolicy:{mode:'patch',reach:'self',take:['background','backgroundEffect']},
  layers:[{kind:'image',value:pic,opacity:.4}]},
  {id:'card.action',localTheme:{reach:'self',roleColors:{icon:{kind:'literal',hex:'#4b205a'}}},paintPolicy:{mode:'follow',reach:'self'}}]}}}
it('round-trips a real author Spot file through scope preview, save, adopted game and current card template',async()=>{
  vi.stubGlobal('Blob',NodeBlob);
  const store=new IndexedDbPackSnapshotStore('theme-scope-spot-author',undefined,undefined,new IDBFactory());
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const root=document.body.appendChild(document.createElement('main'));let ctrl:UIController|undefined;
  try{
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const base=game.getRunningPackId('base')!;
    const fork=await game.createAuthorEditingPack(base,'scope-author-proof');
    expect(fork.ok,fork.message).toBe(true);const record=fork.packRecordId!;
    const plan={enabledIds:library.configuration().enabledIds.map(id=>id===base?record:id),order:library.configuration().order};
    const adopted=await game.applyWorkspaceConfiguration(plan,true);
    expect(adopted.ok,adopted.message).toBe(true);
    const initial=await game.openAuthoringWorkingView(record);
    const project=await readWorkingProject(initial);
    const row=project.definitions.find(item=>item.table==='spots'&&(item.value as {id?:string}).id===printer)!;
    expect(row.source.path).toMatch(/\.json$/);
    const path=row.source.path,document=JSON.parse(workingFileText(initial,initial.baseline.find(f=>f.path===path)!));
    const spot=document.spots.find((s:{id:string})=>s.id===printer);
    spot.presentation={default:{theme:sample('self')}};
    await game.workingCopies.flush(game.workingCopies.writeFrom(initial,[{path,text:JSON.stringify(document)}]));
    const beforeHead=game.workingCopies.savedStamp(record);
    ctrl=new UIController(game,root,undefined,configuration);
    const target={kind:'theme-def',packRecordId:record,contentId:printer,owner:{table:'spots',path:{kind:'presentation-default'}}} as const;
    const editor=game.themeContentEditor;let opened=editor.beginEdit(target);
    if(!opened.ok)throw Error(opened.message);
    const beforeState=JSON.stringify(ctrl.game.state);
    const preview=editor.preview(opened.value.sessionId,sample('group'));
    expect(preview.ok,preview.ok?'':preview.message).toBe(true);
    expect(ctrl.themeSession.raw().sourceKind).toBe('preview');
    editor.cancel(opened.value.sessionId);
    expect(ctrl.themeSession.raw().sourceKind).not.toBe('preview');
    expect(JSON.stringify(ctrl.game.state)).toBe(beforeState);
    expect(game.workingCopies.savedStamp(record)).toEqual(beforeHead);
    opened=editor.beginEdit(target);if(!opened.ok)throw Error(opened.message);
    const saved=await editor.save(opened.value.sessionId,sample('group'));
    expect(saved.ok,saved.ok?'':saved.message).toBe(true);
    const read=game.workingCopies.authorSnapshot(record)!;
    const actual=JSON.parse(await read.files.find(f=>f.path===path)!.bytes.text());
    expect(actual.spots.find((s:{id:string})=>s.id===printer).presentation.default.theme).toEqual(sample('group'));
    expect(actual.spots.filter((s:{id:string})=>s.id!==printer)).toEqual(document.spots.filter((s:{id:string})=>s.id!==printer));
    const applied=await game.applyWorkspaceConfiguration(plan,true);
    expect(applied.ok,applied.message).toBe(true);
    expect(game.registry.spots.get(printer)?.presentation?.default.theme).toEqual(sample('group'));
    createGameCommands(game).startNewGame('base:init:schale_office');
    const raw=ctrl.themeSession.raw();
    const next=createNextUIContext(ctrl.game,raw);
    root.innerHTML=renderProductionNodes(next);
    const card=root.querySelector<HTMLElement>(`[data-ui-spot-card="${printer}"]`)!;
    expect(card).not.toBeNull();
    expect(card.dataset.nextControlGroup).toBe('new');
    expect(card.dataset.nextBackgroundProvider).toBe('image');
    expect(card.querySelector('[data-next-card-picture] img')).not.toBeNull();
    const upgrade=card.querySelector('[data-upgrade]')!,recruit=card.querySelector('[data-open-spot-gacha]')!;
    const other=root.querySelector(`[data-ui-spot-card="${sibling}"]`)!;
    const otherUpgrade=other.querySelector('[data-upgrade]')!;
    expect(upgrade).not.toBeNull();expect(recruit).not.toBeNull();expect(otherUpgrade).not.toBeNull();
    const plans=collectNextConsumerPlans(root,next);
    const forHost=(host:Element)=>plans.find(binding=>binding.host===host)!;
    expect(forHost(card).ownership?.mode).toBe('patch');
    expect(forHost(card).samples.confidence).toBe('unknown');
    for(const target of [upgrade,recruit]){
      const binding=forHost(target);
      expect(binding.surface!.scheme.roles.icon.value).toEqual(literal('#4b205a'));
      expect(binding.ownership?.mode).toBe('follow');
    }
    expect(forHost(otherUpgrade).surface!.scheme.roles.icon.value).not.toEqual(literal('#4b205a'));
    expect(forHost(card).surface!.scheme.roles.icon.value).not.toEqual(literal('#4b205a'));
  }finally{ctrl?.destroy();game.dispose();root.remove();localStorage.clear();await store.close();vi.unstubAllGlobals();}
},60_000);