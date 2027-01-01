import { expect,it } from 'vitest';
import { resolvePlayView } from '../../../src/data-services/registry/play-view';
import { validatePlayPresentation, checkPlayReferences } from '../../../src/data-services/validation/play-view';
import type { PlayViewDef } from '../../../src/data-services/contracts/play-view';

it('recomputes effective declarations in actual owner order, retaining unspecified purposes',()=>{
 const view:PlayViewDef={id:'base:view:night',name:'Night',slots:{'center.header':{kind:'hidden'}},art:{areaHero:{picId:'base:background(pic):hero'}}};
 const views=new Map([[view.id,view]]);
 const init={owner:'init:1',declaration:{viewId:view.id}};
 const a={owner:'spot:a',declaration:{slots:{'center.header':{kind:'areaTitle' as const,title:'A'}},art:{areaInnerHero:'none' as const}}};
 const b={owner:'spot:b',declaration:{slots:{'center.header':{kind:'areaTitle' as const,title:'B'}}}};
 const before=resolvePlayView([init,a],views);
 const after=resolvePlayView([init,b],views);
 expect(before.slots['center.header']).toEqual({kind:'areaTitle',title:'A'});
 expect(after.slots['center.header']).toEqual({kind:'areaTitle',title:'B'});
 expect(before.keys['center.header']).not.toBe(after.keys['center.header']);
 expect(before.keys['center.body']).toBe(after.keys['center.body']);
 expect(after.art).toEqual({areaHero:{picId:'base:background(pic):hero'}});
 expect(resolvePlayView([init],views).slots['center.header']).toEqual({kind:'hidden'});
 expect(resolvePlayView([],views).slots['center.header']).toEqual({kind:'areaTitle'});
});
it('rejects unknown slots, preview-only components, nested shared references and missing links',()=>{
 expect(()=>validatePlayPresentation({slots:{foo:{kind:'hidden'}}},'areas/a')).toThrow('areas/a.slots.foo');
 expect(()=>validatePlayPresentation({slots:{'right.body':{kind:'roaming'}}},'areas/a')).toThrow('areas/a.slots.right.body');
 expect(()=>validatePlayPresentation({id:'base:view:v',name:'V',viewId:'base:view:v'},'views/v',true)).toThrow('views/v.viewId');
 expect(()=>checkPlayReferences({viewId:'base:view:v'},'areas/a',{views:new Map(),themes:new Map(),colorGroups:new Map(),pics:new Map()})).toThrow('areas/a.viewId');
});
