import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {wireGameInstance,type GameInstanceMutable} from '../../src/arona-clicker/runtime/runtime-wiring';
import {GameWriteGate} from '../../src/arona-clicker/runtime/game-write-gate';
import {EventBus} from '../../src/engine/core/event-bus';
import {ImageStore} from '../../src/data-services/assets/image-store';
import {createDefaultState} from '../../src/arona-clicker/state/state-factory';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {createRuntimeUiReadModel,projectUiState,projectUiTable} from '../../src/arona-clicker/runtime/runtime-ui-read-model';

it('releases partial assembly resources and fences the failed owner without affecting a new instance',()=>{
  const gate=new GameWriteGate('standalone'),bus=new EventBus(),images=new ImageStore();
  const clearBus=vi.spyOn(bus,'clear'),clearImages=vi.spyOn(images,'clear');
  expect(()=>new GameInstance({wiring:g=>{
    g.eventBus=bus;g.imageStore=images;
    throw Error('partial assembly');
  }},gate)).toThrow('partial assembly');
  expect(clearBus).toHaveBeenCalledTimes(1);expect(clearImages).toHaveBeenCalledTimes(1);
  expect(()=>gate.assertWritable()).toThrow('GameWriteOwnerRevoked');
  const next=new GameInstance();try{next.init([defaultDatapack]);expect(next.registry.inits.size).toBeGreaterThan(0);}finally{next.dispose();}
});

it('releases a fully wired instance if constructor completion fails and keeps another owner independent',()=>{
  let candidate:GameInstanceMutable|undefined;
  const active=new GameInstance();
  const gate=new GameWriteGate('standalone');
  try{
    active.init([defaultDatapack]);const record=vi.spyOn(active.gameNumSystem,'dispose');
    expect(()=>new GameInstance({wiring:(g,hooks,options)=>{
      wireGameInstance(g,hooks,options);candidate=g;
      vi.spyOn(g.storyService,'dispose');vi.spyOn(g.gameNumSystem,'dispose');vi.spyOn(g.eventBus,'clear');
      throw Error('candidate assembly');
    }},gate)).toThrow('candidate assembly');
    expect(candidate!.storyService.dispose).toHaveBeenCalledTimes(1);
    expect(candidate!.gameNumSystem.dispose).toHaveBeenCalledTimes(1);
    expect(candidate!.eventBus.clear).toHaveBeenCalledTimes(1);
    expect(record).not.toHaveBeenCalled();
    const read=createRuntimeUiReadModel(active);
    expect(read.getView().resources).toEqual(active.getView().resources);
    expect(read.registry).not.toBe(active.registry);
    expect(()=>gate.assertWritable()).toThrow('GameWriteOwnerRevoked');
  }finally{active.dispose();vi.restoreAllMocks();}
});

it('projects state and tables from plain query facts without constructing a game or Runtime',()=>{
  const state=createDefaultState(),projected=projectUiState(state);
  state.resources.credit=5;
  expect(projected.resources.credit).toBe(5);
  projected.resources.credit=99;
  expect(state.resources.credit).toBe(5);
  state.resources.credit=7;expect(projected.resources.credit).toBe(7);
  const source=new Map([['record',{values:[1]}]]);
  const table=projectUiTable(source);table.get('record')!.values.push(2);
  expect(table.get('record')!.values).toEqual([1]);
  source.set('record',{values:[3]});expect(table.get('record')!.values).toEqual([3]);
  expect(Reflect.set(projected,'activeInit','foreign')).toBe(false);
});
