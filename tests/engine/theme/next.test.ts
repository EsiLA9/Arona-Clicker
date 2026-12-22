import {test,expect} from 'vitest';
import {resolvePalette,hex,read,lab,fromLab,resolveColors,foreground} from '../../../src/engine/core/theme-next';
test('references survive reordering and reject invalid entries',()=>{
  const colors=[{id:'sky',color:'#abcdef'},{id:'sun',color:'#ffd700'}];
  expect(resolvePalette(colors.reverse(),'sky').primary).toBe('#abcdef');
  expect(resolvePalette([...colors,...colors]).diagnostics).toHaveLength(2);
  expect(resolvePalette([{...colors[0],enabled:false}]).primary).toBeUndefined();
});
test('color round trips and alpha',()=>{
  for(const value of ['#ffffff','#000000','#0000ff','#aaaabb80','#ffff00']){
    expect(hex(fromLab(lab(read(value)!)))).toBe(value);
  }
  expect(read('broken')).toBeUndefined();
});
test('fallback does not borrow imagery or override explicit values',()=>{
  const init={palette:['#3b82f6']};
  expect(resolveColors({nodes:{text:'#202020'}},init).nodes.primary).toBe('#3b82f6');
  expect(resolveColors({palette:['#ffaa00']},init).nodes.primary).toBe('#ffaa00');
  expect(resolveColors({palette:['bad']}).nodes.primary).toBe('#3b9eff');
  expect(resolveColors({nodes:{text:'#202020'}},init).nodes.text).toBe('#202020');
});
test('contrast and unknown background',()=>{
  for(const color of ['#bbbbbb','#0000ff']) expect(foreground([read(color)!]).ratio).toBeGreaterThanOrEqual(4.5);
  expect(foreground([]).protect).toBe(true);
});
