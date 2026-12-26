// @vitest-environment happy-dom
import { buildNextPagePaint, applyNextPagePaint, paintNextPagePortal } from '../../../src/ui/workspace/game-page-theme';
import { resolveScheme } from '../../../src/engine/theme-next';
import type { UIContext } from '../../../src/ui/runtime/context';
import { describe, expect, it } from 'vitest';
import { gamePageRenderers } from '../../../src/ui/workspace/game-page-renderers';
import { selectGamePage } from '../../../src/ui/workspace/game-page-policy';
import type { GamePageRegistry, NextGamePage } from '../../../src/ui/workspace/game-page-contracts';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';
import { renderAppShell } from '../../../src/ui/components/shared/app-shell';
import type { PanelState } from '../../../src/ui/workspace/panel-state';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import { createUIContext } from '../../../src/ui/runtime/context';
import type { WorkspaceRoute } from '../../../src/ui/workspace/workspace-router';

describe('玩家注册页面与作者工作台的明确身份',()=>{
  const implementation={render:()=>'<main>test</main>'};
  const registry:GamePageRegistry={'service:records':implementation};
  it('selects the actual registered implementation and rejects nonexistent capabilities',()=>{
    const route={kind:'service',page:'records'} as const;
    expect(selectGamePage(route,registry)).toEqual({renderer:'next',route,implementation});
    expect(()=>selectGamePage({kind:'game'},registry)).toThrow('当前页面已失效');
    expect(()=>selectGamePage({kind:'service',page:'saves'},registry)).toThrow('当前页面已失效');
    expect(selectGamePage({kind:'world-editor'},registry)).toEqual({renderer:'editor',route:{kind:'world-editor'}});
    expect(selectGamePage({kind:'story-editor'},registry)).toEqual({renderer:'editor',route:{kind:'story-editor'}});
  });
});
it('scopes semantic game paint and removes retired values without touching unrelated styles',()=>{
  const ctx={next:{root:resolveScheme({})}} as unknown as UIContext;
  const colors=buildNextPagePaint(ctx);
  expect(colors['--game-paper']).toBeTruthy();
  expect(colors['--game-title-emphasis']).toBe('rgba(255, 232, 63, 1)');
  expect(Object.keys(colors).every(key=>key.startsWith('--game-'))).toBe(true);
  const host=document.createElement('main');
  host.style.setProperty('--game-retired','red');
  host.style.setProperty('--unrelated','green');
  applyNextPagePaint(host,colors);
  expect(host.style.getPropertyValue('--game-retired')).toBe('');
  expect(host.style.getPropertyValue('--unrelated')).toBe('green');
  expect(host.style.getPropertyValue('--game-title')).toBe(colors['--game-title']);
  const portal=document.createElement('div');
  portal.className='app-modal';
  const panel=portal.appendChild(document.createElement('section'));
  expect(paintNextPagePortal(panel,colors,'service:records')).toBe(portal);
  expect(portal.dataset.nextPagePortal).toBe('service:records');
  expect(portal.style.getPropertyValue('--game-primary')).toBe(colors['--game-primary']);
  expect(document.documentElement.style.getPropertyValue('--game-primary')).toBe('');
});
it.each([[false,false],[true,false],[false,true],[true,true]])('mounts independent bind=%s visual=%s capabilities without duplicate consumers', (binding,visual)=>{
  const registry=gamePageRenderers as {['service:records']?:NextGamePage};
  const original=registry['service:records'];
  const root=document.body.appendChild(document.createElement('main')),game=new GameInstance();
  let bound=0,disposed=0,clicks=0,projects=0,ctrl:UIController|undefined;
  registry['service:records']={
    render:()=>'<main><h1>Capability test</h1><button data-probe>probe</button></main>',
    ...(binding?{bind(node:HTMLElement){
      bound++;const action=()=>clicks++;node.addEventListener('click',action);
      return ()=>{disposed++;node.removeEventListener('click',action);};
    }}:{}),
    ...(visual?{visualModel(){projects++;return {sources:[]};}}:{})
  };
  try{
    game.init([structuredClone(defaultDatapack)]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    ctrl=new UIController(game,root);ctrl.mount();ctrl.commands.stop();
    ctrl.navigateToService('records');ctrl.render();
    const first=root.querySelector<HTMLButtonElement>('[data-probe]')!;
    expect(first).toBeTruthy();first.click();
    expect(bound).toBe(binding?1:0);expect(clicks).toBe(binding?1:0);expect(projects).toBe(visual?1:0);
    ctrl.render();
    expect(disposed).toBe(binding?1:0);expect(bound).toBe(binding?2:0);
    first.click();
    const second=root.querySelector<HTMLButtonElement>('[data-probe]')!;expect(second).not.toBe(first);second.click();
    expect(clicks).toBe(binding?2:0);expect(projects).toBe(visual?2:0);
    ctrl.navigateToService('saves');ctrl.render();expect(disposed).toBe(binding?2:0);
  } finally {
    ctrl?.destroy();game.dispose();root.remove();
    registry['service:records']=original;
  }
});

it('uses the Next page by default and keeps the committed route authoritative',()=>{
  const root=document.body.appendChild(document.createElement('main')),game=new GameInstance();
  let ctrl:UIController|undefined;
  try{
    game.init([structuredClone(defaultDatapack)]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    ctrl=new UIController(game,root);
    const state=ctrl.panelState;
    ctrl.mount();ctrl.commands.stop();ctrl.render();
    expect(ctrl.gamePageRenderer).toBe('next');
    expect(root.querySelector('[data-next-area-page]')).toBeTruthy();
    expect(resolveAppRoute({...state,service:'records',workspaceNavigation:{current:{kind:'area',areaId:'a'}}})).toEqual({kind:'area',areaId:'a'});
    expect(resolveAppRoute({...state,service:'game',workspaceNavigation:{current:{kind:'area',areaId:'a'}}})).toEqual({kind:'area',areaId:'a'});
    // The field trip lives exclusively in the committed navigation route, not a
    // second mutable workspace. A legacy contact workspace must not override it.
    const trip:PanelState={...state,service:'game',workspaceNavigation:{current:{kind:'map',runId:'r'}},workspace:{type:'contacts',selectedVariantId:null,conversationVariantId:null,returnContext:{leftTab:'',centerTab:'',rightTab:'',selectedVariantId:null,conversationVariantId:null}}};
    expect(resolveAppRoute(trip)).toEqual({kind:'map',runId:'r'});
    expect(resolveAppRoute({...trip,workspaceNavigation:undefined})).toEqual({kind:'contacts'});
    expect(resolveAppRoute({...trip,workspace:undefined,workspaceNavigation:undefined})).toEqual({kind:'game'});
  } finally {
    ctrl?.destroy();game.dispose();root.remove();
  }
});
