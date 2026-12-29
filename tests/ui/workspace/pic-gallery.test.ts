// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import 'fake-indexeddb/auto';
import {IDBFactory} from 'fake-indexeddb';
import {Blob as NodeBlob,File as NodeFile} from 'node:buffer';
import {IndexedDbPackSnapshotStore} from '../../../src/data-services/datapack/pack-storage';
import {createAppRuntimeWithLibrary} from '../../../src/app/runtime-bootstrap';
import {EditorLayoutService,editorLayout} from '../../../src/ui/workspace/editor-workspace';
import {UIController} from '../../../src/ui/controller/controller';
import {workingDefinitionFiles} from '../../../src/data-services/datapack/working-definitions';
import '../../../src/ui/runtime/service-definitions';

it('shows actual author-pack thumbnails without replacing a directory row and opens the standard Pic document',async()=>{
  vi.stubGlobal('IntersectionObserver',undefined);
  const {game,configuration}=createAppRuntimeWithLibrary();game.applyEnabledPacks();
  const root=document.body.appendChild(document.createElement('div')),ctrl=new UIController(game,root,undefined,configuration);
  try{
    editorLayout.setNeo(true);ctrl.editor.openWorldBrowser(true);
    const prior=ctrl.editor.browseInstances.active;
    expect(ctrl.editor.setActiveEditorExplorer('presentation')).toBe(true);
    const row=await vi.waitFor(()=>{
      const button=[...root.querySelectorAll<HTMLButtonElement>('button[data-entity-open]')].find(button=>button.dataset.entityOpen?.includes('base:icon(pic):area_office'));
      expect(button).toBeTruthy();return button!;
    });
    expect(row.querySelector('[data-editor-picture-preview]')).toBeTruthy();
    expect(row.textContent).toContain('随主题');
    await vi.waitFor(()=>expect(row.querySelector('[data-pic-theme].editor-picture-art')).toBeTruthy());
    expect(root.contains(row)).toBe(true);
    expect(ctrl.editor.browseInstances.active).toBe(prior);
    row.click();
    expect(ctrl.editor.browseInstances.active?.providerKey).toBe('entity-document');
    expect(root.querySelector('[data-pic-stage]')).toBeTruthy();
    expect(root.querySelector('[data-editor-key="field:id"] .neo-value')?.textContent).toBe('base:icon(pic):area_office');
    expect(root.querySelector('[data-pic-rename]')).toBeNull();
    expect(root.querySelector('[data-editor-key="field:alt"]')?.getAttribute('data-neo-mode')).toBe('locked');
    expect(root.querySelector('[data-entity-field="preload"]')).toBeTruthy();
    expect(root.querySelector('[data-entity-field="focalPoint"]')).toBeTruthy();
    const stage=root.querySelector<HTMLElement>('[data-pic-stage]')!;
    const status=root.querySelector('[data-entity-status]')!.textContent;
    root.querySelector<HTMLButtonElement>('[data-column-action="pic-preview:dark"]')!.click();
    expect(stage.dataset.picScheme).toBe('dark');
    expect(root.querySelector('[data-entity-status]')!.textContent).toBe(status);
    expect(root.querySelector('[data-column-action="pic-preview:dark"]')?.getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('[data-column-action="pic-preview:checker"]')?.getAttribute('aria-selected')).toBe('false');
    const pack=game.getRunningPackId('base')!;
    const other='base:avatar(pic):hoshino';
    expect(ctrl.editor.openAuthorDeclaration(pack,'pics',other)).toBe(true);
    ctrl.flushUIUpdates();
    await vi.waitFor(()=>expect(root.querySelector('[data-pic-stage]')?.getAttribute('data-pic-scheme')).toBe('dark'));
    expect(root.querySelector<HTMLSelectElement>('[data-entity-field="tintable"]')?.value).toBe('false');
    root.querySelector<HTMLButtonElement>('[data-column-action="pic-preview:light"]')!.click();
    expect(new EditorLayoutService().viewChoice('pic.center.background')).toBe('light');
    expect(ctrl.editor.openAuthorDeclaration(pack,'pics','base:icon(pic):area_office')).toBe(true);
    ctrl.flushUIUpdates();
    await vi.waitFor(()=>expect(root.querySelector('[data-pic-stage]')?.getAttribute('data-pic-scheme')).toBe('light'));
    expect(root.querySelector<HTMLSelectElement>('[data-entity-field="tintable"]')?.value).toBe('true');
  }finally{editorLayout.setViewChoice('pic.center.background','checker');editorLayout.setNeo(false);ctrl.destroy();game.dispose();root.remove();vi.unstubAllGlobals();}
});

it('imports a chosen file and opens its new author Pic through the same working-copy transaction',async()=>{
  vi.stubGlobal('Blob',NodeBlob);
  const {game,library,configuration}=createAppRuntimeWithLibrary();
  const store=new IndexedDbPackSnapshotStore('pic-gallery-import',undefined,undefined,new IDBFactory());
  const root=document.body.appendChild(document.createElement('div'));
  let ctrl:UIController|undefined;
  try{
    await game.restorePackManager(store);await game.workingCopies.restore(store);game.applyEnabledPacks();
    const fork=await game.createEmptyAuthorEditingPack({modId:'gallery',versionId:'test'});
    expect(fork.ok,fork.message).toBe(true);
    const record=fork.packRecordId!;
    const configured=await game.applyWorkspaceConfiguration({enabledIds:[...new Set([...library.configuration().enabledIds,record])],order:library.configuration().order},true);
    expect(configured.ok,configured.message).toBe(true);
    await game.openAuthoringWorkingView(record);
    ctrl=new UIController(game,root,undefined,configuration);
    editorLayout.setNeo(true);ctrl.editor.openWorldBrowser(true);ctrl.editor.setActiveEditorExplorer('presentation');
    const form=await vi.waitFor(()=>{
      const node=root.querySelector<HTMLElement>('.editor-picture-import');
      expect(node).toBeTruthy();return node!;
    });
    const file=new NodeFile(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="#39c"/></svg>'],'gallery-test.svg',{type:'image/svg+xml'});
    const field=form.querySelector<HTMLInputElement>('[data-pic-import-file]')!;
    Object.defineProperty(field,'files',{value:[file],configurable:true});
    field.dispatchEvent(new Event('change',{bubbles:true}));
    const id=form.querySelector<HTMLInputElement>('[data-pic-import-key]')!;
    id.value='gallery-test';
    form.querySelector<HTMLSelectElement>('[data-pic-import-role]')!.value='icon';
    form.querySelector<HTMLInputElement>('[data-pic-import-tint]')!.checked=true;
    form.querySelector<HTMLButtonElement>('[data-pic-import-submit]')!.click();
    const picId='gallery:icon(pic):gallery-test';
    await vi.waitFor(()=>{
      const copy=game.workingCopies.get(record)!;
      const row=workingDefinitionFiles(copy,['pics']).flatMap(f=>f.rows).find(row=>row.id===picId);
      expect(row?.value.tintable).toBe(true);
      expect(row?.value.src).toMatch(/^zip:images\//);
      expect(copy.baseline.some(file=>file.path===String(row?.value.src).slice(4)&&file.kind==='asset')).toBe(true);
    },{timeout:8000});
    expect(ctrl.editor.browseInstances.active?.providerKey).toBe('entity-document');
  } finally {editorLayout.setNeo(false);ctrl?.destroy();game.dispose();root.remove();await store.close();vi.unstubAllGlobals();}
});

it('keeps fixed pack thumbnails stable across fresh source projections',async()=>{
  const {picturePreviewOf,mountPicGallery}=await import('../../../src/ui/workspace/pic-gallery');
  const {renderEditorPictureThumbnail}=await import('../../../src/ui/components/shared/editor-picture-thumbnail');
  const data={id:'test:icon(pic):one',src:'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201%201%22%2F%3E'};
  const packs={getRunningPackSources:()=>[{packRecordId:'fixed',name:'test',version:'1',modName:'test'}],getPackRecord:()=>({editingMode:'normal',datapack:{pics:[data]},images:[]})};
  const source={runtime:undefined,packs,index:()=>undefined} as unknown as import('../../../src/ui/workspace/entity-sources').EntitySources;
  const {entityRows}=await import('../../../src/ui/workspace/entity-document');
  const row=()=>entityRows(source,['pics'])[0];
  const first=picturePreviewOf(source,row())!, second=picturePreviewOf(source,row())!;
  expect(first.key).toBe(second.key);
  const root=document.body.appendChild(document.createElement('div')),abort=new AbortController();
  vi.stubGlobal('IntersectionObserver',undefined);
  try{
    root.innerHTML=renderEditorPictureThumbnail(v=>v,first);
    mountPicGallery(root,source,abort.signal);
    await vi.waitFor(()=>expect(root.querySelector('img')?.src).toContain('data:image/svg+xml,'));
    const img=root.querySelector('img')!;
    const {patchEditorDOM}=await import('../../../src/ui/workspace/editor-dom');
    const form=root.cloneNode(false) as HTMLElement;form.innerHTML=renderEditorPictureThumbnail(v=>v,first);
    patchEditorDOM(root,form,()=>{});
    expect(root.querySelector('img')).toBe(img);
    data.src='zip:images/missing.svg';
    const missing=picturePreviewOf(source,row())!;
    expect(missing.key).not.toBe(first.key);
    root.innerHTML=renderEditorPictureThumbnail(v=>v,missing);
    await vi.waitFor(()=>expect(root.querySelector('[data-picture-unavailable]')?.textContent).toBe('未找到图片'));
    expect(root.querySelector('img')).toBeNull();
  }finally{abort.abort();root.remove();vi.unstubAllGlobals();}
});
