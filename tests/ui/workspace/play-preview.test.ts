// @vitest-environment happy-dom
import {it,expect,vi} from 'vitest';
import {samplePlayColors} from '../../../src/ui/workspace/play-color-sampling';
import {playMeterWeights,renderPlayResourceMeter} from '../../../src/ui/components/world/play-resource-meter';
import {renderPlayConfrontation,PlaySilhouette} from '../../../src/ui/components/world/play-roaming-components';
import type {UIContext} from '../../../src/ui/runtime/context';
it('samples stable opaque colors only, and uses a neutral meter for absent or invalid weights',()=>{
 const input=new Uint8ClampedArray([255,0,0,0,10,20,30,255,10,20,30,255]);
 expect(samplePlayColors(input)[0].color).toBe('#0a141e');
 expect(samplePlayColors(new Uint8ClampedArray([255,0,0,0]))).toEqual([]);
 expect(playMeterWeights([0,0,0,0,0,0])).toEqual([]);
 expect(playMeterWeights([0,0,0,1,2,0]).map(v=>v.name)).toEqual(['感知','思考']);
 expect(renderPlayResourceMeter('生命',1,2)).not.toContain('data-play-meter-weighted');
 expect(renderPlayResourceMeter('说服力',1,2,'hp',[0,0,0,0,1,2])).toContain('data-stat="5"');
});
it('redacts an unknown opponent and clears a late silhouette without touching chat',async()=>{
 const ctx={escapeHtml:(v:string)=>v} as UIContext;
 const hidden={id:'a',title:'对峙',opponent:{known:false,name:'HIDDEN',silhouette:'https://example.invalid/test.png'},ownMeter:{name:'说服',value:2,max:3},otherMeter:{name:'secret',value:4,max:5},intent:'secret'};
 const text=renderPlayConfrontation(ctx,hidden);
 expect(text).not.toContain('HIDDEN');expect(text).not.toContain('secret');
 const section=document.createElement('div'),host=document.createElement('div'),flow=document.createElement('p');
 section.append(host,flow);document.body.append(section);
 const layer=new PlaySilhouette(host);
 await layer.show(hidden);expect(host.children).toHaveLength(0);
 layer.dispose();expect(flow.parentElement).toBe(section);section.remove();
});


it('preserves every actual single-attribute meter and neutralizes malformed combinations',()=>{
 for(let i=0;i<6;i++){
  const weights=Array.from({length:6},(_,k)=>k===i?4:0);
  expect(playMeterWeights(weights)).toMatchObject([{stat:i,weight:4}]);
  const markup=renderPlayResourceMeter('值',2,4,'hp',weights);
  expect(markup).toContain('data-stat="'+i+'"');
  expect(markup).toContain('2/4');
 }
 for(const invalid of [undefined,[],[1,2],[0,0,0,0,0,0],[-1,2,0,0,0,0],[NaN,2,0,0,0,0]]){
  expect(playMeterWeights(invalid)).toEqual([]);
  expect(renderPlayResourceMeter('资源',2,4,'hp',invalid)).not.toContain('data-play-meter-weighted');
 }
});


it('does not paint a stale decoded picture after a known successor or a retired encounter',async()=>{
 const host=document.createElement('div'),chat=document.createElement('p');const wrapper=document.createElement('section');wrapper.append(host,chat);document.body.append(wrapper);
 const pending:Array<()=>void>=[];
 const decode=vi.spyOn(HTMLImageElement.prototype,'decode').mockImplementation(()=>new Promise<void>(resolve=>pending.push(resolve)));
 const model=(id:string):import('../../../src/ui/components/world/play-roaming-components').PlayConfrontationModel=>({id,title:'对峙',opponent:{known:true,name:id,silhouette:'https://example.invalid/'+id+'.png'},ownMeter:{name:'值',value:1,max:2}});
 const view=new PlaySilhouette(host);
 try{
  const a=view.show(model('a')),b=view.show(model('b'));
  expect(pending.length).toBe(2);
  pending[1]();await b;pending[0]();await a;
  expect(host.querySelector('img')?.src).toContain('/b.png');
  const c=view.show(model('c'));view.dispose();pending[2]();await c;
  expect(host.children).toHaveLength(0);expect(chat.parentElement).toBe(wrapper);
 }finally{decode.mockRestore();wrapper.remove();}
});
