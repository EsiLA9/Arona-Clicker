// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { openRuntimeEditorPanel,syncRuntimeEditorPanel } from '../../../src/ui/runtime-editor/actions';
import { CodexReadingSession } from '../../../src/ui/runtime-editor/codex/reading-session';
import type { RuntimeContentBrowserShellView } from '../../../src/ui/runtime-editor/codex/model';

it('uses one effective catalog per edit, owns one binding and releases a replaced root',()=>{
  const session=new CodexReadingSession(),view:RuntimeContentBrowserShellView={entries:[],loadedMods:[],kinds:[]};
  let reads=0,paints=0;
  const mount=(scope:HTMLElement,owner=session)=>owner.attach(scope,{
    read:()=>{reads++;return view;},
    parts:(state,_tab,projection)=>{expect(projection).toBe(view);paints++;return {state,navigationPane:'',entriesPane:'',detailPane:''};},
    definition:()=>undefined,overlays:{dismissBeforeRootMutation(){},retainIfAnchored(){}},feedback(){},close(){},selectTool(){},
  });
  const panel=()=>{const root=document.createElement('section');root.innerHTML='<div data-runtime-editor-codex><input data-codex-query></div>';return root;};
  const enter=(root:HTMLElement,text:string)=>{const input=root.querySelector('input')!;input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));};
  const a=panel(),b=panel();mount(a);mount(a);enter(a,'area');expect([reads,paints,session.state.query]).toEqual([1,1,'area']);
  mount(b);enter(a,'old');expect(session.state.query).toBe('area');enter(b,'spot');session.detach();enter(b,'stale');
  expect([reads,paints,session.state.query]).toEqual([2,2,'spot']);
  mount(b);const other=new CodexReadingSession();mount(b,other);session.detach();
  enter(b,'new owner');expect([session.state.query,other.state.query,reads,paints]).toEqual(['spot','new owner',3,3]);other.detach();
});

it('opens the real runtime Codex, filters, retains reading across close and denies detached interaction',()=>{
  const game=new GameInstance();game.init([baseDatapack]);
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
  const enter=(input:HTMLInputElement,text:string)=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));};
  try{
    openRuntimeEditorPanel(ui.runtimeEditor,'codex');
    const panel=document.querySelector<HTMLElement>('.runtime-editor-panel')!;
    const input=panel.querySelector<HTMLInputElement>('[data-codex-query]')!;expect(input).not.toBeNull();
    enter(input,'base');expect(ui.runtimeEditor.codexReading.state.query).toBe('base');
    syncRuntimeEditorPanel(ui.runtimeEditor);const current=panel.querySelector<HTMLInputElement>('[data-codex-query]')!;
    enter(current,'area');expect(ui.runtimeEditor.codexReading.state.query).toBe('area');
    panel.querySelector<HTMLButtonElement>('[data-runtime-editor-panel-close]')!.click();
    expect(document.querySelector('.runtime-editor-panel')).toBeNull();enter(current,'stale');expect(ui.runtimeEditor.codexReading.state.query).toBe('area');
    openRuntimeEditorPanel(ui.runtimeEditor,'codex');expect(document.querySelector<HTMLInputElement>('[data-codex-query]')?.value).toBe('area');
  }finally{ui.runtimeEditor.runtimeEditorPanelOpen=false;syncRuntimeEditorPanel(ui.runtimeEditor);ui.destroy();game.dispose();root.remove();}
});
