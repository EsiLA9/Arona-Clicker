import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { expect,it } from 'vitest';
import { AronaClickerRuntime } from '../../src/arona-clicker/runtime/runtime';
import { PackageLibrary } from '../../src/data-services/datapack/package-library';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import { changeWorkingDefinitions,workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { importWorkingPicture,pictureAssetPath,readAuthorPictureFile,readWorkingPicture,replaceWorkingPicture } from '../../src/data-services/datapack/working-picture';
import {readPictureUrl,renderPictureFacts} from '../../src/ui/workspace/pic-preview';
import type {EntityRow} from '../../src/ui/workspace/entity-document';
import type {EntitySources} from '../../src/ui/workspace/entity-sources';
import type {UIContext} from '../../src/ui/runtime/context';
import { AuthorContentSources } from '../../src/data-services/authoring/author-content-sources';
import { authorLastRunnable,compileAuthorCandidate } from '../../src/arona-clicker/runtime/runtime-author-candidate';
import { savedAuthorProjectInput } from '../../src/data-services/datapack/content-project-input';
import { snapshotSource } from '../../src/data-services/datapack/source-snapshot';
import { prepareLibraryImport } from '../../src/data-services/datapack/pack-editable-archive';

const id='picture:icon(pic):one',other='picture:icon(pic):other';
const key={mod:'picture',type:'pics',id} as const;
const svg=(color:string)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><rect width="12" height="12" fill="'+color+'"/></svg>';
const upload=(bytes:string,type='image/svg+xml',name='art.svg')=>Object.assign(new Blob([bytes],{type}),{name});
const data=(bytes:string)=>'data:image/svg+xml;base64,'+btoa(bytes);
const fields=(copy:Awaited<ReturnType<typeof importWorkingPicture>>)=>workingDefinitionFiles(copy,['pics']).flatMap(f=>f.rows.map(r=>({...r,path:f.path})));
const fixture=async(name:string)=>{
  const library=new PackageLibrary({bundled:[],enabledBundleIds:[],retiredBundleIds:[]});
  const store=new IndexedDbPackSnapshotStore(name,undefined,undefined,new IDBFactory());
  const game=new AronaClickerRuntime({packageLibrary:library});
  await game.restorePackManager(store);
  const pack=await library.createEmptyFileEditing({modId:'picture',versionId:'1'});
  const plan=game.getPackConfiguration();
  const adopted=await game.applyWorkspaceConfiguration({enabledIds:[...new Set([...plan.enabledIds,pack.id])],order:plan.order},true);
  expect(adopted.ok,adopted.message).toBe(true);
  const copy=await game.openAuthoringWorkingView(pack.id);
  return {library,store,game,pack,copy,close:async()=>{game.dispose();await store.close();}};
};
it('atomically imports and replaces one Pic without corrupting the shared material; exact bytes survive save, reopen and export',async()=>{
  const {library,store,game,pack,copy,close}=await fixture('neo-picture-atomic');
  try {
    const copies=game.workingCopies,old=svg('#123456'),updated=svg('#abcdef');
    const first=await importWorkingPicture(copies,copy,{id,label:'One',role:'icon'},upload(old));
    expect(first.revision).toBe(copy.revision+1);
    const src=fields(first)[0].value.src as string;
    const path=pictureAssetPath(src)!;
    expect(path).toMatch(/^images\/imported\/art-.*\.svg$/);
    expect(await readWorkingPicture(first,src)).toBe(data(old));
    await copies.flush(first);
    const same=changeWorkingDefinitions(copies,pack.id,first.revision,[{kind:'add',path:'',table:'pics',id:other,value:{id:other,src,label:'Other'}}]);
    await copies.flush(same);
    const pinned=(await library.pinAuthorFiles([pack.id],true)).get(pack.id)!;
    const oldFile=pinned.files.find(file=>file.path===path);
    const next=await replaceWorkingPicture(copies,same,id,upload(updated));
    const declarations=fields(next);
    const newSrc=declarations.find(row=>row.id===id)!.value.src as string;
    expect(next.revision).toBe(same.revision+1);
    expect(newSrc).not.toBe(src);
    expect(declarations.find(row=>row.id===other)!.value.src).toBe(src);
    expect(await readWorkingPicture(next,src)).toBe(data(old));
    expect(await readWorkingPicture(next,newSrc)).toBe(data(updated));
    expect(await readAuthorPictureFile(src,oldFile)).toBe(data(old));
    expect(await readAuthorPictureFile(newSrc,oldFile)).toBeUndefined();
    expect(()=>copies.writeFrom(next,[{path,blob:upload(updated),create:true}])).toThrow(/覆盖/);
    await copies.flush(next);
    copies.forgetAuthorView(pack.id);
    const reopened=await game.openAuthoringWorkingView(pack.id);
    expect(await readWorkingPicture(reopened,newSrc)).toBe(data(updated));
    expect(await readWorkingPicture(reopened,src)).toBe(data(old));
    const archive=await game.exportAuthorArchive(pack.id,'runtime');
    const parsed=await prepareLibraryImport(new Blob([new Uint8Array(archive.bytes)]));
    if(parsed.kind!=='runtime')throw new Error('not runtime archive');
    expect(parsed.prepared.parsed.images).toEqual(expect.arrayContaining([
      {path,url:data(old)},{path:pictureAssetPath(newSrc),url:data(updated)},
    ]));
  }finally{await close();}
},20000);

it('rejects bad media, stale/closed views and duplicate IDs before altering the working revision',async()=>{
  const {game,copy,close}=await fixture('neo-picture-invalid');
  try {
    const copies=game.workingCopies,valid=upload(svg('red'));
    await expect(importWorkingPicture(copies,copy,{id},upload('not an SVG'))).rejects.toThrow(/格式/);
    await expect(importWorkingPicture(copies,copy,{id},upload(svg('red'),'image/png'))).rejects.toThrow(/类型/);
    await expect(importWorkingPicture(copies,copy,{id},upload('<svg><script>bad()</script></svg>'))).rejects.toThrow(/格式/);
    await expect(importWorkingPicture(copies,copy,{id:'foreign:icon(pic):one'},valid)).rejects.toThrow(/Pic ID/);
    let reads=0;
    await expect(importWorkingPicture(copies,copy,{id},valid,()=>++reads===1)).rejects.toThrow(/已变化/);
    expect(copies.get(copy.recordId)).toBe(copy);
    const next=await importWorkingPicture(copies,copy,{id},valid);
    await expect(importWorkingPicture(copies,next,{id},valid)).rejects.toThrow(/已存在/);
    await expect(replaceWorkingPicture(copies,copy,id,valid)).rejects.toThrow(/已变化/);
    expect(copies.get(copy.recordId)).toBe(next);
    await copies.flush(next);
  }finally{await close();}
},20000);

it('captures the successful candidate picture bytes in the historical declaration receipt instead of rereading newer current bytes',async()=>{
  const {library,game,pack,copy,close}=await fixture('neo-picture-proof');
  try{
    const copies=game.workingCopies,old=svg('red'),newer=svg('blue');
    const first=await importWorkingPicture(copies,copy,{id},upload(old));
    await copies.flush(first);
    const pinned=(await library.pinAuthorFiles([pack.id])).get(pack.id)!;
    const record=library.getPack(pack.id)!;
    const input=savedAuthorProjectInput(record,pinned,{savedOnly:true});
    const compiled=await compileAuthorCandidate([record],[{record,input,epoch:pinned.root!.recordEpoch,revision:pinned.root!.head,compile:input.compile}],
      [await snapshotSource(input.source)]);
    const receipt=authorLastRunnable(compiled.declarations,5).find(row=>row.key.id===id)!;
    expect(receipt.pictureUrl).toBe(data(old));
    expect(await library.recordAuthorLastRunnable([receipt],()=>true)).toBe(true);
    const next=await replaceWorkingPicture(copies,first,id,upload(newer));
    await copies.flush(next);
    const sources=new AuthorContentSources({owner:()=>library.getPack(pack.id),library,workingCopies:copies});
    const historical=await sources.read(key,'lastRunnable');
    expect(historical).toMatchObject({kind:'ready',source:{pictureUrl:data(old)}});
    if(historical.kind!=='ready')throw Error('missing historical picture');
    const source={runtime:game,packs:game,index:()=>undefined} as unknown as EntitySources;
    const current={record:pack.id,key:id,table:'pics',source:'current',label:'current',revision:next.revision,path:fields(next)[0].path,value:fields(next)[0].value} as EntityRow;
    const prior={...current,value:historical.value as EntityRow['value'],source:'lastRunnable'};
    expect(await readPictureUrl(source,prior,'lastRunnable',historical.source)).toBe(data(old));
    expect(await readPictureUrl(source,current,'current')).toBe(data(newer));
    expect(await readPictureUrl(source,prior,'lastRunnable',{...historical.source,pictureUrl:undefined})).toBeUndefined();
    expect(await readPictureUrl(source,current,'baseline',historical.source)).toBeUndefined();
    const html=renderPictureFacts({escapeHtml:String} as unknown as UIContext,prior,true,'current-only-relation');
    expect(html).not.toContain('current-only-relation');

    expect(await readWorkingPicture(next,fields(next)[0].value.src as string)).toBe(data(newer));
  }finally{await close();}
},20000);
