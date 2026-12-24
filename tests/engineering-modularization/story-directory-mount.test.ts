// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {bindDirectoryMount,type DirectoryMountPort} from '../../src/ui/story-editor/directory-mount';
import {createStoryDirectoryManagementState} from '../../src/ui/story-editor/directory-management-state';
import type {AuthorFileView} from '../../src/ui/workspace/author-file-versions';
import type {createStoryDirectoryManagement} from '../../src/ui/story-editor/directory-management';

it('owns one mounted directory lifecycle, guards revision and file generation, and releases subscriptions',()=>{
  const root=document.body.appendChild(document.createElement('main'));
  root.innerHTML='<button data-directory-action="view-design">Design</button><input data-directory-field="title">';
  const state=createStoryDirectoryManagementState({resource:{sourceKey:'pack:p',initId:'i',logicalDirectoryKey:'d'},
    writeBinding:{packRecordId:'p',modName:'m',expectedDigest:'digest',purpose:'directory'}});
  const action=vi.fn(),input=vi.fn(()=>undefined),render=vi.fn(),unsub=vi.fn();
  let revision=1,generation=4,active=true;
  const directory={action,input,status:()=>'',hasWriteConflict:()=>false} as unknown as ReturnType<typeof createStoryDirectoryManagement>;
  const port:DirectoryMountPort={appRoot:root,active:()=>active,revision:()=>revision,blocked:()=>false,
    packAvailable:()=>true,fileGeneration:()=>generation,directory:()=>directory,subscribe:()=>unsub,
    prepareFiles:()=>{},packSource:()=>undefined,activeEditing:()=>true,pickEditablePack:()=>{},dispatch:()=>false,
    syncIdentity:()=>{},openDirectory:()=>false,openDocument:()=>false,toast:()=>{},render,
    refreshHistorical:()=>{},dismiss:()=>{}};
  const fileView={generation:4,canWrite:()=>true} as AuthorFileView;
  const dispose=bindDirectoryMount(root,state,port,fileView);
  const button=root.querySelector('button')!,field=root.querySelector('input')!;
  try{
    button.click();expect(action).toHaveBeenCalledTimes(1);
    generation++;field.dispatchEvent(new Event('input',{bubbles:true}));button.click();
    expect(input).not.toHaveBeenCalled();expect(action).toHaveBeenCalledTimes(1);
    generation=4;revision++;button.click();expect(action).toHaveBeenCalledTimes(1);
    revision=1;active=false;button.click();expect(action).toHaveBeenCalledTimes(1);
    active=true;dispose();button.click();expect(action).toHaveBeenCalledTimes(1);
    expect(unsub).toHaveBeenCalledTimes(1);
  }finally{dispose();root.remove();}
});
