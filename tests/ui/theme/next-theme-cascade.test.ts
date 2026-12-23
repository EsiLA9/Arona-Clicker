// @vitest-environment happy-dom
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {literal} from '../../../src/engine/theme-next/color';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import {resolveSurface,surfaceState} from '../../../src/ui/presentation/next-surfaces';
import {applyPlan,bindRenderParts,clearPlan,compilePlan,type RenderPlan} from '../../../src/ui/presentation/next-render-plan';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';
const cssFiles=['layout.css','background.css','next-surfaces.css'];
const lit=(hex:string)=>({kind:'literal' as const,hex});
const scheme=resolveScheme({});
const resources={urlOf:()=>undefined};
const spec=(hostId:string,color:string)=>({hostId,base:{layers:[{paint:{kind:'solid' as const,color:lit(color)}}]}});
const fixture=()=>{
 const sheet=document.createElement('style');
 sheet.textContent=cssFiles.map(file=>readFileSync('src/ui/css/'+file,'utf8')).join('\n')
   +'\n#own-probe{background:#fafafa;color:#124365;border:1px solid #124365;}';
 document.head.append(sheet);document.documentElement.setAttribute('data-theme-next','');
 return ()=>{sheet.remove();document.documentElement.removeAttribute('data-theme-next');};
};
const normalize=(value:string)=>{const node=document.createElement('i');node.style.color=value;return node.style.color;};
it('0740 all explicit control states use the same solved body, icon and edge values despite legacy light/active modes',()=>{
 const dispose=fixture(),bar=document.createElement('header');
 bar.className='topbar';bar.innerHTML='<button class="toolbar-button presentation-host-target" data-theme-text-mode="light" data-theme-hover-text-mode="auto"><span class="presentation-host-content" data-next-ink="body">正文 <span data-next-ink="icon"><svg class="palette-mark"><path d="M0 0 L10 0 L10 10 Z"/></svg></span></span></button>';
 document.body.append(bar);
 const control=bar.querySelector('button')!,body=control.querySelector<HTMLElement>('[data-next-ink=body]')!,icon=control.querySelector<HTMLElement>('[data-next-ink=icon]')!;
 const key={viewId:'cascade',hostId:'header.button',instanceId:'real-template'};
 try{
   for(const input of [{},{hover:true},{active:true},{active:true,hover:true},{active:true,hover:true,disabled:true}]){
     const state=surfaceState(input);
     control.disabled=state==='disabled';control.dataset.themeState=state;
     const raw=resolveSurface(key,undefined,spec(key.hostId,state==='hover'?'#ededed':'#ffffff'),state,resources,scheme);
     // Different colors are intentionally valid over this light backing;
     // matching values cannot accidentally hide icon -> body inheritance.
     const resolved={...raw,ink:{...raw.ink,body:{...raw.ink.body,color:literal('#152638')},
       icon:{...raw.ink.icon,color:literal('#365478')}}};
     const plan=compilePlan(resolved,{controlKind:'button'});
     applyPlan(control,bindRenderParts(plan,[{kind:'body',target:body},{kind:'icon',target:icon}]));
     expect(control.dataset.nextSurfaceState).toBe(state);
     expect(getComputedStyle(body).color).toBe(normalize(plan.vars['--next-surface-body-ink']));
     expect(getComputedStyle(icon).color).toBe(normalize(plan.vars['--next-surface-icon-ink']));
     expect(getComputedStyle(control).borderTopColor).toBe(normalize(plan.vars['--next-surface-edge-ink']));
     expect(control.style.length).toBe(0);
   }
 }finally{clearPlan(control);bar.remove();dispose();}
});
it('0740 self-owned template receives no generic writes; a legacy ancestor cannot force its colors',()=>{
 const dispose=fixture(),panel=document.createElement('div');
 panel.className='presentation-host-target';panel.dataset.themeTextMode='light';
 panel.innerHTML='<span class="presentation-host-content" data-next-ink="body">outer <button id="own-probe" data-next-ink="body">own</button></span>';
 document.body.append(panel);
 const control=panel.querySelector('button')!;
 const outerKey={viewId:'cascade-own',hostId:'panel',instanceId:'outer'},ownKey={...outerKey,instanceId:'own'};
 const make=(color:string)=>compilePlan(resolveSurface(outerKey,undefined,spec('panel',color),'default',resources,scheme));
 const self={...resolveSurface(ownKey,undefined,spec('panel','#ffffff'),'default',resources,scheme),
   ownership:{mode:'own' as const,themeParts:[],controlParts:['body','background'] as const,requestedRoles:[]}};
 const own=compilePlan(self);
 const map=new Map<HTMLElement,RenderPlan>([[panel,make('#f0f0f0')],[control,own]]);
 try{
  for(const [node,plan] of map)applyPlan(node,plan,map);
  const before={color:getComputedStyle(control).color,background:getComputedStyle(control).backgroundColor};
  expect(before.color).toBe(normalize('#124365'));expect(before.background).toBe(normalize('#fafafa'));
  expect(control.hasAttribute('data-next-rule')).toBe(false);
  expect(control.hasAttribute('data-next-paint')).toBe(false);
  map.set(panel,make('#172033'));for(const [node,plan] of map)applyPlan(node,plan,map);
  expect({color:getComputedStyle(control).color,background:getComputedStyle(control).backgroundColor}).toEqual(before);
  expect(control.style.length).toBe(0);
 }finally{
  clearPlan(control);clearPlan(panel);panel.remove();dispose();
 }
 expect(nextThemeSheetMetrics(document)).toMatchObject({sheets:0,rules:0});
});
