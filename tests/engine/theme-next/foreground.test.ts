import { describe,it,expect } from 'vitest';
import { checked,chooseInk,literal,serialize,type Samples } from '../../../src/engine/theme-next/index';
const sample=(...hex:string[]):Samples=>({colors:hex.map(literal),confidence:'known',causes:[]});
const inkHex=(s:ReturnType<typeof literal>)=>checked(serialize(s));
describe('0723 contrast on real backgrounds',()=>{
  it('uses actual contrast for gray and blue counterexamples',()=>{
    for(const [bg,preferred,result] of [['#777777','#172033','#000000'],['#bbbbbb','#ffffff','#172033'],['#0000ff','#172033','#ffffff']]){
      const ink=chooseInk(sample(bg),literal(preferred));
      expect(inkHex(ink.color)).toBe(result);
      expect(ink.minimum).toBeGreaterThanOrEqual(4.5);
      expect(ink.plate).toBeUndefined();
    }
  });
  it('does not alter fixed colors, evaluates transparency and distinct icon contrast requirements',()=>{
    const fixed=chooseInk(sample('#111111'),literal('#111111'),4.5,true);
    expect(fixed.status).toBe('risk');expect(fixed.minimum).toBe(1);expect(inkHex(fixed.color)).toBe('#111111');
    const weak=chooseInk(sample('#ffffff'),literal('#00000033'));
    expect(weak.beforeMinimum).toBeLessThan(4.5);
    expect(weak.minimum).toBeGreaterThanOrEqual(4.5);
    const icon=chooseInk(sample('#ffffff'),literal('#888888'),3,false,'icon');
    expect(inkHex(icon.color)).toBe('#888888');
  });
  it('uses an explicit opaque local plate for unknown imagery or conflicting gradient samples, removes it otherwise',()=>{
    const unknown=chooseInk({colors:[],confidence:'unknown',causes:['image']},literal('#222222'));
    expect(unknown.beforeMinimum).toBeNull();expect(unknown.plate?.a).toBe(1);expect(unknown.minimum).toBe(21);
    const gradient=chooseInk({colors:[literal('#000000'),literal('#777777'),literal('#ffffff')],confidence:'estimated',causes:['gradient']},literal('#222222'));
    expect(gradient.plate?.a).toBe(1);
    expect(chooseInk(sample('#ffffff'),literal('#222222')).plate).toBeUndefined();
    expect(chooseInk({colors:[],confidence:'unknown',causes:['image']},literal('#222222'),4.5,true).status).toBe('unknown');
  });
});

it('accepts different calibrated text and controls thresholds without changing supplied role values',()=>{
  const background=sample('#ffffff'),preferred=literal('#888888');
  const less=chooseInk(background,preferred,3,false);
  const more=chooseInk(background,preferred,4.5,false);
  expect(inkHex(less.color)).toBe('#888888');
  expect(inkHex(more.color)).not.toBe('#888888');
  expect(more.minimum).toBeGreaterThanOrEqual(4.5);
  expect(inkHex(preferred)).toBe('#888888');
  const boundary=chooseInk(background,preferred,3,true,'edge');
  expect(boundary.region).toBe('edge');
  expect(boundary.status).toBe('pass');
});
