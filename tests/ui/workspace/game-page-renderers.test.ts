import { describe, expect, it } from 'vitest';
import { selectGamePage, type GamePageRegistry } from '../../../src/ui/workspace/game-page-renderers';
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