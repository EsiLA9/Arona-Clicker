import { describe,it,expect } from 'vitest';
import { applyRolePatch,checked,defaultRecipe,literal,resolveScheme,roles,serialize,validateRecipe,type ThemeSpec,type GroupSpec } from '../../../src/engine/theme-next/index';
const lit=(hex:string)=>({kind:'literal' as const,hex});
const spec=(id:string,patch:Partial<ThemeSpec>={}):ThemeSpec=>({id,revision:'a',palette:[],roles:{},surfaces:[],omitCanvasBase:false,...patch});
const hex=(v:ReturnType<typeof literal>)=>checked(serialize(v));
describe('0721 role precedence',()=>{
  it('chooses five levels per role; local images/flags do not create a theme anchor',()=>{
    const init=spec('schale',{roles:{primary:lit('#3b82f6'),text:lit('#123456')}});
    const theme=spec('area',{roles:{primary:lit('#f59e0b'),text:lit('#abcdab')}});
    expect(hex(resolveScheme({local:theme,init}).roles.text.value)).toBe('#abcdab');
    const localDerived=resolveScheme({local:spec('area',{roles:{primary:lit('#f59e0b')}}),init});
    expect(localDerived.roles.text.origin).toMatchObject({ownerId:'area',tier:'local',method:'derived'});
    const initExplicit=resolveScheme({local:spec('image-only',{omitCanvasBase:true}),init});
    expect(hex(initExplicit.roles.primary.value)).toBe('#3b82f6');
    expect(initExplicit.roles.text.origin).toMatchObject({tier:'init',method:'explicit'});
    expect(hex(initExplicit.roles.text.value)).toBe('#123456');
    const initDerived=resolveScheme({init:spec('exhibit',{roles:{primary:lit('#2563eb')}})});
    expect(hex(initDerived.roles.primary.value)).toBe('#2563eb');
    expect(initDerived.roles.text.origin).toMatchObject({tier:'init',method:'derived'});
    const fallback=resolveScheme({});
    expect(hex(fallback.roles.primary.value)).toBe('#3b9eff');
    expect(fallback.roles.text.origin.tier).toBe('system');
    expect(Object.keys(fallback.roles)).toEqual(roles);
  });
  it('keeps transparency, records broken refs, uses the primary-tagged slot before group fallback',()=>{
    const group:GroupSpec={id:'group',palette:[{id:'group/red',color:lit('#ff0000')},{id:'group/blue',role:'primary',color:lit('#0000ff')}],roles:{primary:lit('#ffffff')}};
    const local=spec('local',{groupId:group.id,palette:[{id:'first',color:lit('#010203')},{id:'best',color:lit('#abcdef'),role:'primary'},{id:'disabled',enabled:false,role:'primary',color:lit('#ffffff')}],
      roles:{primary:{kind:'slot',id:'not-found'},text:lit('#00000000')}});
    const groups=new Map([[group.id,group]]);
    const result=resolveScheme({local,groups});
    expect(hex(result.roles.primary.value)).toBe('#abcdef');
    expect(result.roles.primary.origin.slotId).toBe('best');
    expect(result.roles.primary.chain?.[0]).toMatchObject({status:'invalid',issue:{code:'slot-missing',refs:['not-found']}});
    expect(result.roles.text.value.a).toBe(0);
    expect(hex(resolveScheme({local:spec('no-local',{groupId:'group'}),groups}).roles.primary.value)).toBe('#ffffff');
  });
  it('inherits parent decisions for missing roles and only applies explicit surface patches',()=>{
    const parent=resolveScheme({local:spec('parent',{roles:{primary:lit('#d97706')}})});
    const child=resolveScheme({parent});
    expect(child.roles.primary).toMatchObject({value:parent.roles.primary.value,origin:parent.roles.primary.origin});
    const patched=applyRolePatch(parent,{text:lit('#00000000')});
    expect(patched.roles.primary).toBe(parent.roles.primary);
    expect(patched.roles.text.value.a).toBe(0);
  });
});
describe('0722 recipes',()=>{
  it('uses additional purpose slots, supports neutral palettes, distinct semantics and fixed roles',()=>{
    const palette=[{id:'a',role:'primary' as const,color:lit('#3b82f6')},{id:'b',role:'secondary' as const,color:lit('#fbbf24')},{id:'c',role:'accent' as const,color:lit('#f472b6')}];
    const r=resolveScheme({local:spec('palette',{palette,roles:{text:lit('#aabbcc')}})});
    expect(hex(r.roles.primary.value)).toBe('#3b82f6');
    expect(hex(r.roles.accent.value)).toBe('#f472b6');
    expect(hex(r.roles.text.value)).toBe('#aabbcc');
    expect(hex(r.roles.warning.value)).not.toBe(hex(r.roles.danger.value));
    const neutral=resolveScheme({local:spec('gray',{roles:{primary:lit('#888888')}})});
    const bg=neutral.roles.bg.value;
    expect(Math.abs(bg.r-bg.b)).toBeLessThan(.00001);
    const changed=resolveScheme({local:spec('palette',{palette})},{...defaultRecipe,step:.2});
    const base=resolveScheme({local:spec('palette',{palette})});
    expect(changed.roles).toEqual(base.roles);
    expect(changed.controls.hover.fill.value).not.toEqual(base.controls.hover.fill.value);
    expect(changed.controls.disabled).toEqual(base.controls.disabled);
    expect(validateRecipe({...defaultRecipe,step:NaN}).ok).toBe(false);
  });
});

describe('0722 frozen color vectors and scalar contracts',()=>{
  // Literal expectations independently calculated from the published OKLab forward/inverse
  // matrices with a separate 48-step sRGB chroma bracketing calculation; not generated in tests.
  const one=(hex:string)=>[{id:'one',role:'primary' as const,color:lit(hex)}];
  const explicit=(id:string,role:import('../../../src/engine/theme-next').PaletteRole,hex:string)=>({id,role,color:lit(hex)});
  const six=[
    explicit('1','primary','#3b82f6'),explicit('2','secondary','#fbbf24'),explicit('3','highlight','#e879f9'),
    explicit('4','accent','#0891b2'),explicit('5','edge','#64748b'),explicit('6','shadow','#475569')
  ];
  const vectors:[string,import('../../../src/engine/theme-next').Slot[],string[]][]=[
    ['blue',one('#3b82f6'),['#3b82f6','#e9f1ff','#fafcff','#4185f4','#a2c6ff','#3b82f6']],
    ['yellow',one('#fbbf24'),['#fbbf24','#fbf0d9','#fffbf4','#ad8100','#eebc4a','#fbbf24']],
    ['pink',one('#d65b91'),['#d65b91','#ffebf1','#fffafc','#d2578e','#ffa5c7','#d65b91']],
    ['gray',one('#888888'),['#888888','#f1f1f1','#fcfcfc','#898989','#c4c4c4','#888888']],
    ['close colors',[...one('#3b82f6'),{id:'near',color:lit('#3c82f6')}],['#3b82f6','#e9f1ff','#fafcff','#4185f4','#a2c6ff','#3b82f6']],
    ['six',six,['#3b82f6','#e9f1ff','#fafcff','#ad8100','#efa5fa','#0891b2']],
    ['blue/yellow extreme',[explicit('a','primary','#0000ff'),explicit('b','secondary','#ffff00')],['#0000ff','#eaf1ff','#fafcff','#8f8f00','#a7c4ff','#0000ff']]
  ];
  it.each(vectors)('%s has stable role output',(_name,palette,expected)=>{
    const s=resolveScheme({local:spec('vector',{palette})});
    const actual=(['primary','bg','panel','active','highlight','accent'] as const).map(role=>hex(s.roles[role].value));
    expect(actual).toEqual(expected);
  });
  it('each palette/shape adjustment changes only intended roles or controls, without altering fixed content',()=>{
    const input={local:spec('fixed-role',{palette:six,roles:{text:lit('#112233'),active:lit('#334455')}})};
    const base=resolveScheme(input);
    const alter=(change:Partial<import('../../../src/engine/theme-next').Recipe>)=>resolveScheme(input,{...defaultRecipe,...change});
    const canvas=alter({canvas:.75});
    expect(canvas.roles.bg.value).not.toEqual(base.roles.bg.value);
    expect(canvas.roles.panel.value).toEqual(base.roles.panel.value);
    const panel=alter({panel:.65});
    expect(panel.roles.panel.value).not.toEqual(base.roles.panel.value);
    expect(panel.roles.bg.value).toEqual(base.roles.bg.value);
    const chroma=alter({chroma:.15});
    expect(chroma.roles.bg.value).not.toEqual(base.roles.bg.value);
    expect(chroma.roles.primary.value).toEqual(base.roles.primary.value);
    const step=alter({step:.21});
    expect(step.controls.hover.fill.value).not.toEqual(base.controls.hover.fill.value);
    expect(step.roles.active).toEqual(base.roles.active);
    expect(step.controls.disabled).toEqual(base.controls.disabled);
    const distance=alter({minStateDistance:.95});
    expect(distance.issues.some(i=>i.code==='state-distance-limited')).toBe(true);
    expect(distance.roles).toEqual(base.roles);
    expect(distance.controls.active.fill.value).toEqual(base.controls.active.fill.value);
    for(const changed of [canvas,panel,chroma,step,distance]){
      expect(hex(changed.roles.text.value)).toBe('#112233');
      expect(hex(changed.roles.active.value)).toBe('#334455');
    }
    // Stable explicit slot identity affects generated accent rather than author-fixed roles.
    const fewer=resolveScheme({local:spec('fixed-role',{palette:six.slice(0,3),roles:{text:lit('#112233'),active:lit('#334455')}})});
    expect(fewer.roles.accent.value).not.toEqual(base.roles.accent.value);
    expect(fewer.roles.text.value).toEqual(base.roles.text.value);
  });
});
