import {expect,it} from 'vitest';
import {planWorkingEntryField} from '../../src/ui/story-editor/working-entry-commands';
import {planWorkingNodeOrder} from '../../src/ui/story-editor/working-node-commands';
import {planWorkingPoolFields} from '../../src/ui/story-editor/working-pool-editor';

it('plans owner and activation together, preserves invalid raw input, and never mutates the source Entry',()=>{
  const value={id:'demo:passivestory:x',storyId:'demo:story:x',owner:'old',activation:{kind:'affection',when:{kind:'level',level:1}}};
  const facts={path:'entries.json',row:{table:'passiveStories' as const,id:value.id,pointer:'/passiveStories/0',value},
    hasPending:()=>false,currentAreaId:()=>null,known:(_type:string,id:unknown)=>id==='new'};
  const before=structuredClone(value);
  const plan=planWorkingEntryField(facts,{field:'owner',value:'new'});
  expect(plan).toMatchObject({kind:'edits',edits:[{field:'owner',raw:'"new"',pointer:'/passiveStories/0'},
    {field:'activation',raw:JSON.stringify(value.activation),unresolved:false}]});
  expect(()=>planWorkingEntryField(facts,{field:'owner',value:'unknown'})).toThrow('请选择有效的归属角色。');
  expect(planWorkingEntryField(facts,{field:'tags',value:'not JSON'})).toMatchObject({kind:'edits',edits:[{field:'tags',raw:'not JSON',unresolved:true}]});
  expect(planWorkingEntryField(facts,{field:'activation.kind',value:'random'})).toEqual({kind:'activation',activation:{kind:'random',weight:1,repeatable:false}});
  expect(value).toEqual(before);
});

it('plans node removal and released stage as one batch; invalid reordering does not mutate the source array',()=>{
  const value={id:'demo:story:x',nodes:[{id:'a',stageId:'sa'},{id:'b',stageId:'sb'}],stages:{sa:{},sb:{}}};
  const source={path:'story.json',row:{table:'stories' as const,id:value.id,value}};
  const before=structuredClone(value);
  expect(planWorkingNodeOrder(source,'a',{nodeId:'a',before:'missing'})).toBeUndefined();
  const plan=planWorkingNodeOrder(source,'a','delete-node')!;
  expect(plan).toMatchObject({nodeId:'a',following:'b',changes:[{field:'stages',raw:'{"sb":{}}'},
    {field:'nodes',raw:'[{"id":"b","stageId":"sb"}]'}]});
  expect(value).toEqual(before);
});

it('includes every changed pool field and retained raw input, but does not touch neighboring declarations',()=>{
  const address={recordId:'r',path:'p.json',id:'demo:passivepool:x'};
  const source={children:[{id:'x',weight:1}],name:'old',tags:[]};
  const changes=planWorkingPoolFields(address,'/passivePools/0',source,[{
    path:address.path,table:'passivePools',id:address.id,field:'tags',baseRevision:3,original:'[]',raw:'invalid',
  }],{...source,name:'new'},true);
  expect(changes).toMatchObject([{id:address.id,path:address.path,field:'name',raw:'"new"'},{id:address.id,field:'tags',raw:'[]'}]);
  expect(source.name).toBe('old');
});
