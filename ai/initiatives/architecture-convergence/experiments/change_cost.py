"""Run three temporary source extensions against b179 and a selected final tree.
Usage from repository root: python ai/initiatives/architecture-convergence/experiments/change_cost.py BEFORE FINAL OUTPUT
Both input trees must have installed dependencies. Source/tests are copied; input trees are never edited.
"""
from pathlib import Path
import hashlib, json, shutil, subprocess, sys
before, final, output = map(lambda value: Path(value).resolve(), sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)

UI_TEST = r"""// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {createAppRuntimeWithLibrary,loadDefaultDatapack} from '../../src/app/runtime-bootstrap';
import {UIController} from '../../src/ui/controller/controller';
import '../../src/ui/runtime/service-definitions';
it('opens and clicks an experimentally added Next inventory clear-query action, not clear-all',()=>{
  const {game,configuration}=createAppRuntimeWithLibrary();loadDefaultDatapack(game);
  const root=document.body.appendChild(document.createElement('main'));
  const ui=new UIController(game,root,undefined,configuration);
  const quiet=vi.spyOn(console,'debug').mockImplementation(()=>{});
  const click=(selector:string)=>{const b=root.querySelector<HTMLButtonElement>(selector);expect(b,selector).not.toBeNull();b!.click();return b!;};
  try{
    ui.mount();ui.requestThemePipeline(true);
    const init='base:init:schale_office';
    ui.selectorPage.select({kind:'init',entityId:init});click('[data-init-purchase="'+init+'"]');click('[data-init="'+init+'"]:not([data-init-confirm])');click('[data-init="'+init+'"][data-init-confirm]');
    ui.navigateToService('inventory');ui.render();
    const workspace=ui.panelState.inventoryWorkspace!;
    expect(workspace).toBeDefined();
    workspace.query='test search';workspace.typeFilter='material';workspace.ownedOnly=false;
    ui.render();
    const b=click('[data-inventory-clear-query]');
    expect(workspace.query).toBe('');expect(workspace.typeFilter).toBe('material');expect(workspace.ownedOnly).toBe(false);
    ui.navigateToService('settings');ui.render();workspace.query='retained';b.click();expect(workspace.query).toBe('retained');
  }finally{ui.destroy();game.dispose();root.remove();quiet.mockRestore();}
});
"""
LOCAL_UI = r"""
import { bindNextInventoryActions, type InventoryActionPort } from '../../src/ui/controller/controller-actions-inventory';
import { createInventoryWorkspaceState } from '../../src/ui/utilities/inventory-view';
it('uses a typed local inventory port; no game/controller/registry initialization; not callable after dispose',()=>{
 const root=document.body.appendChild(document.createElement('section'));
 const button=root.appendChild(document.createElement('button'));button.setAttribute('data-inventory-clear-query','');
 const state=createInventoryWorkspaceState();state.query='x';state.ownedOnly=false;state.typeFilter='material';
 const unused=():never=>{throw Error('unexpected dependency');};const render=vi.fn();
 const port:InventoryActionPort={root,workspace:()=>state,items:unused,inventory:unused,itemVisible:unused,canUse:unused,useItem:unused,
  modal:{isOpen:()=>false,open:unused,close:unused},surface:unused,isCurrent:unused,worldGeneration:unused,mounted:()=>true,
  openInventory:unused,toast:unused,render,refreshItemColumn:unused};
 const dispose=bindNextInventoryActions(port,root);button.click();expect(state.query).toBe('');expect(state.ownedOnly).toBe(false);
 expect(state.typeFilter).toBe('material');expect(render).toHaveBeenCalledOnce();
 dispose();state.query='late';button.click();expect(state.query).toBe('late');root.remove();
});
"""

EDITOR_TEST = r"""// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {createAppRuntimeWithLibrary,loadDefaultDatapack} from '../../src/app/runtime-bootstrap';
import {createUIContext} from '../../src/ui/runtime/context';
import {createStoryEditorState,newStory,appendNode,currentNode,composer} from '../../src/ui/story-editor/model';
import {renderStoryNodeBasicProperties} from '../../src/ui/story-editor/property-fields';
import {editProperty,readProperty} from '../../src/ui/story-editor/property-model';
__EDITOR_IMPORT__
it('renders the experimentally tagged free display name, normalizes it in the real draft mutation, and removes whitespace-only override',()=>{
 const {game}=createAppRuntimeWithLibrary();loadDefaultDatapack(game);
 try{
  const state=createStoryEditorState(),draft=newStory(state,'fixture');composer(state).text='fixture';composer(state).sender='teacher';appendNode(state,'text',[{id:'teacher',label:'Teacher',speaker:'老师'}]);
  const node=currentNode(state)!;
  expect(node.type).toBe('talklet');
  editProperty(draft,node.id,['content','kind'],'talk');
  const host=document.createElement('div');
  host.innerHTML=renderStoryNodeBasicProperties(createUIContext(game),state,draft,currentNode(state)!);
  const field=host.querySelector<HTMLInputElement>('[data-story-trim-display]');
  expect(field).not.toBeNull();
  const path=['content','displayName'];field!.value='  Persona  ';
  __EDITOR_APPLY__
  expect(readProperty(draft,node.id,path)).toBe('Persona');
  field!.value='   ';
  __EDITOR_APPLY__
  expect(readProperty(draft,node.id,path)).toBeUndefined();
 }finally{game.dispose();}
});
"""

LOCAL_EDITOR = r"""
it('normalizes the new property through its exported typed handler without creating a runtime or controller',()=>{
 const state=createStoryEditorState(),draft=newStory(state,'fixture');
 composer(state).text='sample';composer(state).sender='teacher';appendNode(state,'text',[{id:'teacher',label:'Teacher',speaker:'老师'}]);
 const field=document.createElement('input');field.setAttribute('data-story-trim-display','');field.value='  Local  ';
 const path=['content','displayName'];editStoryPropertyInDraft(field,draft,currentNode(state)!,path);
 expect(readProperty(draft,currentNode(state)!.id,path)).toBe('Local');
});
"""

MAP_TEST = r"""import {expect,it,vi} from 'vitest';
import {MapRunService} from '../../src/arona-clicker/services/map/map-run-service';
import {mapEncounterChoiceKey} from '../../src/arona-clicker/services/map/map-encounter-confirmation';
import {resolveGameplayBActionPreview} from '../../src/arona-clicker/services/map/gameplay-b-action-preview-resolver';
import {Registry} from '../../src/data-services/registry/registry';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import type {GameplayMapDef} from '../../src/data-services/contracts/gameplay-map';
const map:GameplayMapDef={id:'fixture:map:target-rule',name:'Target preference experiment',executionContractId:'AG-1',resumeVersion:1,
 startNodeId:'round',exitNodeIds:['exit'],partyCharacterIds:['shiroko','serika'],initialPartyHp:[{characterId:'shiroko',initialHp:3,maxHp:10},{characterId:'serika',initialHp:8,maxHp:10}],initialPlayerCost:0,
 actions:[
  {id:'heal',name:'Heal highest',eligibleCharacterIds:['shiroko'],agility:{base:8,max:8},target:{kind:'partyCharacter',preference:'highestCurrentHp'},effectProgram:{resolve:[{op:'heal',target:'primary',amount:1}]}},
  {id:'hit',name:'Hit highest',eligibleCharacterIds:[],agility:{base:1,max:1},target:{kind:'partyCharacter',preference:'highestCurrentHp'},effectProgram:{resolve:[{op:'damage',target:'primary',amount:1}]}},
 ],
 nodes:[{id:'round',title:'Round',encounter:{title:'Round',participants:[{characterId:'shiroko',actions:[{actionId:'heal',tendencyWeight:1}]}],enemies:[{id:'dummy',initialHp:5,maxHp:5,actions:[{actionId:'hit',tendencyWeight:1}]}]}},{id:'exit',title:'Exit'}],edges:[{fromNodeId:'round',toNodeId:'exit'}]};
it('registers a new authored highest-current-HP rule and selects the same legal target in real preview and AG1 commitment',()=>{
 const registry=new Registry();registry.load({...defaultDatapack,maps:[...(defaultDatapack.maps??[]),map]});
 const random=vi.spyOn(Math,'random').mockReturnValue(.3125);
 const party=[{characterId:'shiroko',variantId:'fixture-a'},{characterId:'serika',variantId:'fixture-b'}];
 const owner=new MapRunService({resolve:id=>registry.maps.get(id)??null},variant=>party.find(row=>row.variantId===variant)?.characterId);
 try {
  const run=owner.start(map.id,party),encounter=run.activeEncounter!;
  const preview=owner.previewActions(run.runId)!;
  expect(preview.preparedActions[0]?.targetCharacterId).toBe('serika');
  expect(preview.preparedEnemyActions[0]?.targetCharacterId).toBe('serika');
  expect(()=>resolveGameplayBActionPreview({definition:map,encounter,party,playerCost:0,
   actorResources:run.actorResources,teamResources:run.teamResources})).toThrow('requires a MapRun HP snapshot');
  expect(owner.previewActions(run.runId)).toEqual(preview);
  expect(owner.getSnapshot()).toEqual(run);
  const done=owner.commitEncounterRound({runId:run.runId,requestId:'new-rule',expectedStep:run.step,expectedCommitVersion:run.commitVersion,
   choiceKey:mapEncounterChoiceKey(encounter),draft:{nodeId:encounter.nodeId,round:encounter.round,draftVersion:encounter.draftVersion}});
  expect(done.lastEncounterCommit?.executionSequence?.map(row=>row.target)).toEqual([{kind:'partyCharacter',characterId:'serika'},{kind:'partyCharacter',characterId:'serika'}]);
  expect(done.partyHp.find(row=>row.characterId==='serika')?.currentHp).toBe(8);
 }finally{random.mockRestore();}
});
"""

def patch(root, path, transforms, modified):
    file=root/path
    original=file.read_text()
    text=original
    for old,new in transforms:
        if old not in text: raise ValueError(f'Missing anchor: {path}: {old}')
        text=text.replace(old,new)
    if text!=original:
        modified[path]={'beforeLines':len(original.splitlines()),'afterLines':len(text.splitlines()),
                        'beforeSHA256':hashlib.sha256(original.encode()).hexdigest()}
        file.write_text(text)

def run(root,name,args):
    log=output/f'{root.name}-{name}.log'
    with log.open('w') as stream:
        code=subprocess.run(args,cwd=root,stdout=stream,stderr=subprocess.STDOUT).returncode
    return {'exit':code,'log':log.name}

def experiment(source, name, is_final):
    root=output/name
    root.mkdir()
    for folder in ('src','scripts'):
        shutil.copytree(source/folder,root/folder)
    for folder in ('datapack','datapack-dev','public','ui-style'):
        (root/folder).symlink_to(source/folder, target_is_directory=True)
    (root/'node_modules').symlink_to((source/'node_modules').resolve(),target_is_directory=True)
    for filename in ('package.json','tsconfig.json','vitest.config.ts','vite.config.ts'):
        shutil.copy2(source/filename,root/filename)
    tests=root/'tests/engineering-modularization';tests.mkdir(parents=True)
    shutil.copy2(source/'tests/setup.ts',root/'tests/setup.ts')
    ui,editor,mapmods={},{},{}
    patch(root,'src/ui/components/inventory/next-inventory-page.ts',[
        ('<span>清除筛选</span></button>','<span>清除筛选</span></button><button type="button" data-inventory-clear-query>仅清除搜索</button>')],ui)
    patch(root,'src/ui/controller/controller-actions-inventory.ts',[
        ("else if(el.hasAttribute('data-inventory-clear')){","else if(el.hasAttribute('data-inventory-clear-query')){state.query='';ctrl.render();}\n    else if(el.hasAttribute('data-inventory-clear')){")],ui)
    (tests/'experiment-ui.test.ts').write_text(UI_TEST+(LOCAL_UI if is_final else ''))
    patch(root,'src/ui/story-editor/property-fields.ts',[
        ("if (omitEmpty) control = control.replace", "if (path.length === 2 && path[0] === 'content' && path[1] === 'displayName') control = control.replace('data-story-property-path=', 'data-story-trim-display data-story-property-path=');\n  if (omitEmpty) control = control.replace")],editor)
    editor_owner='src/ui/story-editor/property-inspector.ts' if is_final else 'src/ui/story-editor/controller.ts'
    patch(root,editor_owner,[
        ("if(!draft||!node||!path)return;\n    if (target.hasAttribute('data-story-omit-empty')", "if(!draft||!node||!path)return;\n    if(target.hasAttribute('data-story-trim-display')) target.value=target.value.trim();\n    if (target.hasAttribute('data-story-omit-empty')")],editor)
    editor_import=("import {editStoryPropertyInDraft} from '../../src/ui/story-editor/property-inspector';" if is_final else
      "import {StoryEditorController} from '../../src/ui/story-editor/controller';")
    editor_apply=("editStoryPropertyInDraft(field!,draft,currentNode(state)!,path);" if is_final else
      "Reflect.apply(Reflect.get(StoryEditorController.prototype,'editStoryPropertyInDraft'),undefined,[field!,draft,currentNode(state)!,path]);")
    (tests/'experiment-editor.test.ts').write_text(EDITOR_TEST.replace('__EDITOR_IMPORT__',editor_import).replace('__EDITOR_APPLY__',editor_apply)+(LOCAL_EDITOR if is_final else ''))
    patch(root,'src/data-services/contracts/gameplay-map.ts',[
        ("'highestMissingHpRatio';","'highestMissingHpRatio' | 'highestCurrentHp';")],mapmods)
    validator='src/data-services/validation/gameplay-map-action-catalog.ts' if is_final else 'src/data-services/registry/registry-validate.ts'
    patch(root,validator,[("'lowestHpRatio', 'highestMissingHpRatio'","'lowestHpRatio', 'highestMissingHpRatio', 'highestCurrentHp'")],mapmods)
    target='src/arona-clicker/services/map/gameplay-b-target-selection.ts'
    patch(root,target,[("'highestMissingHpRatio';","'highestMissingHpRatio' | 'highestCurrentHp';") if not is_final else
        ("export type GameplayBUnitTargetPreference = 'stableOrder' | 'lowestHpRatio' | 'highestMissingHpRatio';",
         "export type GameplayBUnitTargetPreference = 'stableOrder' | 'lowestHpRatio' | 'highestMissingHpRatio' | 'highestCurrentHp';"),
        ("'lowestHpRatio', 'highestMissingHpRatio'","'lowestHpRatio', 'highestMissingHpRatio', 'highestCurrentHp'"),
        ("const candidateWins = preference === 'lowestHpRatio'","const candidateWins = preference === 'highestCurrentHp' ? candidateHp > selectedHp : preference === 'lowestHpRatio'")],mapmods)
    if is_final:
        patch(root,target,[("return preference === 'highestMissingHpRatio';","return preference === 'highestMissingHpRatio' || preference === 'highestCurrentHp';")],mapmods)
    else:
        patch(root,'src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts',[
            ("preference === 'highestMissingHpRatio' && input.partyHp === undefined","(preference === 'highestMissingHpRatio' || preference === 'highestCurrentHp') && input.partyHp === undefined")],mapmods)
    (tests/'experiment-map.test.ts').write_text(MAP_TEST)
    runner=['node','node_modules/vitest/vitest.mjs','run','--silent','--maxWorkers=1']
    results={}
    for key in ('ui','editor','map'):
        results[key]=run(root,key,runner+[f'tests/engineering-modularization/experiment-{key}.test.ts'])
    # Generated schema is a necessary artifact, not an additional authored policy.
    results['schema']=run(root,'schema',['node','scripts/gen-engine-schema.mjs','--write'])
    results['tsc']=run(root,'tsc',['node','node_modules/typescript/bin/tsc','--noEmit'])
    return {'sourceFiles':{'ui':ui,'editor':editor,'map':mapmods},'results':results}

summary={}
for name, source, final_flag in [('before',before,False),('after',final,True)]:
    summary[name]=experiment(source,name,final_flag)
    (output/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False,indent=2))

sys.exit(any(result["exit"] for side in summary.values() for result in side["results"].values()))
