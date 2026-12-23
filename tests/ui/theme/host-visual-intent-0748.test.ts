// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import type {ThemePlacement} from '../../../src/ui/presentation/next-consumer-bindings';
import {hostVisualContract, hostIntentAttributes, readHostIntent, readHostBacking, readHostFixedParts, uiHostSurfaceIntent} from '../../../src/ui/presentation/host-visual-intent';
import {placementEdges} from '../../../src/ui/presentation/next-control-relations';
import {buildControlForest,resolvePaintOwnership,type ScopedSource} from '../../../src/ui/presentation/next-control-forest';
import type {PaintPolicy} from '../../../src/engine/types/theme';
import {literal} from '../../../src/engine/theme-next/color';

const doc=()=>document.implementation.createHTMLDocument('visual ownership');
function add(parent:HTMLElement,tag='div'){
  const child=parent.ownerDocument.createElement(tag);parent.append(child);return child;
}
function placement(host:HTMLElement,hostId:string,instanceId:string,options:Partial<ThemePlacement>={}):ThemePlacement {
  return {host,hostId,instanceId,...options};
}
function fixture(){
  const d=doc(),root=d.documentElement,canvas=add(d.body),surface=add(d.body),fixed=add(surface),chain=add(fixed),marker=add(chain,'button'),text=add(marker,'span'),sibling=add(d.body),opener=add(surface,'button');
  const rows=[
    placement(root,'global','root',{intent:'scope'}),
    placement(canvas,'global','canvas',{intent:'canvas',logicalParent:root}),
    placement(surface,'rightPanel.spot','panel',{intent:'panel'}),
    placement(fixed,'business','fixed',{intent:'structure',backingContribution:{kind:'template',color:literal('#1e2832')}}),
    placement(chain,'business','packing'),
    placement(marker,'rightPanel.spot','none'),
    placement(sibling,'header','css-parent',{intent:'scope'}),
    placement(opener,'card.action','open',{intent:'mini-action'})
  ];
  const go=()=>placementEdges(new Map(rows.map(p=>[p.host,p])),'v',d,root,canvas);
  return {d,root,canvas,surface,fixed,chain,marker,text,sibling,opener,rows,go};
}
it('takes intent from template only; no ID, tag, or descendant grants paint and no author-supplied color is decoded',()=>{
  const f=fixture();f.marker.innerHTML='<span data-next-ink="edge"></span>';
  expect(readHostIntent(f.marker)).toBe('structure');
  expect(hostVisualContract().capabilities.parts).toEqual([]);
  expect(hostVisualContract('panel').baseRole).toBe('panel');
  expect(hostVisualContract('native').capabilities.parts).toEqual(['body']);
  expect(hostIntentAttributes('none')).toContain('="structure"');
  expect(uiHostSurfaceIntent('none','center.conversation')).toBe('scope');
  f.marker.dataset.uiHostFixedParts='body  background body';
  expect(readHostFixedParts(f.marker)).toEqual(['body','background']);
  f.marker.dataset.uiHostFixedParts='body position';
  expect(()=>readHostFixedParts(f.marker)).toThrow(/unknown-host-fixed-part/);
  f.marker.setAttribute('data-ui-host-backing','unknown');
  expect(readHostBacking(f.marker).kind).toBe('unknown');
  f.marker.setAttribute('data-ui-host-backing','#ff0077');
  expect(()=>readHostBacking(f.marker)).toThrow(/unknown-host-backing/);
});
it('keeps logical, backing and physical style edges independently resolvable through transparent packaging',()=>{
  const f=fixture(),{edges}=f.go(),fixed=edges.get(f.fixed)!,packing=edges.get(f.marker)!;
  expect(fixed.logical).toBe(f.surface);
  expect(fixed.backing).toBe(f.surface);
  expect(packing.logical).toBe(f.chain); // a logical carrier, not a new group
  expect(packing.backing).toBe(f.fixed); // fixed product background is not pass-through
  expect(packing.style).toBe(f.surface);
  expect(f.go().partOwner(f.text)).toBe(f.fixed);
  f.rows[3].backingContribution={kind:'unknown',reason:'custom image'};
  expect(f.go().edges.get(f.marker)?.backing).toBe(f.fixed);
  f.rows[3].backingContribution={kind:'pass-through'};
  expect(f.go().edges.get(f.marker)?.backing).toBe(f.surface);
  expect(f.go().partOwner(f.text)).toBe(f.surface);
});
it('a collector without an artificial root still uses the nearest physical backing',()=>{
  const f=fixture(),rows=f.rows.filter(row=>row.host!==f.root&&row.host!==f.canvas);
  const {edges}=placementEdges(new Map(rows.map(row=>[row.host,row])),'v',f.d);
  expect(edges.get(f.marker)?.backing).toBe(f.fixed);
});
it('does not steal ink from a content boundary excluded by a local candidate update',()=>{
  const f=fixture();
  f.marker.setAttribute('data-ui-host-intent','body');
  const inner=add(f.marker,'span');inner.dataset.nextInk='body';
  const rows=f.rows.filter(row=>row.host!==f.marker);
  const result=placementEdges(new Map(rows.map(row=>[row.host,row])),'v',f.d,f.root,f.canvas);
  expect(result.partOwner(inner)).toBe(f.marker);
  f.rows[2].parts=[inner];
  expect(f.go).toThrow(/control-part-conflict/);
});
it('staged portal has an opener, a different backing and an actual physical scope, not virtual style ancestry',()=>{
  const f=fixture(),portal=f.d.createElement('div');
  f.rows.push(placement(portal,'overlay','staged',{intent:'overlay',opener:f.opener,backing:f.canvas,physicalParent:f.sibling,styleParent:f.sibling}));
  expect(f.go().edges.get(portal)).toEqual({logical:f.opener,backing:f.canvas,style:f.sibling});
  delete f.rows[f.rows.length-1].physicalParent;
  expect(f.go).toThrow(/control-physical-parent-missing/);
  f.rows[f.rows.length-1].physicalParent=f.sibling;
  f.rows[f.rows.length-1].styleParent=f.surface;
  expect(f.go).toThrow(/control-style-parent-conflict/);
  f.rows[f.rows.length-1].styleParent=f.sibling;
  f.d.body.append(portal);
  expect(f.go).toThrow(/control-physical-parent-conflict/);
});
it('an inherited own policy crosses an unpainted carrier without granting parts, but unsupported direct own still refuses',()=>{
  const carrierKey={viewId:'v',hostId:'carrier',instanceId:'1'},sourceKey={viewId:'v',hostId:'source',instanceId:'2'};
  const carrier=buildControlForest([{key:carrierKey,kind:'surface',renderer:'standard',capabilities:hostVisualContract().capabilities,sourceIds:[]}]).nodes.values().next().value!;
  const policy:ScopedSource<PaintPolicy>={id:'source',owner:sourceKey,groupRoot:sourceKey,reach:'subtree',declaration:{mode:'own'}};
  expect(resolvePaintOwnership(carrier,[policy])).toMatchObject({mode:'own',themeParts:[],controlParts:[]});
  expect(()=>resolvePaintOwnership(carrier,[{...policy,owner:carrierKey}])).toThrow(/control-own-unsupported/);
  const content={...carrier,capabilities:hostVisualContract('body').capabilities};
  const inherited=resolvePaintOwnership(content,[policy]);
  expect(inherited.themeParts).toEqual([]);
  expect(inherited.controlParts).toEqual(['body','protection']);
  expect(()=>resolvePaintOwnership(content,[{...policy,owner:carrierKey}])).toThrow(/control-own-unsupported/);
});