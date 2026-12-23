// @vitest-environment happy-dom
import {it,expect} from 'vitest';
import {placementEdges,BindingIssue} from '../../../src/ui/presentation/next-control-relations';
import {buildControlForest} from '../../../src/ui/presentation/next-control-forest';
import type {ThemePlacement} from '../../../src/ui/presentation/next-consumer-bindings';
const box=()=>document.createElement('div');
function fixture(){const root=box(),a=box(),b=box(),part=box(),bad=box(),canvas=box();root.append(a,b,canvas);a.append(part);
 const rows:ThemePlacement[]=[{host:root,hostId:'root',instanceId:'root',independent:true},{host:canvas,hostId:'global',instanceId:'canvas',intent:'canvas'},{host:a,hostId:'card',instanceId:'a',intent:'panel',parts:[part]},{host:b,hostId:'modal',instanceId:'b',intent:'panel',sourcePath:'spots/factory/theme'}];return {a,b,root,part,bad,canvas,rows,go:()=>placementEdges(new Map(rows.map(p=>[p.host,p])),'main',document,root,canvas)};}
const caught=(fn:()=>unknown)=>{try{fn();return;}catch(e){return e;}};
it.each([['logicalParent','themeParent'],['backing','backingParent'],['styleParent','styleParent']] as const)('cycles are controlled in adapter and pure forest: %s',(field,rel)=>{
 const f=fixture(); f.rows[2][field]=f.b;f.rows[3][field]=f.a;expect(caught(f.go)).toMatchObject({code:'control-cycle',relation:rel});
 const base={kind:'surface' as const,renderer:'standard' as const,capabilities:{id:'bare',parts:[],take:[]},sourceIds:[]};
 const a={viewId:'v',hostId:'a',instanceId:'1'},b={viewId:'v',hostId:'b',instanceId:'2'};
 expect(caught(()=>buildControlForest([{...base,key:a,[rel]:b},{...base,key:b,[rel]:a}]))).toMatchObject({code:'control-cycle',relation:rel,viewId:'v'});
 expect(caught(()=>buildControlForest([{...base,key:a,[rel]:b}]))).toMatchObject({code:'control-parent-missing',relation:rel,instance:a,target:b});
});
it('keeps explicit lost opener separate from implicit root; named inner button part belongs to one view',()=>{
 const f=fixture();f.rows[3].opener=f.part;expect(f.go().edges.get(f.b)?.logical).toBe(f.a);f.rows[3].opener=null;
 expect(caught(f.go)).toMatchObject({code:'control-parent-missing',relation:'opener',sourcePath:'spots/factory/theme'});delete f.rows[3].opener;expect(f.go().edges.get(f.b)?.logical).toBe(f.root);
 f.rows[3].viewId='another-ui';expect(caught(f.go)).toMatchObject({code:'control-foreign-view'});delete f.rows[3].viewId;
 f.rows[3].parts=[f.part];expect(caught(f.go)).toMatchObject({code:'control-part-conflict'});delete f.rows[3].parts;
 f.rows[3].opener=document.implementation.createHTMLDocument().createElement('i');expect(caught(f.go)).toBeInstanceOf(BindingIssue);
 f.rows[3].opener=f.a;f.rows[3].logicalParent=f.canvas;expect(caught(f.go)).toMatchObject({code:'control-parent-conflict'});
});
