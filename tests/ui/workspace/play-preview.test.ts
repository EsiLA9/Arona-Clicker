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
