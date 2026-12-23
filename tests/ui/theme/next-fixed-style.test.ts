// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { resolveScheme } from '../../../src/engine/theme-next/scheme';
import { resolveSurface } from '../../../src/ui/presentation/next-surfaces';
import { compilePlan, applyPlan, clearPlan } from '../../../src/ui/presentation/next-render-plan';
import { checkCurrentFragment } from '../../../src/data-services/authoring/schema/read';

test('0745 maker-owned functional edge is static; geometry and decoration remain independent',()=>{
  const root=resolveScheme({});
  const key={viewId:'test',hostId:'header.button',instanceId:'palette'};
  const spec={hostId:key.hostId,geometry:{cornerRadius:11},decoration:{width:3,style:'dashed' as const},base:{}};
  const surface=resolveSurface(key,undefined,spec,'default',{urlOf:()=>undefined},root);
  const plan=compilePlan(surface,{controlKind:"button"});
  expect(plan.styles).not.toHaveProperty('border-width');
  expect(plan.styles).not.toHaveProperty('border-style');
  expect(plan.styles['border-radius']).toBe('11px');
  expect(plan.children.find(child=>child.kind==='stroke')?.styles.border).toMatch(/^3px dashed/);
  const css=readFileSync('src/ui/css/next-surfaces.css','utf8');
  expect(css).toMatch(/border-style:\s*solid/);
  expect(css).toMatch(/border-width:\s*1px/);
  const button=document.createElement('button');
  button.style.borderWidth='4px';
  applyPlan(button,plan);
  expect(button.style.borderWidth).toBe('4px');
  clearPlan(button);
  expect(button.style.borderWidth).toBe('4px');
});
test('0745 example remains private; CSS text, selectors, style options and numbers are not pack fields',()=>{
  for(const [field,value] of Object.entries({css:'border:2px solid red',className:'ac-edge-emphasis',
    selector:'.header',stylePreset:'emphasis',style:'border: 2px solid blue',borderWidth:2,properties:{color:'red'},vars:{ink:'#fff'}})){
    const input={themeDesigns:[{id:'demo:themedesign:x',name:'Test',theme:{presentation:{hosts:[{id:'header.button',[field]:value}]}}}]};
    expect(checkCurrentFragment(input)).toContainEqual(expect.objectContaining({pointer:'/themeDesigns/0/theme/presentation/hosts/0/'+field,code:'shape.unknown-field'}));
  }
  expect(checkCurrentFragment({themeDesigns:[{id:'demo:themedesign:x',name:'Test',theme:{presentation:{hosts:[{id:'header.button',cornerRadius:11,decoration:{width:3,style:'dashed'}}]}}}]})).toEqual([]);
});
