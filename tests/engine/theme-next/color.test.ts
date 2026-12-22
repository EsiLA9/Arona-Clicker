import { describe,it,expect } from 'vitest';
import { checked,contrast,distance,fromLch,literal,mixPerceptual,over,parseLiteral,resolveSlots,serialize,toLch } from '../../../src/engine/theme-next/index';
const hex=(c:ReturnType<typeof literal>)=>checked(serialize(c));
describe('0720 typed color and slot boundaries',()=>{
  it('round trips literals through OKLCH without clipping saturated blue/yellow; no alpha quantization',()=>{
    for(const value of ['#000000','#ffffff','#777777','#0000ff','#ffff00','#ff00007f','#12345600']){
      const c=literal(value),round=hex(checked(fromLch(checked(toLch(c)))));
      expect(round).toBe(value);
    }
    expect(checked(toLch(literal('#777777'))).h).toBe(null);
    expect(checked(contrast(literal('#000000'),literal('#ffffff')))).toBe(21);
    const mapped=checked(fromLch({l:.5,c:10,h:225,alpha:.3333333}));
    expect(mapped.a).toBe(.3333333);
    const result=checked(toLch(mapped));
    expect(result.l).toBeCloseTo(.5,5);expect(result.h).toBeCloseTo(225,2);
  });
  it('returns field-local errors rather than accepting CSS, nonfinite and out-of-range channels',()=>{
    const at={ownerId:'example',path:'theme.palette.1'};
    const invalid=parseLiteral('rgba(1,2,3,0.2)',at);
    expect(invalid).toEqual({ok:false,issue:{code:'invalid-literal',...at,refs:['rgba(1,2,3,0.2)']}});
    expect(parseLiteral('#fff').ok).toBe(false);
    expect(serialize({...literal('#ffffff'),r:NaN},at).ok).toBe(false);
    expect(serialize({...literal('#ffffff'),r:Infinity}).ok).toBe(false);
    expect(over(literal('#ffffff'),literal('#ffffff'),1.1).ok).toBe(false);
    expect(fromLch({l:-.1,c:.1,h:60,alpha:1}).ok).toBe(false);
    expect(fromLch({l:.5,c:Infinity,h:60,alpha:1}).ok).toBe(false);
  });
  it('has exact mix endpoints, symmetric distance, and correct unpremultiplied source-over',()=>{
    const x=literal('#ff0000'),y=literal('#0000ff');
    expect(checked(mixPerceptual(x,y,0))).toEqual(x);
    expect(checked(mixPerceptual(x,y,1))).toEqual(y);
    expect(checked(distance(x,y))).toBe(checked(distance(y,x)));
    expect(checked(over(y,{...x,a:.5}))).toEqual({r:.5,g:0,b:.5,a:1});
    const mixed=checked(over({...y,a:.25},{...x,a:.5}));
    expect(mixed).toEqual({r:.8,g:0,b:.2,a:.625});
    expect(checked(over(y,{...x,a:0}))).toEqual(y);
    const precise=checked(over(y,{...x,a:.3333333}));
    expect(precise.r).toBeCloseTo(.3333333,12);
  });
  it('resolves by ID, reports full broken chain, duplicate/disabled/cyclic slots without discarding valid neighbors',()=>{
    const lit=(hex:string)=>({kind:'literal' as const,hex});
    const ref=(id:string)=>({kind:'slot' as const,id});
    const slots=[{id:'x',color:ref('y')},{id:'y',color:ref('z')},{id:'z',color:lit('#00000000')},
      {id:'a',color:ref('b')},{id:'b',color:ref('a')},{id:'dup',color:lit('#ffffff')},{id:'dup',color:lit('#000000')},
      {id:'off',color:lit('#ffffff'),enabled:false},{id:'disabled-ref',color:ref('off')}];
    const old=resolveSlots(slots,'test');
    expect(hex(old.values.get('x')!)).toBe('#00000000');
    expect(old.issues.find(i=>i.code==='slot-cycle'&&i.refs[0]==='a')?.refs).toEqual(['a','b','a']);
    expect(old.issues.some(i=>i.code==='slot-duplicate')).toBe(true);
    expect(old.issues.find(i=>i.refs[0]==='disabled-ref')?.refs).toEqual(['disabled-ref','off']);
    expect([...resolveSlots([...slots].reverse(),'test').values]).toEqual(expect.arrayContaining([...old.values]));
    expect(resolveSlots(slots.filter(x=>x.id!=='z'),'test').issues.find(i=>i.refs[0]==='x')?.refs).toEqual(['x','y','z']);
  });
});
