import { it,expect } from 'vitest';
import { PackWorkingCopies,readWorkingProject,workingFileText } from '../../../src/data-services/datapack/working-copy';
import { documentSeed,saveEntity,type EntityDraft } from '../../../src/ui/workspace/entity-document';
import { createNeoMapNodeEditor,mapNodeReferences } from '../../../src/ui/workspace/neo-map-node-edit';
import type { EntityWorkbenchActions } from '../../../src/ui/workspace/entity-sources';

it('automatically accepts map-local changes, preserves unknown fields and checks references before destruction',async()=>{
  const copies=new PackWorkingCopies();
  const map={id:'base:area-map:test',name:'map',nodes:[{id:'a',position:{x:120,y:100},appearance:{elevation:38},extra:{untouched:true}},{id:'b',position:{x:0,y:0}}],edges:[{fromNodeId:'a',toNodeId:'b',ground:true}]};
  const baseline={path:'map.json',content:JSON.stringify({areaMaps:[map]})};
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[baseline],originalId:'base',recordId:'edit',source:'generated',revision:1,changes:{}}],saveWorkingCopy:async()=>{}});
  const row={record:'edit',key:map.id,source:'base',label:'map',table:'areaMaps' as const,revision:1,path:baseline.path,value:map};
  const draft=documentSeed(row).state.tool as EntityDraft;
  let active=true,external:unknown[]=[];
  async function buildIndex(){
    const copy=copies.get('edit')!;
    const project=await readWorkingProject(copy);
    return {
      coverage:{projects:[{status:'complete'},{status:'complete'}],missingDependencies:[],unindexedTables:[]},
      coversSource:(id:string,revision:number,snapshot:unknown)=>id==='edit'
        ? revision===copy.revision && snapshot===project : id==='other' && revision===0,
      resolve:()=>({kind:'unique',row:{revision:copy.revision,declaration:{record:{source:{path:baseline.path}}}}}),
      search:()=>external,
    };
  }
  let index=await buildIndex();
  const ctrl={runtime:{workingCopies:copies},packs:{getEditorPackSources:()=>[{packRecordId:'edit',modName:'base',editingMode:'editing',dependencies:[],stories:[],entries:[],temporary:false},{packRecordId:'other',modName:'other',editingMode:'normal',dependencies:['base'],stories:[],entries:[],temporary:false}]},index:()=>index} as unknown as EntityWorkbenchActions;
  const editor=createNeoMapNodeEditor(ctrl,row,draft,copies.get('edit')!,()=>active,()=>{},async()=>{await copies.flush(saveEntity(copies,draft))});
  editor.editMap({name:'map updated',description:'new description',background:{grid:'diamond',spacing:15}});
  expect(editor.map).toMatchObject({name:'map updated',description:'new description',background:{grid:'diamond',spacing:15}});
  editor.editMap({description:undefined});
  expect(editor.map.description).toBeUndefined();
  expect(()=>editor.editMap({name:''})).toThrow();
  editor.edit('a',{position:{x:-5.5,y:100}});
  expect(editor.map.nodes[0]).toMatchObject({position:{x:-5.5,y:100},appearance:{elevation:38},extra:{untouched:true}});
  expect(copies.get('edit')!.revision).toBeGreaterThan(1);
  expect(()=>editor.edit('a',{position:{x:Infinity,y:100}})).toThrow();
  editor.copy('a','c');expect(editor.map.edges).toHaveLength(1);
  await readWorkingProject(copies.get('edit')!);
  await expect(editor.rename('a','renamed')).rejects.toThrow('引用索引未完整就绪');
  index=await buildIndex();
  await editor.rename('a','renamed');expect(editor.map.edges[0].fromNodeId).toBe('renamed');
  await expect(editor.remove('renamed')).rejects.toThrow('引用索引未完整就绪');
  index=await buildIndex();
  external=[{recordId:'other',declaration:{record:{table:'stories',value:{target:{entityKind:'areaMapNode',mapId:map.id,nodeId:'renamed'}},source:{path:'story.json'}},key:'story'}}];
  await expect(editor.remove('renamed')).rejects.toThrow('仍有节点引用');
  external=[];expect(editor.removalImpact('renamed')).toHaveLength(1);
  await editor.remove('renamed');expect(editor.map.edges).toEqual([]);
  editor.edit('c',{position:{x:5,y:0}});
  expect(editor.map.nodes[1]).toMatchObject({id:'c',position:{x:5,y:0},appearance:{elevation:38}});
  active=false;expect(()=>editor.create({id:'no',position:{x:0,y:0}})).toThrow();active=true;
  await copies.flush(copies.get('edit')!);
  expect(JSON.parse(workingFileText(copies.get('edit')!,baseline)).areaMaps[0].nodes.map((n:{id:string})=>n.id)).toEqual(['b','c']);
  const undo=copies.undo('edit');expect(undo).toBeTruthy();
  expect(JSON.parse(workingFileText(undo!.copy,baseline)).areaMaps[0].nodes[1].position).toEqual({x:-5.5,y:100});
  const redo=copies.redo('edit');expect(redo).toBeTruthy();
  expect(JSON.parse(workingFileText(redo!.copy,baseline)).areaMaps[0].nodes[1].position).toEqual({x:5,y:0});
});
it('only regards qualified map/node pairs as references',()=>{
  expect(mapNodeReferences([{graphId:'a',nodeId:'x'},{graphId:'b',nodeId:'x'},{nodeId:'x'},{entityKind:'areaMapNode',mapId:'a',nodeId:'x'}],'a','x')).toEqual(['$[0]','$[3]']);
});

it('accepts only complete finite coordinates, without coercing unfinished input to zero',async()=>{
  const {coordinateInput}=await import('../../../src/ui/workspace/neo-area-map-inspector');
  for(const text of ['',' ','-','+','.','-.','1.','1e','1e-','0xff','Infinity','1e999','1,9'])expect(coordinateInput(text)).toBeUndefined();
  for(const [text,n] of [['0',0],['-.5',-.5],['-12.25',-12.25],['1e2',100]] as const)expect(coordinateInput(text)).toBe(n);
});
