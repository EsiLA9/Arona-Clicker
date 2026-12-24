// @vitest-environment happy-dom
import { buildNextPagePaint, applyNextPagePaint, paintNextPagePortal } from '../../../src/ui/workspace/game-page-theme';
import { resolveScheme } from '../../../src/engine/theme-next';
import type { UIContext } from '../../../src/ui/runtime/context';
import { describe, expect, it } from 'vitest';
import { gamePagePreferenceKey, readGamePagePreference, rememberGamePagePreference, selectGamePage, type GamePageRegistry } from '../../../src/ui/workspace/game-page-renderers';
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
    const fallback=selectGamePage(readGamePagePreference(),{kind:'character',variantId:'unmigrated'});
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