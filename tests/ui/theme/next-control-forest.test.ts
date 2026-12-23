import {describe,it,expect} from 'vitest';
import {buildControlForest,controlKey,scopeAt,resolvePaintOwnership,type ControlNodeInput,type ScopedSource,type Capabilities} from '../../../src/ui/presentation/next-control-forest';
import type {PaintPolicy} from '../../../src/engine/types/theme';
const key=(instanceId:string,viewId='view')=>({viewId,hostId:'card',instanceId});
const caps:Capabilities={id:'picture',parts:['body','background','backgroundEffect','icon','protection'],take:['background','backgroundEffect'],own:true,ownBackground:true};
const placement=(id:string,parent?:string,backing?:string,newGroup=false):ControlNodeInput=>({key:key(id),kind:'surface',renderer:'standard',themeParent:parent?key(parent):undefined,backingParent:backing?key(backing):undefined,newGroup,sourceIds:[id],capabilities:caps});
describe('control registration and paint boundaries',()=>{
  const registered=[placement('root'),placement('card','root','root',true),placement('button','card','card'),placement('portal','button','root',true),placement('other','root','root',true)];
  it('resolves separate unordered logical and physical paths and group roots',()=>{
    const a=buildControlForest(registered),b=buildControlForest([...registered].reverse());
    for(const [id,node] of a.nodes)expect(node).toEqual(b.nodes.get(id));
    expect(a.nodes.get(controlKey(key('button')))?.groupRoot).toEqual(key('card'));
    expect(a.nodes.get(controlKey(key('portal')))?.groupRoot).toEqual(key('portal'));
    expect(a.nodes.get(controlKey(key('portal')))?.themeParent).toEqual(key('button'));
    expect(a.nodes.get(controlKey(key('portal')))?.backingParent).toEqual(key('root'));
    expect(a.backings.get(controlKey(key('root')))).toContain(controlKey(key('portal')));
  });
  it('rejects duplicate placements, missing references, foreign sessions and cycles independently',()=>{
    expect(()=>buildControlForest([...registered,registered[1]])).toThrow(/duplicate-control-instance/);
    expect(()=>buildControlForest([placement('bad','missing')])).toThrow(/themeParent/);
    expect(()=>buildControlForest([{...placement('root'),styleParent:key('root','foreign')}])).toThrow(/styleParent/);
    expect(()=>buildControlForest([placement('a','b'),placement('b','a')])).toThrow(/control-cycle themeParent/);
    expect(()=>buildControlForest([placement('a',undefined,'b'),placement('b',undefined,'a')])).toThrow(/control-cycle backingParent/);
    expect(()=>buildControlForest([{...placement('a'),styleParent:key('b')},{...placement('b'),styleParent:key('a')}])).toThrow(/control-cycle styleParent/);
  });
  it('maintains explicit group boundaries and stable registration identity after changing backing',()=>{
    const moved=registered.map(r=>r.key.instanceId==='button'?{...r,styleParent:key('root'),backingParent:key('root')}:r);
    const f=buildControlForest(moved),node=f.nodes.get(controlKey(key('button')))!;
    expect(node.groupRoot).toEqual(key('card'));expect(node.key).toEqual(key('button'));
    expect(f.styles.get(controlKey(key('root')))).toEqual([controlKey(key('button'))]);
  });
  it('does not permit re-entry under own except at the declared template boundary',()=>{
    const f=buildControlForest(registered),a=f.nodes.get(controlKey(key('card')))!,button=f.nodes.get(controlKey(key('button')))!;
    const source:ScopedSource<PaintPolicy>={id:'own',owner:a.key,groupRoot:a.groupRoot,reach:'subtree',declaration:{mode:'own'}};
    const follow:ScopedSource<PaintPolicy>={id:'follow',owner:button.key,groupRoot:button.groupRoot,reach:'subtree',declaration:{mode:'follow'}};
    expect(resolvePaintOwnership(button,[source]).themeParts).toEqual([]);
    expect(()=>resolvePaintOwnership(button,[source,follow])).toThrow(/control-reentry-denied/);
    expect(resolvePaintOwnership({...button,capabilities:{...caps,reconnect:true}},[source,follow]).themeParts).toEqual(caps.parts);
    const patch={...source,id:'patch',declaration:{mode:'patch',take:['background','backgroundEffect']} as PaintPolicy};
    const own=resolvePaintOwnership(button,[patch]);expect(own.controlParts).toEqual(['background','backgroundEffect']);
    expect(own.themeParts).toEqual(['body','icon','protection']);
    expect(()=>resolvePaintOwnership(button,[{...patch,declaration:{mode:'patch',take:['icon']}}])).toThrow(/control-take-unsupported/);
  });
});