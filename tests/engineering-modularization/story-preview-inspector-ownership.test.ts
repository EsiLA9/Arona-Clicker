// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import type { StoryAuthoringPreview,StoryAuthoringPreviewResult } from '../../src/arona-clicker/contracts/runtime/story-authoring';
import type { PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import { StoryPreviewSession,type StoryPreviewHost } from '../../src/ui/story-editor/preview-session';
import { createStoryEditorState,newStory,appendNode,currentNode } from '../../src/ui/story-editor/model';
import { editStoryPropertyInDraft,parsePropertyPath } from '../../src/ui/story-editor/property-inspector';
import { readProperty } from '../../src/ui/story-editor/property-model';

function fixture(){
  const state=createStoryEditorState();
  state.target={kind:'entry',id:'test:entry:e'};
  const copy={recordId:'test-copy'} as PackWorkingCopy;
  let live=true;
  const requests:Array<{resolve:(result:StoryAuthoringPreviewResult)=>void;current:()=>boolean}>=[],refresh=vi.fn(),restoreReturn=vi.fn();
  const host:StoryPreviewHost={
    state:()=>state,historicalState:()=>undefined,registry:()=>{throw Error('working entry needs no registry');},
    isOpen:()=>true,writable:()=>true,finishInput:()=>{},
    workingTarget:()=>({copy,kind:'entry',id:'test:entry:e'}),workingEntryExists:()=>true,
    prepareWorking:()=>({sameView:()=>live,start:current=>new Promise(resolve=>requests.push({resolve,current}))}),
    prototypeSource:()=>undefined,packSource:()=>undefined,runningPackId:()=>undefined,startPrototype:()=>{throw Error('not a prototype');},
    closeEditorSurfaces:()=>{},captureScroll:()=>({left:3,center:5,right:8}),restoreReturn,
    visual:()=> 'legacy',refresh
  };
  const session=new StoryPreviewSession(host),trigger=document.createElement('button');
  trigger.dataset.editorKey='preview';document.body.append(trigger);
  const candidate=():StoryAuthoringPreview=>({
    getView:()=>null,getStory:()=>null,getProjection:()=>null,
    getSendState:()=>({mode:'idle',reason:'noAvailable'}),
    getDecisions:()=>({entryId:'test:entry:e',entryTitle:'Fixture',history:[],route:[]}),
    decide:()=>({ok:false,message:'no decision'}),advance:()=>({ok:false,message:'no advance'}),close:vi.fn()
  });
  return {state,session,trigger,requests,refresh,restoreReturn,candidate,changeView:()=>{live=false}};
}

it('releases a late preview from a cancelled or changed document; no detached view is installed',async()=>{
  const f=fixture();
  try{
    f.session.execute('preview',f.trigger);
    expect(f.requests).toHaveLength(1);expect(f.requests[0].current()).toBe(true);
    f.session.execute('close-preview',f.trigger);
    expect(f.requests[0].current()).toBe(false);
    const cancelled=f.candidate();f.requests[0].resolve({ok:true,preview:cancelled});await Promise.resolve();
    expect(cancelled.close).toHaveBeenCalledOnce();expect(f.state.preview).toBeUndefined();
    f.session.execute('preview',f.trigger);const previous=f.candidate();f.changeView();
    expect(f.requests[1].current()).toBe(false);
    f.requests[1].resolve({ok:true,preview:previous});await Promise.resolve();
    expect(previous.close).toHaveBeenCalledOnce();expect(f.state.preview).toBeUndefined();
  }finally{f.session.close();f.trigger.remove();}
});

it('keeps prior preview on failed restart and restores editor position exactly once when closed',async()=>{
  vi.useFakeTimers();const f=fixture();
  try{
    f.session.execute('preview',f.trigger);const first=f.candidate();
    f.requests[0].resolve({ok:true,preview:first});await Promise.resolve();
    expect(f.session.active).toBe(true);expect(f.state.preview).toBeDefined();
    f.session.restart();f.requests[1].resolve({ok:false,message:'failed restart'});await Promise.resolve();
    expect(first.close).not.toHaveBeenCalled();expect(f.state.preview?.error).toBe('failed restart');
    f.session.restart();const second=f.candidate();f.requests[2].resolve({ok:true,preview:second});await Promise.resolve();
    expect(first.close).toHaveBeenCalledOnce();expect(f.session.active).toBe(true);
    f.session.close();expect(second.close).toHaveBeenCalledOnce();expect(f.state.preview).toBeUndefined();
    f.session.restoreReturn();f.session.restoreReturn();expect(f.restoreReturn).toHaveBeenCalledTimes(1);
    expect(f.restoreReturn).toHaveBeenCalledWith({left:3,center:5,right:8,launchKey:'preview'});
  }finally{f.session.close();f.trigger.remove();vi.useRealTimers();}
});

it('shares property input normalization without a real controller or author write path',()=>{
  const state=createStoryEditorState(),draft=newStory(state,'test');
  appendNode(state,'click',[]);const node=currentNode(state)!;
  expect(parsePropertyPath('["appearance","style","background"]')).toEqual(['appearance','style','background']);
  expect(parsePropertyPath('{"bad":true}')).toBeNull();
  const field=document.createElement('select');
  field.dataset.storyPropertyPath=JSON.stringify(['appearance','style','background']);
  field.innerHTML = '<option value="true">true</option><option value="false">false</option><option value="">default</option>';
  field.value='false';editStoryPropertyInDraft(field,draft,node);
  expect(readProperty(draft,node.id,['appearance','style','background'])).toBe(false);
  field.value='';editStoryPropertyInDraft(field,draft,node);
  expect(readProperty(draft,node.id,['appearance','style','background'])).toBeUndefined();
});
