import { expect,it,vi } from 'vitest';
import * as definitions from '../../src/data-services/datapack/working-definitions';
import { worldWorkingFields } from '../../src/ui/runtime-editor/world-edit-model';
import type { PackWorkingCopy } from '../../src/data-services/datapack/working-copy';
import type { RuntimeWorkingCopyPort } from '../../src/arona-clicker/runtime/runtime-ui-host';
import type { WorldBrowseInstance } from '../../src/ui/runtime-editor/world-browser-provider';

const initId='base:init:parent',areaId='base:area:child';
const authorContent=(name:string)=>JSON.stringify({inits:[{id:initId,name,description:'',defaultAreas:[areaId]}],
  areas:[{id:areaId,initId,name:'Child',description:'',defaultSpots:[]}]});
const baseline=Object.freeze([Object.freeze({path:'content.json',content:authorContent('Parent')})]);
const initial=Object.freeze({recordId:'working',originalId:'base',source:'generated',revision:1,
  baseline,changes:Object.freeze({})}) as PackWorkingCopy;
const session=(kind:'init'|'area',id:string)=>({state:{provider:{target:{kind,id},packRecordId:'working'}}}) as WorldBrowseInstance;

it('caches exact immutable declarations, skips NEO child-table read, then reuses the lazy Classic child table',()=>{
  let current=initial;
  const copies:Pick<RuntimeWorkingCopyPort,'get'>={get:()=>current};
  const entities=vi.spyOn(definitions,'workingEntityFiles'),children=vi.spyOn(definitions,'workingDefinitionFiles');
  try {
    const first=worldWorkingFields(session('init',initId),copies)!;
    expect(first.value.name).toBe('Parent');
    expect(worldWorkingFields(session('init',initId),copies)).toBe(first);
    expect(entities).toHaveBeenCalledTimes(1);
    // No children getter was touched by the NEO declaration-only path.
    expect(children).not.toHaveBeenCalled();
    expect(Object.isFrozen(first.value)).toBe(true);
    expect(first.children.map(row=>row.id)).toEqual([areaId]);
    expect(first.children).toBe(first.children);
    expect(children).toHaveBeenCalledTimes(1);
    // New revision has its own result and pending input witness.
    current=Object.freeze({...initial,revision:2,changes:Object.freeze({'content.json':authorContent('Updated')}),
      fieldInputs:[{path:'content.json',table:'inits',id:initId,field:'name',baseRevision:2,original:'Updated',raw:'Draft'}]});
    const next=worldWorkingFields(session('init',initId),copies)!;
    expect(next===first).toBe(false);expect(next.value.name).toBe('Updated');
    expect(next.hasPending('name')?.raw).toBe('Draft');
    expect(first.value.name).toBe('Parent');
    expect(entities).toHaveBeenCalledTimes(2);
    expect(children).toHaveBeenCalledTimes(1);
    // Both identities stay scoped independently even when the same version is chosen again.
    expect(worldWorkingFields(session('area',areaId),copies)?.value.id).toBe(areaId);
    expect(entities).toHaveBeenCalledTimes(3);
    current=initial;
    expect(worldWorkingFields(session('init',initId),copies)).toBe(first);
    expect(entities).toHaveBeenCalledTimes(3);
  } finally{entities.mockRestore();children.mockRestore();}
});
