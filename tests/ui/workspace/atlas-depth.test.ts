// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {starPose,applyAtlasDepth} from '../../../src/ui/navigation/atlas-depth';
const p={x:220,y:140},base={x:0,y:0,scale:1};
it('bounded depth is independent from star animation and does not accumulate',()=>{
 const camera={x:500,y:500,scale:1},far=starPose('far',p,camera,base,2);
 expect(starPose('far',p,camera,base,2)).toEqual(far);expect(Math.hypot(far.x-p.x,far.y-p.y)*2).toBeLessThanOrEqual(36);
 expect(starPose('flat',p,camera,base,2)).toEqual({...p,scale:1});
 for(const s of [.4,1,2.2])expect(starPose('far',p,{x:0,y:0,scale:s},base,1).scale*s).toBeCloseTo(s**.65);
 const near=starPose('near',p,{...base,x:1},base,1);expect(p.x-near.x).toBeCloseTo(.15,2);
 const moving=starPose('far',p,camera,base,2,{x:300,y:0});expect(Math.hypot(moving.x-far.x,moving.y-far.y)*2).toBeLessThanOrEqual(6);
});
it('only transforms the star body; connector follows the actual anchor while front geometry stays put',()=>{
 const root=document.createElementNS('http://www.w3.org/2000/svg','g');
 root.innerHTML='<g><line data-preview-link x1="20" y1="30"/><g data-constellation-body data-depth="far" data-anchor-x="50" data-anchor-y="60"><circle class="atlas-star-core"/></g></g><g data-selector-node transform="translate(20 30)"/>';
 const front=root.querySelector('[data-selector-node]')!,body=root.querySelector<SVGGElement>('[data-constellation-body]')!,star=body.firstElementChild;
 applyAtlasDepth(root,{x:80,y:30,scale:1},base,1,false,{x:0,y:0});
 expect(root.querySelector('[data-preview-link]')?.getAttribute('x2')).toBe(body.dataset.displayX);expect(front.getAttribute('transform')).toBe('translate(20 30)');expect(body.firstElementChild).toBe(star);
 applyAtlasDepth(root,{x:80,y:30,scale:1},base,1,true,{x:90,y:90});expect(body.dataset.displayX).toBe('50');expect(body.dataset.displayScale).toBe('1');
});
