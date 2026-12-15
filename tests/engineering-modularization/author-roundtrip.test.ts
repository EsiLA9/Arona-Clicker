import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {archiveAuthorRevision,prepareLibraryImport} from '../../src/data-services/datapack/pack-editable-archive';
import {writeZipArchive} from '../../src/data-services/archive/archive-writer';
import {buildReleasePack,selectReleaseFiles} from '../../src/data-services/datapack/pack-release';
import {planAuthorOrganization,readAuthorOrganization,type AuthorOrganizationAction} from '../../src/data-services/datapack/author-organization';
import type {AuthorPackPreview} from '../../src/data-services/datapack/pack-authoring-source';
import {bookmarks} from '../../src/ui/workspace/author-bookmarks';
import {naviResults} from '../../src/ui/workspace/author-navi';

it('moves grouped notes, reimports editing ZIP and rebuilds the pinned ordinary ZIP',async()=>{
  const base=await prepareLibraryImport(new Blob([new Uint8Array(readFileSync('datapack-dev/addition-test-0.1.0.zip'))]));
  if(base.kind!=='runtime')throw new Error('expected ordinary input');
  const {files,parsed}=base.prepared;
  const source={kind:'imported-archive' as const,archiveAvailable:true};
  const recordId='local-a';
  const from='notes/draft.md',to='notes/review.md';
  let snapshot:AuthorPackPreview={recordId,source,root:{recordId,recordEpoch:'roundtrip-epoch',source,head:12,mode:'editing',baseline:12,auxiliaryVersion:0},
    files:[...files,{path:from,kind:'other' as const,bytes:new Blob(['review text'])}].map(f=>({...f,fileRevision:12}))};
  async function apply(action:AuthorOrganizationAction){
    const updates=await planAuthorOrganization(snapshot,action);
    const head=snapshot.root!.head+1;
    const rows=new Map(snapshot.files.map(f=>[f.path,f]));
    for(const change of updates){
      expect(rows.get(change.path)?.fileRevision ?? null).toBe(change.expectedFileRevision);
      if(change.file)rows.set(change.path,{...change.file,fileRevision:head});
      else rows.delete(change.path);
    }
    snapshot={...snapshot,files:[...rows.values()],root:{...snapshot.root!,head}};
  }
  const story=(await readAuthorOrganization(snapshot)).stories[0].address;
  let raw='';
  const store=bookmarks({getItem:()=>raw||null,setItem:(_,v)=>{raw=v;}});
  store.set({record:recordId,address:story,title:'local-only',revision:12},true);
  const noteBookmark = {record:recordId,address:{path:from},title:from,revision:12};
  store.set(noteBookmark,true);
  await apply({kind:'associate',source:story,targetPath:from});
  await apply({kind:'mark',path:from,mark:'exclude'});
  for(const stage of ['draft','review']){
    await apply({kind:'group',edit:{kind:'create',id:stage,name:stage,stage}});
    const path=(await readAuthorOrganization(snapshot)).groups.find(g=>g.id===stage)!.path;
    await apply({kind:'group',edit:{kind:'add',path,member:story}});
    await apply({kind:'group',edit:{kind:'add',path,member:{path:from}}});
  }
  await apply({kind:'move',from,to});
  store.move(noteBookmark,to,snapshot.root!.head);
  const fixed=snapshot;
  const editing=await prepareLibraryImport(new Blob([new Uint8Array(await archiveAuthorRevision(fixed,files))]));
  if(editing.kind!=='editable')throw new Error('expected editing archive');
  expect(editing.prepared.sourceRevision).toBe(21);
  const imported=await readAuthorOrganization({...fixed,recordId:'new',root:{...fixed.root!,recordId:'new'},
    files:editing.prepared.files.map(f=>({...f,fileRevision:1}))});
  expect(imported.diagnostics).toEqual([]);
  expect(imported.associations[0].target.path).toBe(to);
  expect(imported.marks.get(to)).toBe('exclude');
  expect(imported.groups.every(g=>g.members.length===2&&g.members.every(m=>m.resolved))).toBe(true);
  const rows=imported.groups.map(g=>({source:'new',kind:'group',path:g.path,label:g.name,stage:g.stage,value:g.id}));
  expect(naviResults(rows,'group','','review').map(r=>r.value)).toEqual(['review']);
  expect(store.read().map(r=>r.record)).toEqual([recordId,recordId]);
  expect(store.read()[1].address.path).toBe(to);
  const selection=await selectReleaseFiles(fixed);
  await apply({kind:'mark',path:to,mark:'allow'});
  const release=await buildReleasePack({...parsed,id:recordId,sourceKind:'editing',importedAt:1},selection);
  const entries=await Promise.all(release.files.map(async f=>({path:f.path,content:new Uint8Array(await f.bytes.arrayBuffer())})));
  const ordinary=await prepareLibraryImport(new Blob([new Uint8Array(await writeZipArchive({entries}))]));
  if(ordinary.kind!=='runtime')throw new Error('expected ordinary archive');
  expect(ordinary.prepared.parsed.datapack.stories).toEqual(parsed.datapack.stories);
  expect(ordinary.prepared.files.some(f=>f.path.startsWith('.author/')||f.path===to)).toBe(false);
  for(const file of [...ordinary.prepared.files,...editing.prepared.files]){
    expect(await file.bytes.text()).not.toContain('local-only');
  }
});
