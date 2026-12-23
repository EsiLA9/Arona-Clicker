// @vitest-environment happy-dom
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';
import {expect,it,vi} from 'vitest';
import {literal,css} from '../../../src/engine/theme-next/color';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import {resolveSurface} from '../../../src/ui/presentation/next-surfaces';
import {compilePlan,compileScopePlan,applyPlan,clearPlan,type RenderPlan} from '../../../src/ui/presentation/next-render-plan';
import {nextThemeSheetMetrics,bindThemeRules} from '../../../src/ui/presentation/next-theme-sheet';

const fixtureStyle=readFileSync('src/ui/css/next-surfaces.css','utf8');
const lit=(hex:string)=>({kind:'literal' as const,hex});
const base=resolveScheme({local:{id:'base',revision:'1',palette:[],roles:{primary:lit('#305da4'),bg:lit('#ffffff')},surfaces:[],omitCanvasBase:false}});
const resources={urlOf:()=>undefined};
const host=(id:string,color:string,view='test')=>resolveSurface({hostId:'card',instanceId:id,viewId:view},undefined,{
  hostId:'card',base:{layers:[{paint:{kind:'solid',color:lit(color)}}]}
},'default',resources,base);
const normalize=(value:string)=>{const el=document.createElement('span');el.style.color=value;return el.style.color;};
const mount=(doc=document)=>{
  doc.documentElement.setAttribute('data-theme-next','');
  const style=doc.createElement('style');style.textContent=fixtureStyle;doc.head.append(style);
  const root=doc.createElement('div');doc.body.append(root);
  return {root,style,clear(){style.remove();root.remove();doc.documentElement.removeAttribute('data-theme-next');}};
};
const computed=(node:HTMLElement,property:string)=>node.ownerDocument.defaultView!.getComputedStyle(node).getPropertyValue(property);

it('0739 reuses ordinary rules across 1→100→1000 controls and releases the same view exactly',()=>{
  const {root,clear}=mount(),nodes:HTMLElement[]=[];
  const rootPlan=compileScopePlan({hostId:'root',instanceId:'root',viewId:'test'},base);
  const childPlan=compilePlan(host('button','#406080'),{controlKind:'button'});
  const map=new Map<HTMLElement,RenderPlan>([[root,rootPlan]]);
  applyPlan(root,rootPlan,map);
  try{
    let initial:ReturnType<typeof nextThemeSheetMetrics>|undefined;
    for(let i=0;i<1000;i++){
      const el=document.createElement('button');root.append(el);nodes.push(el);
      map.set(el,childPlan);applyPlan(el,childPlan,map);
      if(i===0)initial=nextThemeSheetMetrics(document);
      if([0,99,999].includes(i)){
        const snap=nextThemeSheetMetrics(document);
        expect(snap.rules).toBe(initial!.rules);expect(snap.declarations).toBe(initial!.declarations);
        expect(snap.sheets).toBe(1);expect(snap.views).toBe(1);
      }
      expect(el.style.length).toBe(0);
    }
    expect(computed(nodes[999],'background-color')).toBe(normalize(css(literal('#406080'))));
  }finally{
    for(const n of nodes)clearPlan(n);clearPlan(root);clear();
  }
  expect(nextThemeSheetMetrics(document)).toMatchObject({sheets:0,rules:0,views:0,refs:0});
});

it('0739 scope deltas restore logical colors across a different physical parent',()=>{
  const {root,clear}=mount();
  const card=document.createElement('article'),action=document.createElement('button');root.append(card);card.append(action);
  const rootPlan=compileScopePlan({hostId:'root',instanceId:'root',viewId:'test'},base);
  const red=resolveScheme({parent:base,local:{id:'red',revision:'1',palette:[],roles:{primary:lit('#e02531')},surfaces:[],omitCanvasBase:false}});
  const ownCard={...host('red','#eeeeee'),scheme:red};
  const original=compilePlan(ownCard),restore=compilePlan(host('restore','#d0e0ef'),{controlKind:'button'});
  const map=new Map([[root,rootPlan],[card,original],[action,restore]]);
  try{
    for(const [el,plan] of map)applyPlan(el,plan,map);
    expect(computed(card,'--theme-node-primary').trim()).toBe(css(red.roles.primary.value));
    expect(computed(action,'--theme-node-primary').trim()).toBe(css(base.roles.primary.value));
    expect(action.style.length).toBe(0);
    root.append(action);applyPlan(action,restore,map);
    // The inherited property must affect actual rendering; Happy DOM does not
    // consistently report inherited custom properties after CSSOM removal.
    const leaf=document.createElement('span');leaf.style.color='var(--theme-node-primary)';action.append(leaf);
    expect(computed(leaf,'color')).toBe(normalize(css(base.roles.primary.value)));
  }finally{for(const el of [action,card,root])clearPlan(el);clear();}
});

it('0739 varies one paint value without duplicating every root/color/control declaration',()=>{
  const {root,clear}=mount(),nodes:HTMLElement[]=[];
  const rootPlan=compileScopePlan({hostId:'root',instanceId:'root',viewId:'test'},base);
  const map=new Map<HTMLElement,RenderPlan>([[root,rootPlan]]);
  applyPlan(root,rootPlan,map);
  try{
    const basePlan=compilePlan(host('control','#406080'),{controlKind:'button'});
    for(let i=0;i<1000;i++){
      // Adjust a single trusted final background color in an internal test.
      // The other resolved values and static properties are shared exactly.
      const plan={...basePlan,fingerprint:String(i),styles:{...basePlan.styles,'background-color':'rgb('+((i>>8)&255)+','+(i&255)+',128)'}};
      const el=document.createElement('button');root.append(el);nodes.push(el);
      map.set(el,plan);applyPlan(el,plan,map);
      expect(el.style.length).toBe(0);
    }
    const snap=nextThemeSheetMetrics(document);
    expect(snap.rules).toBeLessThan(1020);
    expect(snap.declarations).toBeLessThan(1200);
  }finally{for(const n of nodes)clearPlan(n);clearPlan(root);clear();}
});

it('0739 retains other adopted sheets and supports one bounded fallback sheet per Document',()=>{
  const external=new CSSStyleSheet();external.insertRule('.untouched{color:red}');
  const prior=[...document.adoptedStyleSheets];document.adoptedStyleSheets=[...prior,external];
  let a=bindThemeRules(document,'first',[{'--theme-node-primary':'#123456'}]);
  let b=bindThemeRules(document,'second',[{'--theme-node-primary':'#123456'}]);
  try{
    expect(nextThemeSheetMetrics(document)).toMatchObject({sheets:1,rules:1,views:2,mode:'adopted'});
    expect(document.adoptedStyleSheets.slice(0,-1)).toEqual([...prior,external]);
    a!.release();a=undefined;expect(nextThemeSheetMetrics(document).rules).toBe(1);
    b!.release();b=undefined;expect(document.adoptedStyleSheets).toEqual([...prior,external]);
  }finally{a?.release();b?.release();document.adoptedStyleSheets=prior;}
  const fallback=new Window();
  const doc=fallback.document as unknown as Document;
  Object.defineProperty(doc,'adoptedStyleSheets',{value:undefined,configurable:true});
  const root=doc.createElement('div');doc.body.append(root);
  const one=bindThemeRules(doc,'fallback',[{'--theme-node-primary':'#123456'}])!;
  const two=bindThemeRules(doc,'fallback',[{'--theme-node-primary':'#654321'}])!;
  try{
    expect(nextThemeSheetMetrics(doc)).toMatchObject({sheets:1,rules:2,mode:'style'});
    root.setAttribute('data-next-rule',one.blocks[0].id);
    expect(computed(root,'--theme-node-primary').trim()).toBe('#123456');
    expect(doc.querySelectorAll('style[data-next-theme-sheet]')).toHaveLength(1);
  }finally{one.release();two.release();expect(doc.querySelectorAll('style[data-next-theme-sheet]')).toHaveLength(0);void fallback.close();}
});

it('0739 rejects unregistered or raw declaration injection before CSSOM writes',()=>{
  expect(()=>bindThemeRules(document,'bad',[{'--theme-node-primary':'red;}body{color:red'}])).toThrow();
  expect(()=>bindThemeRules(document,'bad',[{'--arbitrary':'red'}])).toThrow();
  expect(nextThemeSheetMetrics(document).sheets).toBe(0);
});

it('0739 failed CSSOM deletion keeps the last lease recoverable',()=>{
 const binding=bindThemeRules(document,'failure',[{'--theme-node-primary':'#334455'}])!;
 const sheet=document.adoptedStyleSheets[document.adoptedStyleSheets.length-1]!;
 const remove=vi.spyOn(sheet,'deleteRule').mockImplementationOnce(()=>{throw Error('blocked delete');});
 try{
   expect(()=>binding.release()).toThrow('blocked delete');
   expect(nextThemeSheetMetrics(document)).toMatchObject({rules:1,refs:1,views:1});
   binding.release();expect(nextThemeSheetMetrics(document)).toMatchObject({rules:0,refs:0,views:0});
 }finally{remove.mockRestore();binding.release();}
});

it('0739 shares ten local themes among 1000 controls',()=>{
 const {root,clear}=mount();
 const rootPlan=compileScopePlan({hostId:'root',instanceId:'root',viewId:'test'},base);
 const map=new Map<HTMLElement,RenderPlan>([[root,rootPlan]]);
 const templates=Array.from({length:10},(_,i)=>{
   const scheme=resolveScheme({parent:base,local:{id:'local'+i,revision:'1',palette:[],roles:{primary:lit('#'+(0x302030+i*0x10101).toString(16))},surfaces:[],omitCanvasBase:false}});
   return compilePlan({...host('local'+i,'#ffffff'),scheme},{controlKind:'button'});
 });
 applyPlan(root,rootPlan,map);
 const nodes:HTMLElement[]=[];
 try{
   let first:number|undefined;
   for(let i=0;i<1000;i++){
     const node=document.createElement('button');root.append(node);nodes.push(node);
     const template=templates[i%10];map.set(node,template);applyPlan(node,template,map);
     if(i===9)first=nextThemeSheetMetrics(document).rules;
     expect(node.style.length).toBe(0);
   }
   expect(nextThemeSheetMetrics(document).rules).toBe(first);
 }finally{for(const node of nodes)clearPlan(node);clearPlan(root);clear();}
});
