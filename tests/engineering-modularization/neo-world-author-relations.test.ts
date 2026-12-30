import { expect,it } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import bundledBaseManifest from '../../src/arona-clicker/content/base-pack/datapack.json';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { readProject } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { readAuthorRelations,renderNeoAuthorRelations,resolveAuthorRelationOpen } from '../../src/ui/workspace/neo-author-relations';
import {renderAuthorSemanticReference,resolveSemanticReferenceOpen,resolveAuthorSemanticReference,authorReferenceCandidates} from '../../src/ui/workspace/author-semantic-reference';
import type { AuthorDeclarationView } from '../../src/ui/workspace/author-view-contracts';

const init='test:init:home', area='test:area:main', spot='test:spot:desk';
async function fixture(revision=1,duplicate=false,remove=false) {
  const project = async (modName:string,entries:Record<string,unknown>)=>readProject(new FolderPackSource(Object.entries({
    'datapack.json':{modName,name:modName,version:'1.0.0',dependencies:[]},...entries,
  }).map(([path,value])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(value))}))));
  return createAuthoringProjectIndex([
    {recordId:'working',label:'test',revision,project:await project('test',{
      'init.json':{inits:[{id:init,name:'Home',description:'',defaultAreas:remove?[]:[area,area]}]},
      'area.json':{areas:[{id:area,name:'Main',description:'',initId:init,defaultSpots:[spot]}]},
      'spot.json':{spots:[{id:spot,name:'Desk',description:'',areaId:area,purchaseOptions:[],tags:[]}]},
      'other.json':{items:[{id:area,name:'Different table'}]},
    })},
    ...(duplicate?[{recordId:'other',label:'other',revision:9,project:await project('other',{
      'area.json':{areas:[{id:area,initId:init,name:'Duplicate',defaultSpots:[]}]}})}]:[]),
  ])!;
}
const declaration = (id:string,type:AuthorDeclarationView['key']['type'],mode:AuthorDeclarationView['mode']='current'):AuthorDeclarationView=>({mode,key:{id,mod:'test',type}});
const ctx={escapeHtml:(value:string)=>value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')};
it('retains two source paths and explicit owner references, not same-ID other table',async()=>{
  const index=await fixture();
  const result=readAuthorRelations(index,declaration(area,'areas'),'working');
  expect(result.status).toBe('ready');
  expect(result.incoming.filter(r=>r.reference.source.table==='inits').map(r=>[r.reference.source.path,r.peer?.content.type])).toEqual([
    ['$.defaultAreas[0]','inits'],['$.defaultAreas[1]','inits']]);
  expect(result.incoming.some(r=>r.reference.source.table==='spots'&&r.reference.source.path==='$.areaId')).toBe(true);
  expect(result.incoming.every(r=>r.reference.source.table!=='items')).toBe(true);
  expect(result.outgoing.some(r=>r.reference.source.path==='$.initId'&&r.peer?.content.id===init)).toBe(true);
  const html=renderNeoAuthorRelations(ctx,{generation:2,canWrite:()=>true,relations:()=>result});
  const incoming=html.split('<h3>谁引用了我</h3>')[1];
  expect(incoming).toContain('<span>Home</span><small>'+init+'</small>');
  expect(incoming).toContain('<span>Desk</span><small>'+spot+'</small>');
  expect(incoming).not.toContain('<small>'+area+'</small>');
  expect(html.split('<h3>谁引用了我</h3>')[0]).toContain('<span>Home</span><small>'+init+'</small>');
  const target=html.match(/data-author-semantic-reference="([^"]+)"/)?.[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&');
  expect(target).toBeTruthy();
  expect(resolveAuthorRelationOpen(index,declaration(area,'areas'),'working',false,2,target!)?.owner).toBe('working');
  expect(resolveAuthorRelationOpen(await fixture(2),declaration(area,'areas'),'working',false,2,target!)).toBeUndefined();
  expect(resolveAuthorRelationOpen(index,declaration(area,'areas'),'working',false,3,target!)).toBeUndefined();
});
it('exact author scope resolves an unrelated duplicate without borrowing historical facts',async()=>{
  const index=await fixture(1,true);
  const result=readAuthorRelations(index,declaration(init,'inits'),'working');
  const references=result.outgoing.filter(r=>r.reference.value===area);
  expect(references).toHaveLength(2);
  expect(references.every(row=>row.reference.status==='resolved'&&row.peer?.owner==='working')).toBe(true);
  // The raw global index remains conservative for diagnostics/deletion; only the current view is narrowed.
  const exact=index.resolve({recordId:'working',table:'inits',key:init});
  expect(exact.kind).toBe('unique');
  if(exact.kind==='unique')expect(index.references(exact.row.declaration).outgoing.filter(r=>r.value===area).every(r=>r.status==='ambiguous')).toBe(true);
  const old=readAuthorRelations(index,declaration(init,'inits','baseline'),'working');
  expect(old.status).toBe('historical');
  expect(old.incoming).toEqual([]);
  const html=renderNeoAuthorRelations(ctx,{generation:2,canWrite:()=>false,relations:()=>old});
  expect(html).toContain('不能判断谁引用它');
  expect(html).not.toContain('当前已索引范围内没有');
});
it('shows missing actual Base target without arbitrary navigation and reports unsupported source coverage',async()=>{
  const target='base:area:missing_reference_test';
  const [first,...rest]=defaultDatapack.inits;
  const pack={...defaultDatapack,inits:[{...first,defaultAreas:[...first.defaultAreas,target]},...rest]};
  const project=await readProject(new FolderPackSource([
    {path:'datapack.json',read:async()=>new TextEncoder().encode(JSON.stringify(bundledBaseManifest))},
    {path:'content.json',read:async()=>new TextEncoder().encode(JSON.stringify(pack))},
  ]));
  expect(project.status).toBe('complete');
  const index=createAuthoringProjectIndex([{recordId:'base-working',revision:1,label:'Base',project}])!;
  const view=readAuthorRelations(index,{key:{mod:'base',type:'inits',id:first.id},mode:'current'},'base-working');
  const missing=view.outgoing.find(row=>row.reference.value===target);
  expect(missing?.reference.status).toBe('missing');
  expect(missing?.peer).toBeUndefined();
  expect(readAuthorRelations(index,declaration(init,'inits'),'nonindexed').status).toBe('unavailable');
  expect(readAuthorRelations(undefined,declaration(init,'inits'),'working').status).toBe('unavailable');
  expect(renderNeoAuthorRelations(ctx,{generation:2,canWrite:()=>false,relations:()=>view})).toContain('目标缺失');
});
it('reads accepted changes rather than keeping ghost relationships or confusing defaults with ownership',async()=>{
  const index=await fixture(2,false,true);
  const result=readAuthorRelations(index,declaration(area,'areas'),'working');
  expect(result.incoming.some(r=>r.reference.source.table==='inits')).toBe(false);
  expect(result.outgoing.some(r=>r.reference.source.path==='$.initId')).toBe(true);
  expect(result.coverage).toContain('未索引');
});

it('ordinary semantic reference controls retain the exact author occurrence and revision',async()=>{
  const first=await fixture(),second=await fixture(2);
  expect(authorReferenceCandidates(await fixture(1,true),'working',['areas']).filter(row=>row.value===area)).toEqual([{value:area,label:expect.any(String),source:'working',path:'area.json',occurrence:expect.any(String),revision:1}]);
  const view=(index:typeof first,generation=3)=>({generation,canWrite:()=>true,semanticReference:{
    resolve:(tables:readonly string[],id:string)=>resolveAuthorSemanticReference(index,'working',tables,id),
  }});
  const html=renderAuthorSemanticReference(ctx,view(first),['areas'],area,true);
  const encoded=JSON.parse(html.match(/data-author-semantic-reference="([^"]+)"/)![1].replace(/&quot;/g,'"').replace(/&amp;/g,'&'));
  expect(resolveSemanticReferenceOpen(view(first),encoded)).toMatchObject({owner:'working',path:'area.json',revision:1,content:{id:area}});
  expect(resolveSemanticReferenceOpen(view(second),encoded)).toBeUndefined();
  expect(resolveSemanticReferenceOpen(view(first,4),encoded)).toBeUndefined();
  // An out-of-scope duplicate does not displace the owner's own declaration.
  expect(resolveSemanticReferenceOpen(view(await fixture(1,true)),encoded)?.owner).toBe('working');
  const changed={...view(first),semanticReference:{resolve:(tables:readonly string[],id:string)=>{
    const old=resolveAuthorSemanticReference(first,'working',tables,id);
    return old.kind==='one'?{...old,owner:'other'}:old;
  }}};
  expect(resolveSemanticReferenceOpen(changed,encoded)).toBeUndefined();
});


it('relation cards resolve exact version peers and explicit milestone/achievement ownership',async()=>{
  const resource='base:resource:credit',m='base:milestone:one',l='base:milestone-listener:one',a='base:area:one',achievement='base:achievement:one';
  const make=async(version:string)=>readProject(new FolderPackSource(Object.entries({
    'datapack.json':{modName:'base',name:'Base',version,dependencies:[]},
    'content.json':{resourceDefinitions:[{resourceId:resource,label:'信用点'}],milestones:[{id:m,condition:{target:'resource',key:resource,comparator:'>=',value:1}}],
      milestoneListeners:[{id:l,milestoneId:m,areaId:a,then:[{op:'addResource',target:resource,value:1}]}],
      achievements:[{id:achievement,title:'成就',clue:'',rewardDescription:'',listenerId:l}],areas:[{id:a,name:'Area',description:'',defaultSpots:[],initId:'base:init:one'}]}
  }).map(([path,v])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(v))}))));
  const index=createAuthoringProjectIndex([{recordId:'A',revision:1,label:'A',project:await make('1.0.0')},{recordId:'B',revision:3,label:'B',project:await make('1.0.1')}])!;
  const listener=readAuthorRelations(index,{mode:'current',key:{mod:'base',type:'milestoneListeners',id:l}},'B');
  expect(listener.outgoing.filter(r=>[m,a,resource].includes(r.reference.value)).map(r=>[r.reference.value,r.peer?.owner])).toEqual([[m,'B'],[a,'B'],[resource,'B']]);
  expect(listener.incoming.filter(r=>r.reference.value===l).map(r=>r.peer?.owner)).toEqual(['B']);
  const milestone=readAuthorRelations(index,{mode:'current',key:{mod:'base',type:'milestones',id:m}},'B');
  expect(milestone.incoming.filter(r=>r.reference.value===m).map(r=>r.peer?.owner)).toEqual(['B']);
});


it('keeps true same-author duplicate locations ambiguous and non-navigable',async()=>{
  const project=await readProject(new FolderPackSource(Object.entries({
    'datapack.json':{modName:'test',name:'test',version:'1.0.0',dependencies:[]},
    'init.json':{inits:[{id:init,name:'Home',description:'',defaultAreas:[area]}]},
    'area-a.json':{areas:[{id:area,name:'First',description:'',initId:init,defaultSpots:[]}]},
    'area-b.json':{areas:[{id:area,name:'Second',description:'',initId:init,defaultSpots:[]}]},
  }).map(([path,data])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(data))}))));
  const index=createAuthoringProjectIndex([{recordId:'working',label:'test',revision:1,project}])!;
  const row=readAuthorRelations(index,declaration(init,'inits'),'working').outgoing.find(r=>r.reference.value===area);
  expect(row?.reference.status).toBe('ambiguous');expect(row?.peer).toBeUndefined();
});
