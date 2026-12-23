// @vitest-environment happy-dom
import {describe,it,expect} from 'vitest';
import {collectNextConsumerPlans,ConsumerThemeCache,makeConsumerTheme,markedPlacement,type ThemePlacement} from '../../../src/ui/presentation/next-consumer-bindings';
import {ControlIndex} from '../../../src/ui/presentation/next-control-index';
import {literal} from '../../../src/engine/theme-next/color';
import type {UIContext} from '../../../src/ui/runtime/context';

function fixture(html:string){
  const container=document.createElement('main');container.innerHTML=html;
  const ctx={game:{registry:{colorGroups:new Map()},pics:{urlOf:()=>undefined}}} as unknown as UIContext;
  const cache=new ConsumerThemeCache();
  ctx.next=makeConsumerTheme(ctx,{display:{viewId:'ownership',contentRevision:'1',sessionRevision:0},groups:new Map(),local:{
    id:'demo',revision:'1',palette:[],roles:{},omitCanvasBase:false,surfaces:[
      {hostId:'rightPanel.same',base:{layers:[{id:'paint',paint:{kind:'solid',color:{kind:'literal',hex:'#eeeedd'}}}]}},
      {hostId:'private',base:{},paintPolicy:{mode:'own'}},
    ]}},undefined,cache);
  const host=(id:string)=>container.querySelector<HTMLElement>('#'+id)!;
  const full=(placements:ThemePlacement[]=[])=>collectNextConsumerPlans(container,ctx,undefined,{placements});
  return {container,ctx,cache,host,full};
}

describe('0749 actual output ownership',()=>{
  it('same host ID gives no surface, scheme, ink calculation or plan to ordinary structural instances',()=>{
    const f=fixture('<div id="none" data-next-host-id="rightPanel.same" data-ui-host-intent="structure"><button id="real" data-next-host-id="rightPanel.same" data-ui-host-intent="panel"></button></div>');
    const rows=f.full(),none=rows.find(b=>b.host===f.host('none'))!,real=rows.find(b=>b.host===f.host('real'))!;
    expect(none.node.key.hostId).toBe(real.node.key.hostId);
    expect(none.surface).toBeUndefined();expect(none.plan).toBeUndefined();
    expect(none.unconsumedVisual).toBe('template-does-not-own-surface');
    expect(real.surface?.samples.colors).toEqual([literal('#eeeedd')]);
    expect(real.plan).toBeDefined();
    expect(f.cache.counts.roots).toBe(1);
    expect(f.cache.surfaces.counts.solves).toBe(1);expect(f.cache.surfaces.counts.ink).toBe(4);
    expect(f.cache.counts.plans).toBe(1);expect(f.cache.counts.contentInk).toBe(0);
  });
  it('adds 1000 registered wrappers around the same 100 surfaces without more visual solves and resource intents',()=>{
    function measure(layers:number){
      const item=(i:number)=>'<section data-next-host-id="card" data-next-instance="'+i+'" data-ui-host-intent="card">'+Array.from({length:layers},(_,j)=>'<div data-next-host-id="wrapper" data-next-instance="'+i+'-'+j+'" data-ui-host-intent="structure">').join('')+'<span data-next-ink="body">Text</span>'+'</div>'.repeat(layers)+'</section>';
      const f=fixture(Array.from({length:100},(_,i)=>item(i)).join(''));
      const rows=f.full(),drawn=rows.filter(x=>x.plan!==undefined);
      expect(rows.length).toBe(100*(1+layers));expect(drawn.length).toBe(100);
      expect(drawn.every(b=>b.parts.length===1)).toBe(true);
      expect(rows.filter(b=>b.surface).length).toBe(100);
      return {solves:f.cache.surfaces.counts.solves,ink:f.cache.surfaces.counts.ink,...f.cache.counts};
    }
    const base=measure(0);expect(measure(1)).toEqual(base);expect(measure(10)).toEqual(base);
  });
  it('keeps fixed template samples separate from paint entitlement; only content requests foreground',()=>{
    const f=fixture('<section id="card" data-next-host-id="card" data-ui-host-intent="card"><div id="shell" data-next-host-id="shell" data-ui-host-intent="structure" style="background-color:#1e2832"><span id="content" data-next-host-id="ink" data-ui-host-intent="body" data-next-ink="body">Text</span></div></section>');
    const shell=f.host('shell'),rows=f.full([{...markedPlacement(shell),backingContribution:{kind:'template',color:literal('#1e2832')}}]);
    const get=(id:string)=>rows.find(b=>b.host===f.host(id))!;
    expect(get('shell').plan).toBeUndefined();expect(get('shell').surface).toBeUndefined();
    expect(get('shell').samples.colors).toEqual([literal('#1e2832')]);
    expect(get('content').surface).toBeUndefined();
    expect(get('content').samples).toEqual(get('shell').samples);
    expect(get('content').plan?.contentInk).toBeDefined();
    expect(get('card').parts).toEqual([]);
    expect(f.cache.counts.contentInk).toBe(1);
  });
  it('cannot reclaim an ink target hidden behind a trusted fixed/own boundary',()=>{
    const f=fixture('<section id="outer" data-next-host-id="card" data-ui-host-intent="card"><div id="shell" data-next-host-id="private" data-ui-host-intent="image-card" data-next-background-provider="image" data-next-background-opacity="1" data-next-background-pic="img"><span id="private-text" data-next-ink="body">Private</span></div><span id="ordinary-text" data-next-ink="body">Outer</span></section>');
    const rows=f.full(),outer=rows.find(b=>b.host===f.host('outer'))!,shell=rows.find(b=>b.host===f.host('shell'))!;
    expect(shell.surface).toBeUndefined();expect(shell.ownership.mode).toBe('own');
    expect(shell.samples.confidence).toBe('unknown');
    expect(outer.parts.map(p=>p.target.id)).toEqual(['ordinary-text']);
    expect(shell.parts).toEqual([]);
  });
  it('a fixed author bubble never loses inline ink or background while actual backing stays unknown',()=>{
    const f=fixture('<section id="outer" data-next-host-id="card" data-ui-host-intent="card"><span id="fixed" data-next-host-id="rightPanel.same" data-ui-host-intent="panel" data-ui-host-backing="unknown" data-ui-host-fixed-parts="body muted icon protection background backgroundEffect decoration" data-ui-host-fixed-ink="#fff" style="background-color:#1e2832;color:#fff">Author</span><span id="text" data-next-host-id="narration" data-ui-host-intent="fixed-content" data-ui-host-fixed-ink="#fff" style="color:#fff">Narration</span></section>');
    const rows=f.full(),fixed=rows.find(b=>b.host===f.host('fixed'))!,text=rows.find(b=>b.host===f.host('text'))!;
    expect(fixed.ownership.controlParts).toContain('background');
    expect(fixed.ownership.themeParts).not.toContain('body');
    expect(fixed.surface?.stack).toEqual([]);
    expect(fixed.samples.confidence).toBe('unknown');
    expect(fixed.plan?.styles['background-color']).toBeUndefined();
    expect(fixed.plan?.styles['background-image']).toBeUndefined();
    expect(fixed.plan?.styles.color).toBeUndefined();
    expect(fixed.fixedInkRisk()?.status).toBe('unknown');
    expect(text.surface).toBeUndefined();expect(text.plan).toBeUndefined();
    expect(text.fixedInkRisk()).toBeDefined();
  });
  it('only explicit fallback hosts respond to a general column declaration, including its removal',()=>{
    const f=fixture('<section id="chosen" data-next-host-id="rightPanel.chosen" data-ui-host-intent="panel" data-ui-host-fallback="rightPanel"></section><section id="other" data-next-host-id="rightPanel.other" data-ui-host-intent="panel"></section><section id="none" data-next-host-id="rightPanel.none" data-ui-host-intent="structure"></section>');
    const index=new ControlIndex(f.full()),chosen=f.host('chosen'),original=index.byElement.get(chosen)!.samples;
    expect([...index.hosts.get('rightPanel')??[]].map(b=>b.host)).toEqual([chosen]);
    const base=f.ctx.next!.input;
    for(const active of [true,false]){
      f.ctx.next=makeConsumerTheme(f.ctx,{...base,local:{...base.local!,surfaces:active?[...base.local!.surfaces,{hostId:'rightPanel',base:{layers:[{id:'generic-fill',paint:{kind:'solid',color:{kind:'literal',hex:'#1e2832'}}}]}}]:base.local!.surfaces}},undefined,f.cache);
      const changed=new Map([...index.hosts.get('rightPanel')??[]].map(b=>[b.host,b.placement]));
      const result=index.prepare(changed,new Set(),new Set(),(placements,hasExternalDependents)=>collectNextConsumerPlans(f.container,f.ctx,undefined,{exact:true,placements,hasExternalDependents}));
      expect(result.rows.map(b=>b.host)).toEqual([chosen]);
      result.apply();
      expect(index.byElement.get(chosen)?.samples).toEqual(active?{colors:[literal('#1e2832')],confidence:'known',causes:[]}:original);
      expect(index.byElement.get(f.host('none'))?.plan).toBeUndefined();
    }
  });
  it('retains one instance while revoking and regranting its output; updates a real dependent backing',()=>{
    const f=fixture('<div id="outer" data-next-host-id="card" data-ui-host-intent="card"><div id="target" data-next-host-id="rightPanel.same" data-ui-host-intent="panel"><span id="child" data-next-host-id="text" data-ui-host-intent="body">text</span></div></div>');
    const index=new ControlIndex(f.full()),target=f.host('target'),child=f.host('child');
    const original=index.byElement.get(target)!;
    for(let i=0;i<6;i++){
      target.dataset.uiHostIntent=i%2===0?'structure':'panel';
      const batch=index.prepare(new Map([[target,markedPlacement(target)]]),new Set(),new Set(),(placements,hasExternalDependents)=>collectNextConsumerPlans(f.container,f.ctx,undefined,{exact:true,placements,hasExternalDependents}));
      expect(batch.removedOutputs.has(target)).toBe(i%2===0);
      batch.apply();
      expect(index.byElement.get(target)).toBe(original);
      expect(!!original.plan).toBe(i%2===1);
      const fresh=f.full().find(b=>b.host===child)!;
      expect(index.byElement.get(child)?.samples).toEqual(fresh.samples);
      expect(index.byElement.get(child)?.node.backingParent).toEqual(fresh.node.backingParent);
    }
  });
});