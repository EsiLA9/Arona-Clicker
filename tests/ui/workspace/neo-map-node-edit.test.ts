import { it,expect } from 'vitest';
import { PackWorkingCopies,workingFileText } from '../../../src/data-services/datapack/working-copy';
import { documentSeed,saveEntity,type EntityDraft } from '../../../src/ui/workspace/entity-document';
import { createNeoMapNodeEditor,mapNodeReferences } from '../../../src/ui/workspace/neo-map-node-edit';
import type { EntityWorkbenchActions } from '../../../src/ui/workspace/entity-sources';

it('stages map-local changes, preserves unknown fields and checks references before destruction',async()=>{
  const copies=new PackWorkingCopies();
  const map={id:'base:area-map:test',name:'map',nodes:[{id:'a',position:{x:120,y:100},appearance:{elevation:38},extra:{untouched:true}},{id:'b',position:{x:0,y:0}}],edges:[{fromNodeId:'a',toNodeId:'b',ground:true}]};
  const baseline={path:'map.json',content:JSON.stringify({areaMaps:[map]})};
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[baseline],originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],saveWorkingCopy:async()=>{}});
  const row={record:'edit',key:map.id,source:'base',label:'map',table:'areaMaps' as const,revision:1,path:baseline.path,value:map};
  const draft=documentSeed(row).state.tool as EntityDraft;
  let active=true,external:unknown[]=[];
  const ctrl={runtime:{workingCopies:copies},packs:{},index:()=>({search:()=>external})} as unknown as EntityWorkbenchActions;
  const editor=createNeoMapNodeEditor(ctrl,row,draft,copies.get('edit')!,()=>active,()=>{},async()=>{await copies.flush(saveEntity(copies,draft))});
  editor.edit('a',{position:{x:-5.5,y:100}});
  expect(editor.map.nodes[0]).toMatchObject({position:{x:-5.5,y:100},appearance:{elevation:38},extra:{untouched:true}});
  expect(copies.get('edit')!.revision).toBe(1);
  expect(()=>editor.edit('a',{position:{x:Infinity,y:100}})).toThrow();
  editor.copy('a','c');expect(editor.map.edges).toHaveLength(1);
  await editor.rename('a','renamed');expect(editor.map.edges[0].fromNodeId).toBe('renamed');
  external=[{recordId:'other',declaration:{record:{table:'stories',value:{target:{entityKind:'areaMapNode',mapId:map.id,nodeId:'renamed'}},source:{path:'story.json'}},key:'story'}}];
  await expect(editor.remove('renamed')).rejects.toThrow('仍有节点引用');
  external=[];expect(editor.removalImpact('renamed')).toHaveLength(1);
  await editor.remove('renamed');expect(editor.map.edges).toEqual([]);
  editor.edit('c',{position:{x:5,y:0}});
  expect(editor.map.nodes[1]).toMatchObject({id:'c',position:{x:5,y:0},appearance:{elevation:38}});
  active=false;expect(()=>editor.create({id:'no',position:{x:0,y:0}})).toThrow();active=true;
  await editor.save();
  expect(JSON.parse(workingFileText(copies.get('edit')!,baseline)).areaMaps[0].nodes.map((n:{id:string})=>n.id)).toEqual(['b','c']);
});
it('only regards qualified map/node pairs as references',()=>{
  expect(mapNodeReferences([{graphId:'a',nodeId:'x'},{graphId:'b',nodeId:'x'},{nodeId:'x'},{entityKind:'areaMapNode',mapId:'a',nodeId:'x'}],'a','x')).toEqual(['$[0]','$[3]']);
});
