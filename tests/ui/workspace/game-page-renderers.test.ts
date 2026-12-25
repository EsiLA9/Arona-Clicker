// @vitest-environment happy-dom
import { buildNextPagePaint, applyNextPagePaint, paintNextPagePortal } from '../../../src/ui/workspace/game-page-theme';
import { resolveScheme } from '../../../src/engine/theme-next';
import type { UIContext } from '../../../src/ui/runtime/context';
import { describe, expect, it } from 'vitest';
import { gamePageRenderers } from '../../../src/ui/workspace/game-page-renderers';
import { gamePagePreferenceKey, readGamePagePreference, rememberGamePagePreference } from '../../../src/ui/workspace/game-page-preference';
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

describe('按解析路由选择实际游戏页面 renderer',()=>{
  const implementation={render:()=>'<main>test</main>'};
  const registry:GamePageRegistry={'service:records':implementation};
  const cases:WorkspaceRoute[]=[{kind:'game'},{kind:'service',page:'records'},{kind:'service',page:'saves'},{kind:'shop',sessionId:'spot:store'},{kind:'map',runId:'run-123'},{kind:'character',variantId:'variant:1'}];
  it('Legacy 始终旧页，Next 仅命中登记的 records 子页；原样传递实例参数',()=>{
    for(const route of cases){
      const legacy=selectGamePage('legacy',route,registry),next=selectGamePage('next',route,registry);
      expect(legacy).toEqual({renderer:'legacy',preference:'legacy',route});
      expect(next.route).toBe(route);
      expect(next.preference).toBe('next');
      if(route.kind==='service'&&route.page==='records'){
        expect(next.renderer).toBe('next');
        if(next.renderer==='next')expect(next.implementation).toBe(implementation);
      }else expect(next.renderer).toBe('legacy');
    }
  });
  it('记录、存档、记录连续解析不改变偏好或导航；没有空的可用列表',()=>{
    const routes:WorkspaceRoute[]=[{kind:'service',page:'records'},{kind:'service',page:'saves'},{kind:'service',page:'records'}];
    expect(routes.map(route=>selectGamePage('next',route,registry).renderer)).toEqual(['next','legacy','next']);
    expect(selectGamePage('next',routes[0],{}).renderer).toBe('legacy');
  });
});
it('remembers the requested renderer in browser storage and tolerates unavailable or invalid storage',()=>{
  const get=()=>window.localStorage.getItem(gamePagePreferenceKey);
  window.localStorage.removeItem(gamePagePreferenceKey);
  try{
    expect(readGamePagePreference()).toBe('legacy');
    rememberGamePagePreference('next');
    expect(get()).toBe('next');
    expect(readGamePagePreference()).toBe('next');
    const fallback=selectGamePage(readGamePagePreference(),{kind:'character',variantId:'unmigrated'},gamePageRenderers);
    expect(fallback.renderer).toBe('legacy');
    expect(get()).toBe('next');
    rememberGamePagePreference('legacy');
    expect(readGamePagePreference()).toBe('legacy');
    expect(get()).toBe('legacy');
    window.localStorage.setItem(gamePagePreferenceKey,'invalid');
    expect(readGamePagePreference()).toBe('legacy');
    expect(readGamePagePreference({get(){throw Error('storage unavailable');}})).toBe('legacy');
    expect(()=>rememberGamePagePreference('next',{set(){throw Error('storage unavailable');}})).not.toThrow();
  }finally{window.localStorage.removeItem(gamePagePreferenceKey);}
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
    localStorage.setItem(gamePagePreferenceKey,'next');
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
    ctrl.requestThemePipeline(false);expect(disposed).toBe(binding?2:0);
  } finally {
    ctrl?.destroy();game.dispose();root.remove();localStorage.removeItem(gamePagePreferenceKey);
    registry['service:records']=original;
  }
});

it('renders the same resolved Legacy page by default, without adopting a Next preference',()=>{
  const root=document.body.appendChild(document.createElement('main')),game=new GameInstance();
  let ctrl:UIController|undefined;
  try{
    localStorage.setItem(gamePagePreferenceKey,'next');
    game.init([structuredClone(defaultDatapack)]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    ctrl=new UIController(game,root);
    const state=ctrl.panelState;
    const ctx=createUIContext(game);
    const route=resolveAppRoute(state);
    expect(renderAppShell(ctx,state)).toBe(renderAppShell(ctx,state,undefined,undefined,selectGamePage('legacy',route,gamePageRenderers)));
    expect(resolveAppRoute({...state,service:'records',workspaceNavigation:{current:{kind:'area',areaId:'a'}}})).toEqual({kind:'area',areaId:'a'});
    expect(resolveAppRoute({...state,service:'game',workspaceNavigation:{current:{kind:'area',areaId:'a'}}})).toEqual({kind:'area',areaId:'a'});
    // The field trip lives exclusively in the committed navigation route, not a
    // second mutable workspace. A legacy contact workspace must not override it.
    const trip:PanelState={...state,service:'game',workspaceNavigation:{current:{kind:'map',runId:'r'}},workspace:{type:'contacts',selectedVariantId:null,conversationVariantId:null,returnContext:{leftTab:'',centerTab:'',rightTab:'',selectedVariantId:null,conversationVariantId:null}}};
    expect(resolveAppRoute(trip)).toEqual({kind:'map',runId:'r'});
    expect(resolveAppRoute({...trip,workspaceNavigation:undefined})).toEqual({kind:'contacts'});
    expect(resolveAppRoute({...trip,workspace:undefined,workspaceNavigation:undefined})).toEqual({kind:'game'});
  } finally {
    ctrl?.destroy();game.dispose();root.remove();localStorage.removeItem(gamePagePreferenceKey);
  }
});
