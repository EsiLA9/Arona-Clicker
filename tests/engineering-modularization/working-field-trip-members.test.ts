import { expect,it } from 'vitest';
import { ruinsFieldTripMap } from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import type { FieldTripDef } from '../../src/data-services/contracts/field-trip';
import { changeWorkingMember } from '../../src/data-services/datapack/working-members';
import { PackWorkingCopies,workingFileText,type PackWorkingCopy } from '../../src/data-services/datapack/working-copy';

type Mutable<T>=T extends readonly (infer E)[]?Mutable<E>[]:T extends object?{-readonly [K in keyof T]:Mutable<T[K]>}:T;
it('validates one exact authored FieldTrip replacement with local routes, references and external source scope',async()=>{
  const path='content.json',baseline=[{path,content:JSON.stringify({maps:[ruinsFieldTripMap],other:{kept:true}})}];
  let stored:PackWorkingCopy|undefined;
  const io={loadWorkingCopies:async()=>[stored??{baseline,recordId:'edit',originalId:'base',source:'generated' as const,revision:0,changes:{}}],saveWorkingCopy:async(copy:PackWorkingCopy)=>{stored=copy;}};
  const copies=new PackWorkingCopies();await copies.restore(io);
  const initial=copies.get('edit')!,address={table:'maps' as const,id:ruinsFieldTripMap.id,path};
  const t=()=>structuredClone(ruinsFieldTripMap.fieldTrip) as Mutable<FieldTripDef>;
  const write=(copy:PackWorkingCopy,value:FieldTripDef)=>changeWorkingMember(copies,copy,address,{kind:'set',field:'fieldTrip',value});
  const invalid=[
    (x:Mutable<FieldTripDef>)=>{const s=x.locations[0].scenes[0];s.exits=[{sceneId:s.id,note:'不准回到自身'}];},
    (x:Mutable<FieldTripDef>)=>{x.locations[0].scenes[0].goal={kind:'targets',targets:['not-present'],limit:1,timeout:'failure'};},
    (x:Mutable<FieldTripDef>)=>{x.party.cardIds=['not-present'];},
    (x:Mutable<FieldTripDef>)=>{x.cards[0].rank={weights:[1,2,3,4,5,6]};},
    (x:Mutable<FieldTripDef>)=>{x.cards[0].characterIds=['not-an-authored-character'];},
    (x:Mutable<FieldTripDef>)=>{x.cards[0].cost=-1;},
  ];
  for(const change of invalid){const next=t();change(next);expect(()=>write(initial,next)).toThrow();expect(copies.get('edit')).toBe(initial);}
  const next=t();next.locations[0].scenes[0].name='局部场景新名称';next.party.stats=[1,2,3,4,5,6];
  const accepted=write(initial,next);
  expect(accepted.revision).toBe(1);expect(()=>write(initial,next)).toThrow(/修订/);
  await copies.flush(accepted);
  const reopened=new PackWorkingCopies();await reopened.restore(io);
  const persisted=JSON.parse(workingFileText(reopened.get('edit')!,baseline[0]));
  expect(persisted).toEqual({maps:[{...ruinsFieldTripMap,fieldTrip:next}],other:{kept:true}});
});
