import {it,expect} from 'vitest';
import {mapReferenceCandidates} from '../../../src/ui/workspace/neo-map-field-dialogs';
import type {EntityWorkbenchActions} from '../../../src/ui/workspace/entity-sources';

it('uses author scope and limits target types without silently picking ambiguous sources',()=>{
  const pack={name:'P',version:'1',modName:'m',packRecordId:'p'};
  const data={areaMaps:[{id:'m:area-map:a',name:'Area'},{id:'m:graph:g',type:'atlas',name:'Atlas'}],
    enhancements:[{id:'m:enhancement:g',attachment:{kind:'global'}},{id:'m:enhancement:a',attachment:{kind:'area'}}]};
  const ctrl={packs:{getRunningPackSources:()=>[pack],getPackRecord:()=>({editingMode:'readonly',datapack:data})},
    index:()=>({resolveReference:(scope:string,_:string[],id:string)=>scope==='p'&&!id.endsWith(':g')?{kind:'unique',row:{recordId:'p',declaration:{state:'unique',record:{occurrenceId:id}}}}:{kind:'ambiguous'}})} as unknown as EntityWorkbenchActions;
  expect(mapReferenceCandidates(ctrl,'p','areaMaps').map(r=>[r.value,r.disabled])).toEqual([['m:area-map:a',false]]);
  expect(mapReferenceCandidates(ctrl,'p','areaMaps',{atlas:true}).map(r=>[r.value,r.disabled])).toEqual([['m:graph:g',true]]);
  expect(mapReferenceCandidates(ctrl,'p','enhancements').map(r=>[r.value,r.disabled])).toEqual([['m:enhancement:g',true]]);
  expect(mapReferenceCandidates(ctrl,'different','areaMaps')[0].disabled).toBe(true);
});
