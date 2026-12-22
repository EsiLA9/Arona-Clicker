import { expect,test } from 'vitest';
import { readFileSync } from 'node:fs';
import { nextTheme, withGroup, surfaceInk, nextVars } from '../../../src/ui/presentation/next-surface';
import { buildBackgroundView, renderBackground } from '../../../src/ui/presentation/background-service';
import type { ColorGroupDef } from '../../../src/data-services/contracts/color';
import type { AreaDef, InitDef } from '../../../src/data-services/contracts/world';
import { contrastRatio } from '../../../src/engine/core/color';

function content<T>(key:string):T[] {
  return JSON.parse(readFileSync('datapack/base@1.0.3/content/'+key+'.json','utf8'))[key];
}
test('base pack input projection and fallback matrix',()=>{
  const groups=content<ColorGroupDef>('colorGroups');
  const areas=content<AreaDef>('areas');
  const inits=content<InitDef>('inits');
  expect([groups.length,areas.length,inits.length]).toEqual([26,15,6]);
  for(const group of groups) {
    const {nodes}=nextTheme(withGroup({},group));
    const vars=nextVars(nodes);
    expect(contrastRatio(vars['--ink-on-panel'],nodes.panel),group.id).toBeGreaterThanOrEqual(4.5);
  }
  for(const init of inits) expect(nextTheme(init.theme!).nodes.primary).toBe(init.theme!.tokens!.primary);
  for(const area of areas) {
    const init=inits.find(i=>i.id===area.initId)!;
    const group=groups.find(g=>g.id===area.theme?.colorGroupId);
    const result=nextTheme(withGroup(area.theme??{},group),init.theme);
    expect(result.sources.primary,area.id).not.toBe('system');
    if(!group) expect(result.nodes.primary,area.id).toBe(init.theme!.tokens!.primary);
    console.log(area.id,result.nodes.primary,result.sources.primary);
  }
});
test('scoped samples and primitive plans',()=>{
  const view=buildBackgroundView([{kind:'solid',value:'var(--panel)'}],{} as never);
  view.next=true;
  expect(surfaceInk(view,{'--panel':'#0000ff'}).text).toBe('#ffffff');
  expect(surfaceInk(view,{'--panel':'#bbbbbb'}).text).not.toBe('#ffffff');
  expect(renderBackground(view,'presentation-host-background')).not.toContain('console-background-layer');
  const gradient=buildBackgroundView([{kind:'gradient',value:'linear-gradient(90deg, #000000, #ffffff)'}],{} as never);
  expect(surfaceInk(gradient,{}).protect).toBe(true);
});
