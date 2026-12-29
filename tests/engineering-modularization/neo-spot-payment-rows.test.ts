// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { renderWorkingSpotPayments } from '../../src/ui/runtime-editor/working-spot-payments';
import type { UIContext } from '../../src/ui/runtime/context';
const ctx={escapeHtml:(value:string)=>value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')} as UIContext;
it('mounts the common price row inside each purchase and upgrade alternative with the original author path',()=>{
  const first={id:'coins',label:'硬币',costs:[{type:'resource',resourceId:'base:resource:credit',amount:{type:'const',value:9}}]};
  const second={id:'gift',label:'礼物',costs:[{type:'item',itemId:'base:item:gift',amount:{type:'const',value:2},futureField:{preserve:true}}]};
  const purchase=[first,second], upgrades=[{level:2,effects:[],paymentOptions:[second,first]}];
  const before=structuredClone({purchase,upgrades});
  const root=document.createElement('div');
  root.innerHTML=renderWorkingSpotPayments(ctx,purchase,upgrades,3,false,false,true);
  expect([...root.querySelectorAll<HTMLButtonElement>('[data-neo-world-amount]')].map(b=>JSON.parse(b.dataset.workingList!))).toEqual([
    ['purchaseOptions',0,'costs'],['purchaseOptions',1,'costs'],['levelUpgrades',0,'paymentOptions',0,'costs'],['levelUpgrades',0,'paymentOptions',1,'costs'],
  ]);
  expect(root.textContent).toContain('资源 base:resource:credit × 9');
  expect(root.textContent).toContain('物品 base:item:gift × 2');
  expect({purchase,upgrades}).toEqual(before);
  root.innerHTML=renderWorkingSpotPayments(ctx,purchase,upgrades,3,false,true,true);
  expect(root.querySelector('[data-neo-world-amount]')).toBeNull();
  expect(root.textContent).toContain('base:item:gift');
});
