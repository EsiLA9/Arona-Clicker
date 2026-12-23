import {expect,it} from 'vitest';
import {validateCssValue,validateThemeValue} from '../../../src/ui/presentation/next-theme-sheet';

/** Pre-0752 implementation retained only as an independent semantic oracle. */
function perCodePoint(value:string){
  let quote='',escaped=false;
  for(const c of value){
    if(/[\u0000-\u001f\u007f]/.test(c))return false;
    if(escaped){escaped=false;continue;}
    if(quote){
      if(c==='\\')escaped=true;
      else if(c===quote)quote='';
    }else if(c==='"'||c==="'")quote=c;
    else if(c===';'||c==='{'||c==='}'||c==='!')return false;
  }
  return !quote&&!escaped&&Boolean(value);
}
function allowed(value:string){
  try{validateCssValue('test-value',value);return true;}catch{return false;}
}

it('native special-character scan matches old validation on every short sequence, including Unicode and escaped controls',()=>{
  const tokens=['a',' ','😀','é','"',"'","\\",';','{','}','!','\u0000','\u001f','\u007f','\n'];
  let checked=0;
  const visit=(prefix:string,remaining:number)=>{
    expect(allowed(prefix),JSON.stringify(prefix)).toBe(perCodePoint(prefix));checked++;
    if(remaining)for(const token of tokens)visit(prefix+token,remaining-1);
  };
  visit('',3);
  expect(checked).toBe(1+15+225+3375);
  // The original rejected control characters before handling the escape.
  for(const c of Array.from({length:32},(_,i)=>String.fromCharCode(i)).concat('\u007f')){
    for(const quote of ['"',"'"]){
      const value=quote+'a\\'+c+'b'+quote;
      expect(allowed(value),JSON.stringify(value)).toBe(false);
      expect(perCodePoint(value)).toBe(false);
    }
  }
});

it('accepts actual compiled paint, quoted and escaped resources; rejects all outer syntax and unterminated resources',()=>{
  const good=[
    'rgba(59, 158, 255, 1)','linear-gradient(90deg in srgb, rgba(1,2,3,.4) 0%, rgba(5,6,7,1) 100%)',
    'scale(1.2) rotate(-15deg)','inset 0 0 0 2px var(--next-surface-edge-plate)',
    'url("data:image/svg+xml;utf8,<svg xmlns=\\"http://www.w3.org/2000/svg\\">{a!}</svg>")',
    "url('https://example.invalid/图;{x}!/a\\'b\\\\c.png')",
    '"\\\\\\\";{}!"','"😀\\";x"','"\\😀;x"','a\\b',
    'url("data:image/png;base64,'+'QUJD'.repeat(8192)+'")'
  ];
  const bad=['','red;color:red','red!important','a{b}','foo\\;bar','url("a");color:red',
    '"unterminated','"unterminated\\',"'unterminated\\","url('quoted\\'but unclosed)",
    'url("foo\\\u007f")','url("foo\\\n")'];
  for(const value of good){expect(perCodePoint(value),JSON.stringify(value.slice(0,100))).toBe(true);expect(allowed(value)).toBe(true);}
  for(const value of bad){expect(perCodePoint(value),JSON.stringify(value)).toBe(false);expect(allowed(value)).toBe(false);}
  // Value syntax is not authority: an arbitrary property remains inadmissible.
  expect(()=>validateThemeValue('--unregistered-property','rgba(1,2,3,1)')).toThrow();
  expect(()=>validateThemeValue('--ac-next-paint-background-image',good[4])).not.toThrow();
});
