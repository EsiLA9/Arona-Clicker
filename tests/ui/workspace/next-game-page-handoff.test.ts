// @vitest-environment happy-dom
import { NextGamePagePreparationError, NextPageHost } from '../../../src/ui/workspace/next-page-host';
import { createPanelState } from '../../../src/ui/workspace/panel-state';
import { expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import { gamePageRenderers } from '../../../src/ui/workspace/game-page-renderers';
import type { GamePageKey, NextGamePage } from '../../../src/ui/workspace/game-page-contracts';
import '../../../src/ui/runtime/service-definitions';

const records = {kind:'service',page:'records'} as const;
const main = {kind:'area',areaId:'base:area:schale_main'} as const;
const library = {kind:'area',areaId:'base:area:schale_library'} as const;
const palette = [{id:'handoff-preview-primary',role:'primary' as const,color:{kind:'literal' as const,hex:'#b52840'}}];
const primary = (root:HTMLElement)=>root.style.getPropertyValue('--game-primary');

it('hands a real Next page across implementations, route parameters and Legacy without leaking previews or portals',async()=>{
  const registry=gamePageRenderers as Partial<Record<GamePageKey,NextGamePage>>;
  const original=registry.area;
  const host=document.body.appendChild(document.createElement('main'));
  const game=new GameInstance();
  let ui:UIController|undefined;
  let rejectArea=false,refuseBinding=false,abortedBindings=0;
  registry.area={bind(root,_ctrl,own){
    if(refuseBinding){
      const released=()=>{abortedBindings++;};
      own(released);
      throw Error('controlled partial bind failure');
    }
    return ()=>{};
  },render(ctx,_state,route){
    if(rejectArea)throw Error('controlled Next preparation failure');
    if(route.kind!=='area')throw Error('unexpected route');
    return '<section data-test-area="'+ctx.escapeHtml(route.areaId)+'"><h1>'+ctx.escapeHtml(ctx.nameOf('area',route.areaId))+'</h1></section>';
  }};
  try{
    // This lifecycle test compares the same default paint across distinct pages.
    // Supply two real reachable areas with that same authored theme; the ordinary
    // area theme change is a separate renderer/browser behavior.
    const content=structuredClone(defaultDatapack);
    const mainTheme=content.areas.find(area=>area.id===main.areaId)!.theme;
    content.areas.find(area=>area.id===library.areaId)!.theme=structuredClone(mainTheme);
    game.init([content]);
    game.inits.startNewGame('base:init:schale_office');
    game.storyService.resetPlayback();
    ui=new UIController(game,host);
    ui.mount();ui.commands.stop();ui.render();
    const ctrl=ui;
    expect(ctrl.gamePageRenderer).toBe('legacy');
    const page=(key:string)=>{
      const node=host.querySelector<HTMLElement>('[data-next-page-root]');
      expect(node?.dataset.gamePageKey).toBe(key);
      expect(node?.dataset.gamePageRenderer).toBe('next');
      expect(primary(node!)).not.toBe('');
      return node!;
    };
    const enter=(route:typeof records|typeof main|typeof library)=>{
      ctrl.enterWorkspaceRoute(route);
      ctrl.render();
    };
    const recordPortal=()=>{
      // 0854 inlines the codex; exercise the actual modal lifetime contract rather than reintroduce that retired button.
      const decorate=ctrl.gamePagePortalDecorator()!;
      ctrl.modal.open({title:'Records contract',body:'<p>Temporary test portal</p>',mount:candidate=>{decorate(candidate.panel);candidate.publish();}});
      const portal=document.querySelector<HTMLElement>('.app-modal[data-next-page-portal="service:records"]');
      expect(portal).not.toBeNull();
      return portal!;
    };
    const probe=document.createElement('div');
    probe.className='app-modal';
    const probePanel=probe.appendChild(document.createElement('div'));
    probePanel.className='modal-panel';

    // Real records page is mounted via the formal service selector.
    ctrl.navigateToService('records');ctrl.render();
    ctrl.requestThemePipeline(true);
    const oldBeforeBind=page('service:records');
    refuseBinding=true;enter(main);
    expect(abortedBindings).toBe(1);expect(resolveAppRoute(ctrl.panelState)).toEqual(records);
    expect(page('service:records')).not.toBe(oldBeforeBind);expect(ctrl.gamePagePreference).toBe('next');
    const menu=page('service:records').querySelector<HTMLButtonElement>('[data-next-hud-menu-toggle]')!;
    menu.click();expect(menu.getAttribute('aria-expanded')).toBe('true');menu.click();
    refuseBinding=false;
    const a=page('service:records'), base=primary(a), scroll=a.querySelector<HTMLElement>('[data-next-records-scroll]')!;
    scroll.scrollTop=24;
    ctrl.requestThemeRecipe(undefined,palette);
    const preview=primary(a);
    expect(page('service:records')).toBe(a);
    expect(scroll.scrollTop).toBe(24);
    expect(preview).not.toBe(base);
    const aPortal=recordPortal(), staleA=ctrl.gamePagePortalDecorator()!;
    expect(primary(aPortal)).toBe(preview);
    expect(ctrl.modal.isOpen()).toBe(true);

    // Preparation fails before commit: page, route, preview and the owned records portal survive.
    rejectArea=true;enter(main);
    expect(resolveAppRoute(ctrl.panelState)).toEqual(records);
    expect(page('service:records')).toBe(a);
    expect(primary(a)).toBe(preview);
    expect(aPortal.isConnected).toBe(true);
    expect(ctrl.modal.isOpen()).toBe(true);
    expect(primary(aPortal)).toBe(preview);
    rejectArea=false;

    // This is another actual route, with a temporary implementation for the capability contract only.
    enter(main);
    const b=page('area');
    expect(b.dataset.testArea).toBe(main.areaId);
    expect(a.isConnected).toBe(false);
    expect(aPortal.isConnected).toBe(false);
    expect(ctrl.modal.isOpen()).toBe(false);
    expect(primary(b)).toBe(base);
    staleA(probePanel);
    expect(probe.hasAttribute('data-next-page-portal')).toBe(false);
    expect(primary(probe)).toBe('');

    // The second page opts out of retained refresh. Same route rebuilds, preserving only its own preview.
    ctrl.requestThemeRecipe(undefined,palette);
    expect(primary(b)).toBe(preview);
    const staleSameScope=ctrl.gamePagePortalDecorator()!;
    ctrl.render();
    const rebuiltB=page('area');
    expect(rebuiltB).not.toBe(b);
    expect(primary(rebuiltB)).toBe(preview);
    staleSameScope(probePanel);expect(probe.hasAttribute('data-next-page-portal')).toBe(false);
    const staleB=ctrl.gamePagePortalDecorator()!;
    const bPanel=ctrl.modal.open({title:'Area contract',body:'<p>Temporary test portal</p>',
      mount:candidate=>{staleB(candidate.panel);candidate.publish();}});
    const bPortal=bPanel.closest<HTMLElement>('.app-modal')!;
    expect(bPortal.dataset.nextPagePortal).toBe('area');
    expect(primary(bPortal)).toBe(preview);

    // Queue a real lab preview but navigate before its frame: it must never write to C.
    ctrl.openThemeLab();
    const lab=ctrl.themeTool.panel!;
    lab.querySelector<HTMLButtonElement>('[data-recipe-open]')!.click();
    const live=lab.querySelector<HTMLInputElement>('[data-live-preview]')!;
    live.click();
    const select=lab.querySelector<HTMLSelectElement>('[data-palette]')!;
    select.value='yellow';select.dispatchEvent(new Event('change'));
    const recipe=vi.spyOn(ctrl,'requestThemeRecipe');
    // Same renderer kind but different physical area is a distinct appearance lifetime.
    // The real area page no longer admits an overview for a different physical area.
    // Move through the formal game command first; do not manufacture an impossible route.
    expect(ctrl.commands.travelToArea(library.areaId)).toMatchObject({status:'committed'});
    game.storyService.resetPlayback();
    enter(library);
    const c=page('area');
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    expect(recipe.mock.calls.filter(([draft,slots])=>draft||slots)).toHaveLength(0);
    recipe.mockRestore();
    ctrl.themeTool.close();
    expect(c.dataset.testArea).toBe(library.areaId);
    expect(primary(c)).toBe(base);
    expect(bPortal.isConnected).toBe(false);
    staleB(probePanel);
    expect(probe.hasAttribute('data-next-page-portal')).toBe(false);
    expect(primary(probe)).toBe('');

    // Back to records must not carry any temporary area or old records recipe.
    enter(records);
    const returned=page('service:records');
    expect(returned).not.toBe(a);
    expect(primary(returned)).toBe(base);

    ctrl.requestThemeRecipe(undefined,palette);
    const returnPortal=recordPortal(), staleReturned=ctrl.gamePagePortalDecorator()!;
    expect(primary(returnPortal)).toBe(preview);
    ctrl.requestThemePipeline(false);
    expect(ctrl.gamePageRenderer).toBe('legacy');
    expect(host.querySelector('[data-next-page-root]')).toBeNull();
    expect(returnPortal.isConnected).toBe(false);
    expect(resolveAppRoute(ctrl.panelState)).toEqual(records);
    staleReturned(probePanel);
    expect(probe.hasAttribute('data-next-page-portal')).toBe(false);
    ctrl.requestThemePipeline(true);
    expect(primary(page('service:records'))).toBe(base);

    // 0865–0869 migrates saves too; it has its own Native paint lifetime.
    ctrl.navigateToService('saves');ctrl.render();
    expect(ctrl.gamePagePreference).toBe('next');
    expect(ctrl.gamePageRenderer).toBe('next');
    expect(primary(page('service:saves'))).toBe(base);
    ctrl.navigateToService('records');ctrl.render();
    expect(primary(page('service:records'))).toBe(base);
  }finally{
    ui?.destroy();
    game.dispose();
    host.remove();
    if(original)registry.area=original;
    else delete registry.area;
  }
});


it('owns the accepted navigation checkpoint and cleans a partial mount before fallback',()=>{
  const parent=document.body.appendChild(document.createElement('main'));
  const root=parent.appendChild(document.createElement('section'));
  const panel=createPanelState();
  const pageHost=new NextPageHost({beforeDetach:()=>{},closePortal:()=>{},retirePreview:()=>{}});
  const old={renderer:'next',preference:'next',route:records,implementation:{render:()=>''}} as const;
  const candidate={renderer:'next',preference:'next',route:main,implementation:{render:()=>''}} as const;
  let released=0,partial=0,aborts=0,synced=0;
  try{
    panel.service='records';panel.workspaceNavigation={current:records};
    pageHost.mount(old,pageHost.forPage(old,'owner',parent),root,own=>own(()=>released++));
    pageHost.rememberNavigation(panel);
    panel.service='game';panel.workspaceNavigation={current:main};
    expect(()=>pageHost.failPreparation(Error('detached'),panel,()=>{aborts++;},()=>synced++)).toThrow(NextGamePagePreparationError);
    expect(pageHost.page).toBe(old);
    expect(root.isConnected).toBe(true);expect(released).toBe(0);expect(panel.service).toBe('records');expect(synced).toBe(1);
    panel.service='game';panel.workspaceNavigation={current:main};
    const next=pageHost.forPage(candidate,'owner',parent);
    pageHost.prepare(next);
    expect(released).toBe(1);
    expect(()=>pageHost.mount(candidate,next,root,own=>{own(()=>partial++);throw Error('partial');})).toThrow('partial');
    expect(partial).toBe(1);expect(pageHost.page).toBeUndefined();
    const attempts:boolean[]=[];
    expect(()=>pageHost.recoverFailedMount(Error('partial'),candidate,panel,()=>{aborts++;},legacy=>{
      attempts.push(legacy);
      expect(panel.service).toBe('records');expect(panel.workspaceNavigation?.current).toEqual(records);
      if(!legacy)throw Error('cannot remount Next');
      pageHost.mount({renderer:'legacy',preference:'next',route:records},undefined,undefined,()=>{});
    })).toThrow(NextGamePagePreparationError);
    expect(attempts).toEqual([false,true]);expect(aborts).toBe(2);
    expect(pageHost.renderer).toBe('legacy');expect(pageHost.page?.preference).toBe('next');
    expect(partial).toBe(1);expect(released).toBe(1);
  }finally{pageHost.retire();parent.remove();}
});

import { mountWorkspacePage } from '../../../src/ui/workspace/page-mount-transaction';
import { WorkspaceColumns } from '../../../src/ui/workspace/workspace-columns';
import { renderWorkspaceFrame } from '../../../src/ui/components/shared/workspace-frame';
import { createUIContext } from '../../../src/ui/runtime/context';
import type { WorkspaceFrameSpec } from '../../../src/ui/workspace/workspace-frame-contracts';

it('discards real prepared workbench bindings if host admission fails, leaving the previous root and token usable',()=>{
  const game=new GameInstance();game.init([defaultDatapack]);game.inits.startNewGame('base:init:schale_office');
  const root=document.body.appendChild(document.createElement('main')),columns=new WorkspaceColumns(),ctx=createUIContext(game);
  const action=vi.fn(),release=vi.fn(),commit=vi.fn();
  const old:WorkspaceFrameSpec={id:'editor-workbench',columns:[{key:'body',hostId:'body',content:'<button data-old>old</button>',actions:{'[data-old]':action}}]};
  const next:WorkspaceFrameSpec={id:'editor-workbench',columns:[{key:'body',hostId:'body',content:'<button data-new>new</button>',bind:()=>release}]};
  const frames=new Map([[next.id,next]]),previousFrames=new Map([[old.id,old]]);
  try{
    columns.mount(root,ctx,old);
    const mounted=columns.node('editor-workbench/body')!,token=columns.token('editor-workbench/body')!;
    expect(()=>mountWorkspacePage({
      root,context:ctx,page:{renderer:'legacy',preference:'legacy',route:{kind:'story-editor'}},frames,previousFrames,columns,
      workbench:{open:true,retainExplorer:false,commit,reportCleanup:error=>{throw error;},beforeCommit:()=>{},refreshExplorer:()=>{}},
      renderMarkup:()=>renderWorkspaceFrame(ctx,next),failPreparation:error=>{throw error;},
      prepareMount:()=>{throw Error('host admission failed');},commitMount:()=>{throw Error('unexpected commit');},
      recoverMount:error=>{throw error;},publishWorkbenchChrome:()=>{},
    })).toThrow('host admission failed');
    expect(release).toHaveBeenCalledTimes(1);expect(commit).not.toHaveBeenCalled();
    expect(frames.get(old.id)).toBe(old);
    expect(columns.node('editor-workbench/body')).toBe(mounted);
    expect(columns.isCurrent(token)).toBe(true);expect(root.querySelector('[data-new]')).toBeNull();
    mounted.querySelector<HTMLButtonElement>('[data-old]')!.click();
    expect(action).toHaveBeenCalledTimes(1);
  }finally{columns.dispose();root.remove();game.dispose();}
});
