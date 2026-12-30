// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import type {UIContext} from '../../src/ui/runtime/context';
import {neoDocumentColumns} from '../../src/ui/workspace/neo-document-columns';

const calls=vi.hoisted(()=>({scroll:vi.fn(),tabs:vi.fn(),domain:vi.fn()}));
vi.mock('../../src/ui/interaction/overlay-scrollbar',()=>({
  bindOverlayScrollbars:()=>({dispose:calls.scroll}),renderOverlayViewport:(_class:string,_attributes:string,contents:string)=>contents,
}));
vi.mock('../../src/ui/components/shared/switch-tabs',()=>({
  switchTabs:()=>({html:'',bind:()=>calls.tabs}),
}));

const ctx={escapeHtml:String} as unknown as UIContext;
const col={hostId:'test',content:'',bindingKey:'test'};
const create=(bind:NonNullable<Parameters<typeof neoDocumentColumns<'a'>>[1]['center']['bind']>)=>neoDocumentColumns(ctx,{
  key:'proof',
  center:{column:col,body:'',label:'center',bind},
  right:{column:col,body:'',label:'right'},
  tabs:{group:'group',label:'tabs',items:[{id:'a',label:'A'}],active:'a',select:()=>{}}
})[0];

beforeEach(()=>{for(const call of Object.values(calls))call.mockReset();});

it('releases the shared tab and scrollbar even when the page fails to mount',()=>{
  const column=create(()=>{throw Error('domain mount failure');});
  expect(()=>column.bind!(document.createElement('div'),new AbortController().signal)).toThrow('domain mount failure');
  expect(calls.scroll).toHaveBeenCalledTimes(1);
  expect(calls.tabs).toHaveBeenCalledTimes(1);
});

it('a page cleanup error does not leak shared bindings',()=>{
  const column=create(()=>({dispose(){calls.domain();throw Error('domain cleanup failure');}}));
  const binding=column.bind!(document.createElement('div'),new AbortController().signal);
  expect(typeof binding).toBe('object');
  expect(()=>{if(typeof binding==='object')binding.dispose();}).toThrow('domain cleanup failure');
  expect(calls.domain).toHaveBeenCalledTimes(1);
  expect(calls.tabs).toHaveBeenCalledTimes(1);
  expect(calls.scroll).toHaveBeenCalledTimes(1);
});
