import { mergeFragments, parseFragmentValue } from '../../../src/data-services/datapack/fragment-parser';
import { resolveScheme } from '../../../src/engine/theme-next/scheme';
import { serialize } from '../../../src/engine/theme-next/color';
import { afterEach, expect, test, vi } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { selectThemeInput } from '../../../src/arona-clicker/services/presentation/next-theme-input';
import { resolveSurface } from '../../../src/ui/presentation/next-surfaces';
import type { SurfaceState } from '../../../src/engine/theme-next/surface-contract';
import type { PlayerState } from '../../../src/arona-clicker/types/state';
import type { Datapack } from '../../../src/data-services/contracts/datapack';
import { compileContentTheme } from '../../../src/arona-clicker/services/presentation/next-theme-content';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { createRuntimeUiReadModel } from '../../../src/arona-clicker/runtime/runtime-ui-read-model';
import { baseDatapack } from '../../../src/data/test-datapack';
import type { ThemeDisplayContext } from '../../../src/arona-clicker/contracts/presentation/theme-input';
import type { ColorGroupDef } from '../../../src/data-services/contracts/color';
import type { AreaDef, InitDef } from '../../../src/data-services/contracts/world';

let game:GameInstance|undefined;
afterEach(()=>{game?.stop();vi.restoreAllMocks()});
const display:ThemeDisplayContext={viewId:'test',mode:'game',contentRevision:'base@1.0.3',sessionRevision:0};
const readRelease=()=>{
  const root='datapack/base@1.0.3/';
  const layout=JSON.parse(readFileSync(root+'datapack.json','utf8'));
  const fragments=layout.definitions.map((path:string)=>parseFragmentValue(path,JSON.parse(readFileSync(root+path,'utf8'))));
  return {...mergeFragments(fragments),name:layout.name,version:layout.version,modName:layout.modName};
};
const rows=<T>(table:string):T[]=>Reflect.get(readRelease(),table);
test('real current base pack declarations all convert with provenance, including variants and assets',()=>{
  const groups=rows<ColorGroupDef>('colorGroups'),inits=rows<InitDef>('inits'),areas=rows<AreaDef>('areas');
  expect([groups.length,inits.length,areas.length]).toEqual([26,6,15]);
  for(const g of groups){
    const c=compileContentTheme({colorGroupId:g.id},{id:g.id,type:'color-group',pack:'base@1.0.3'},'base',g);
    expect(c.group?.palette.length,g.id).toBe(g.slots.length);
    expect(c.issues,g.id).toEqual([]);
    expect(c.fieldMap.some(f=>f.source.includes('group/slots/'))).toBe(true);
  }
  for(const entity of [...inits,...areas]){
    const raw=entity.theme??readRelease().themes?.find(t=>t.id===entity.themeId)?.theme??{};
    const g=groups.find(x=>x.id===raw.colorGroupId);
    const c=compileContentTheme(raw,{id:entity.id,pack:'base@1.0.3',type:'scene'},'base',g);
    expect(c.fieldMap.every(row=>row.source.startsWith('base@1.0.3/scene/'+entity.id)),entity.id).toBe(true);
    expect(c.issues.filter(i=>i.code!=='node-overrides-token'),entity.id).toEqual([]);
    expect(c.spec.surfaces[0].hostId).toBe('global');
    for(const variant of raw.backgroundVariants??[]){
      const adapted=compileContentTheme(raw,{id:entity.id,type:'scene'},'base',g,{variant:variant.id});
      if(!raw.presentation?.hosts?.find(h=>h.id==='global')?.layers)expect(adapted.spec.surfaces[0].base.layers?.length,entity.id+variant.id).toBe(variant.layers.length);
      expect(adapted.issues.filter(i=>i.code!=='node-overrides-token')).toEqual([]);
    }
  }
});
test('source query is independent of old runtime resolve, handles virtual Init and rejects stale story owner',()=>{
  game=new GameInstance();game.init([baseDatapack]);game.inits.startNewGame('base:init:schale_office');
  const port=createRuntimeUiReadModel(game as never).colorSystem;
  vi.spyOn(game.colorSystem,'runtimeTheme').mockImplementation(()=>{throw Error('legacy runtime forbidden')});
  vi.spyOn(game.colorSystem,'selectorBaseTheme').mockImplementation(()=>{throw Error('legacy selector forbidden')});
  const before=JSON.stringify(game.state);
  const real=port.selectThemeInput(display);
  expect(real.display.initId).toBe(game.state.activeInit);
  const mill=rows<AreaDef>('areas').find(a=>a.initId.includes('millennium'));
  if(mill){
    const virtual=port.selectThemeInput({...display,mode:'replay',areaId:mill.id},{sceneOnly:true});
    expect(virtual.display.initId).toBe(mill.initId);
    expect(virtual.display.areaId).toBe(mill.id);
  }
  expect(JSON.stringify(game.state)).toBe(before);
  game.colorSystem.setStoryNodeTheme('run-a','owner-a',{tokens:{primary:'#123456'}} as never);
  expect(port.selectThemeInput({...display,owner:'owner-b'}).sourceId).not.toBe('story-node:run-a');
  expect(port.selectThemeInput({...display,owner:'owner-a'}).sourceId).toBe('story-node:run-a');
  game.colorSystem.setUserThemePreview({palette:['#00000000'],tokens:{primary:'#abcdef'}});
  expect(port.selectThemeInput({...display,owner:'owner-a'}).sourceId).toBe('user-theme-preview');
  game.colorSystem.setUserThemePreview(null);
  expect(port.selectThemeInput({...display,owner:'owner-a'}).sourceId).toBe('story-node:run-a');
  game.colorSystem.clearStoryNodeTheme('run-a');
  expect(port.selectThemeInput({...display,owner:'owner-a'}).sourceId).toBe(real.sourceId);
  expect(port.selectThemeInput({...display,mode:'selector',selectorKind:'init',focusId:'base:init:schale_office'}).display.initId).toBe('base:init:schale_office');
});
test('same-ID replacement changes declared revision and explicit node wins token with both values traceable',()=>{
  const owner={id:'scene',type:'area',pack:'base'};
  const a=compileContentTheme({tokens:{primary:'#aaaaaa'},nodes:{primary:'#bbbbbb'}},owner,'r1');
  const b=compileContentTheme({nodes:{primary:'#cccccc'}},owner,'r2');
  expect(a.spec.roles.primary).toEqual({kind:'literal',hex:'#bbbbbb'});
  expect(a.fieldMap.find(f=>f.rule==='shadowed')?.raw).toBe('#aaaaaa');
  expect(a.issues[0].code).toBe('node-overrides-token');
  expect(b.spec.revision).not.toBe(a.spec.revision);
  const bad=compileContentTheme({background:[{kind:'solid',value:'var(--arbitrary-unknown)'}]},owner,'r3');
  expect(bad.issues[0].path).toContain('background/0/value');
});

test('adopted release emits all live themes with true owning pack version and independent fallback',()=>{
  const root='datapack/base@1.0.3/';
  const layout=JSON.parse(readFileSync(root+'datapack.json','utf8'));
  const adopted=readRelease();
  game=new GameInstance();game.init([adopted]);
  const state=game.state;
  const query=game.colorSystem.selectThemeInput.bind(game.colorSystem);
  const context={...display,mode:'replay' as const};
  for(const area of game.registry.areas.values()){
    const snapshot=query({...context,areaId:area.id},{sceneOnly:true});
    expect(snapshot.display.initId).toBe(area.initId);
    expect(snapshot.init?.id).toBe('init:'+area.initId);
    expect(snapshot.fieldMaps.some(f=>f.source.includes('base@1.0.3/')),area.id).toBe(true);
    expect(snapshot.issues.filter(i=>i.code!=='node-overrides-token'),area.id).toEqual([]);
    const scheme=resolveScheme(snapshot);
    expect(scheme.roles.primary.value.a).toBe(1);
  }
  const schale=query({...context,areaId:'base:area:schale_library'},{sceneOnly:true});
  const mill=query({...context,areaId:'base:area:millennium_canteen'},{sceneOnly:true});
  expect(serialize(resolveScheme(schale).roles.primary.value)).toEqual({ok:true,value:'#3b82f6'});
  expect(serialize(resolveScheme(mill).roles.primary.value)).toEqual({ok:true,value:'#4f46e5'});
  expect(game.state).toBe(state);
});

const actualPack=()=>{
  const root='datapack/base@1.0.3/';
  const layout=JSON.parse(readFileSync(root+'datapack.json','utf8'));
  return readRelease();
};
test('complete source decision matrix preserves real location and an extension group identity',()=>{
  const adopted=actualPack();
  const groupId='proof:colorgroup:green';
  const extension:Datapack={name:'Theme proof extension',modName:'proof',version:'2.0.0',
    inits:[],areas:[],spots:[],enhancements:[],activeStories:[],passiveStories:[],stories:[],items:[],funcletDefs:[],characters:[],
    colorGroups:[{id:groupId,name:'Extension green',compositionType:'solid',slots:[{role:'primary',color:'#16805a'}]}]};
  game=new GameInstance();game.init([adopted,extension]);game.inits.startNewGame('base:init:schale_office');
  const state=structuredClone(game.state) as PlayerState,registry=game.registry;
  // Register the actual release image paths as fixture URLs; file existence is verified.
  const imagePaths=registry.pics.values();
  const registered=new Set<string>();
  for(const pic of imagePaths){
    if(!pic.src.startsWith('zip:'))continue;
    const path=pic.src.slice(4);
    expect(existsSync('datapack/base@1.0.3/'+path),pic.id).toBe(true);
    if(!registered.has(path)){game.pics.register('base',[{path,url:'/proof/'+path}]);registered.add(path)}
  }
  const matrix:Array<Record<string,unknown>>=[];
  const measure=(name:string,ctx:Partial<ThemeDisplayContext>,mutate?:(s:typeof state)=>void,selection:any={},transients:any={})=>{
    const sample=structuredClone(state);mutate?.(sample);const before=JSON.stringify(sample);
    const selected=selectThemeInput({...display,...ctx},selection,registry,sample,transients);
    expect(JSON.stringify(sample)).toBe(before);
    const scheme=resolveScheme(selected),primary=serialize(scheme.roles.primary.value);
    const surfaces=[];
    const specs=new Map((selected.init?.surfaces??[]).map(s=>[s.hostId,s]));
    for(const s of selected.local?.surfaces??[])specs.set(s.hostId,s);
    for(const spec of specs.values()){
      for(const surfaceState of new Set<SurfaceState>(['default',...Object.keys(spec.states??{})] as SurfaceState[])){
        const surface=resolveSurface({viewId:'proof',hostId:spec.hostId,instanceId:name},undefined,spec,surfaceState,{urlOf:id=>game!.pics.urlOf(id)},scheme);
        const bad=surface.issues.filter(i=>i.path.startsWith('layers.')||i.path.startsWith('state.layers')||i.path.startsWith('base.layers')||i.path==='state.order'||i.path==='base.order');
        expect(bad,name+' '+spec.hostId+' '+surfaceState).toEqual([]);
        const authored=new Map((spec.base.layers??[]).filter(l=>l.id).map(l=>[l.id!,l]));
        for(const l of spec.states?.[surfaceState]?.layers??[])if(l.id)authored.set(l.id,l);
        if(!spec.base.clearBase&&!spec.states?.[surfaceState]?.clearBase){
          for(const [id,l] of authored)if(l.enabled!==false){const found=surface.stack.find(p=>p.id===id);expect(found?.paint.kind,name+' '+id).toBe(l.paint.kind)}
        }
        surfaces.push({host:spec.hostId,state:surfaceState,stack:surface.stack,samples:surface.samples.confidence,issues:surface.issues.filter(i=>i.code!=='state-distance-limited')});
      }
    }
    matrix.push({name,actual:{initId:selected.display.initId,areaId:selected.display.areaId,sourceKind:selected.sourceKind,sourceId:selected.sourceId,owner:selected.display.owner,primary,surfaces,revision:selected.local?.revision??selected.init?.revision,issues:selected.issues,fieldMaps:selected.fieldMaps}});
    return selected;
  };
  const player=(s:typeof state)=>{s.groupsOwned=[groupId];s.activeTheme={kind:'color-group',id:groupId}};
  const selected=measure('global-owned-extension',{},player);
  expect(selected.sourceId).toBe(groupId);
  expect(selected.fieldMaps.some(f=>f.source.startsWith('proof@2.0.0/'))).toBe(true);
  expect(serialize(resolveScheme(selected).roles.primary.value)).toEqual({ok:true,value:'#16805a'});
  const invalid=measure('global-not-owned',{},s=>{s.activeTheme={kind:'color-group',id:groupId};s.groupsOwned=[]});
  expect(invalid.sourceId).not.toBe(groupId);expect(invalid.issues.some(i=>i.code==='unowned-or-missing-group')).toBe(true);
  const story={owner:'replay-current',source:{theme:{nodes:{primary:'#af1099'}},sourceId:'story-pink',sourceKind:'story'},sequence:2};
  const temporary={sourceId:'temporary',sourceKind:'temporary',theme:{nodes:{primary:'#ffe500'}}};
  const preview={sourceId:'draft-stage',sourceKind:'preview',theme:{nodes:{primary:'#112233'}}};
  expect(measure('story-active',{mode:'replay',owner:'replay-current',areaId:'base:area:millennium_canteen'},player,{}, {story:[story],temporary}).sourceId).toBe('story-pink');
  expect(measure('story-stale',{owner:'other'},player,{}, {story:[story],temporary}).sourceId).toBe('temporary');
  expect(measure('preview-override',{owner:'replay-current'},player,{}, {story:[story],temporary,preview}).sourceId).toBe('draft-stage');
  expect(measure('cancel-preview',{owner:'replay-current'},player,{}, {story:[story],temporary}).sourceId).toBe('story-pink');
  const char=registry.characterVariants.values().next().value!;
  expect(measure('character-unowned',{characterId:char.id},s=>{if(s.roster)delete s.roster[char.id]; player(s)}).issues.some(i=>i.code==='unowned-character-theme')).toBe(true);
  const equip=registry.colorEquipments.values().next().value!;
  expect(measure('character-owned-equipped',{characterId:char.id},s=>{player(s);s.roster??={};s.roster[char.id]={colorEquipment:equip.id} as any}).sourceKind).toBe('equipment');
  const custom=(s:typeof state)=>{
    s.customThemes={custom:{id:'custom',name:'custom',version:1,palette:['#125599'],createdAt:0,updatedAt:1}};
    s.activeTheme={kind:'custom',id:'custom'};s.userTheme={enabled:true,revision:3};
  };
  expect(measure('global-custom-enabled',{},custom).sourceId).toBe('custom');
  expect(measure('global-custom-no-capability',{},custom,{customThemeAvailable:false}).issues.some(i=>i.code==='unavailable-custom-theme')).toBe(true);
  const attached=(s:typeof state)=>{custom(s);s.userTheme={enabled:false,revision:3};s.activeTheme={kind:'system'};s.themeAttachments={['area:'+s.currentAreaId]:{target:'area:'+s.currentAreaId,enabled:true,customThemeId:'custom'}}};
  expect(measure('entity-attachment-independent-of-global-switch',{},attached).sourceId).toBe('custom');
  const initFocus='base:init:millennium',areaFocus='base:area:millennium_canteen';
  const restore=measure('selector-resume-valid',{mode:'selector',selectorKind:'init',focusId:initFocus,resumedAreaId:areaFocus,includeResumedArea:true},player,{}, {preview,story:[story]});
  expect(restore.display.initId).toBe(initFocus);expect(restore.sourceId).not.toBe('draft-stage');
  expect(measure('selector-resume-wrong-init',{mode:'selector',selectorKind:'init',focusId:'base:init:schale_office',resumedAreaId:areaFocus},player).sourceId).not.toBe('area:'+areaFocus);
  const enh=Array.from(registry.enhancements.values()).find(x=>!x.theme)!;
  const accent=measure('selector-unpainted-enhancement',{mode:'selector',selectorKind:'global-enh',focusId:enh.id},player);
  expect(accent.sourceKind).toBe('selector-accent');
  expect(serialize(resolveScheme(accent).roles.primary.value)).toEqual({ok:true,value:'#16805a'});
  expect(measure('editor-raw-override',{mode:'editor',initId:initFocus},player,{override:{sourceId:'editor-draft',sourceKind:'editor',theme:{nodes:{primary:'#445566'}}}}).sourceId).toBe('editor-draft');
  // Every live declaration, not a fixed subset from the original manifest.
  for(const group of registry.colorGroups.values()){
    const snapshot=measure('group:'+group.id,{mode:'editor'},undefined,{override:{sourceId:group.id,sourceKind:'color-group',type:'color-group',theme:{colorGroupId:group.id}}});
    expect(snapshot.groups.has(group.id)).toBe(true);
  }
  for(const init of registry.inits.values()){
    for(const variant of init.theme?.backgroundVariants??[{id:'new'}]){
      measure('init:'+init.id+':'+variant.id,{mode:'selector',selectorKind:'init',focusId:init.id,variant:variant.id});
    }
  }
  for(const area of registry.areas.values()){
    const result=measure('area:'+area.id,{mode:'replay',areaId:area.id},undefined,{sceneOnly:true});
    expect(result.display.initId).toBe(area.initId);
  }
  expect(game.state.activeInit).toBe(state.activeInit);
  expect(game.state.currentAreaId).toBe(state.currentAreaId);
  if(process.env.NEXT_THEME_WRITE_MATRIX==='1'){
    mkdirSync('.test-artifacts',{recursive:true});
    const fields:unknown[]=[],index=new Map<string,number>();
    const compact=matrix.map(row=>{
      const actual=row.actual as {fieldMaps:unknown[]};
      const fieldIds=actual.fieldMaps.map(field=>{
        const key=JSON.stringify(field),old=index.get(key);
        if(old!==undefined)return old;
        index.set(key,fields.length);fields.push(field);return fields.length-1;
      });
      const {fieldMaps:_,...facts}=actual;
      return {name:row.name,actual:facts,fieldIds};
    });
    writeFileSync('.test-artifacts/next-theme-source-matrix.json',JSON.stringify({format:'fields-index-v1',base:'base@'+adopted.version,extension:'proof@2.0.0',cases:matrix.length,fields,matrix:compact}));
  }
});

test('radial centers keep proportion-only geometry rather than adopting layer pixel offsets',()=>{
  const owner={id:'scene',type:'area'};
  const layers=(value:string)=>compileContentTheme({background:[{id:'light',kind:'gradient',value}]},owner,'position').spec.surfaces[0].base.layers??[];
  expect(layers('radial-gradient(circle at 25% 70%, #ffffff, #000000)')[0]?.paint).toMatchObject({kind:'gradient',geometry:{kind:'radial',center:[.25,.7]}});
  expect(layers('radial-gradient(circle at top, #ffffff, #000000)')[0]?.paint).toMatchObject({kind:'gradient',geometry:{kind:'radial',center:[.5,0]}});
  expect(layers('radial-gradient(circle at 12px 50%, #ffffff, #000000)')).toHaveLength(0);
  expect(layers('radial-gradient(circle at 120% 50%, #ffffff, #000000)')).toHaveLength(0);
});


test('sparse Play area color coexists with player selection and run-owned story themes and returns to the current preference',()=>{
  const pack=structuredClone(baseDatapack) as Datapack;
  const area=pack.areas!.find(a=>a.id==='base:area:schale_main')!;
  const a:ColorGroupDef={id:'base:colorgroup:proof_area',name:'Area',compositionType:'solid',slots:[{role:'primary',color:'#993366'}]};
  const b:ColorGroupDef={id:'base:colorgroup:proof_player',name:'Player',compositionType:'solid',slots:[{role:'primary',color:'#197755'}]};
  const c:ColorGroupDef={id:'base:colorgroup:proof_latest',name:'Latest',compositionType:'solid',slots:[{role:'primary',color:'#770099'}]};
  pack.colorGroups=[...pack.colorGroups??[],a,b,c];
  area.playPresentation={colorId:a.id};
  game=new GameInstance();game.init([pack]);game.inits.startNewGame('base:init:schale_office');
  const port=createRuntimeUiReadModel(game as never).colorSystem;
  const current=(owner:string|null=null)=>port.selectThemeInput({...display,areaId:area.id,owner});
  expect(current().definition?.colorGroupId).toBe(a.id);
  expect(game.colorSystem.tryUnlockGroup(b.id)).toBeTruthy();
  expect(game.colorSystem.tryUnlockGroup(c.id)).toBeTruthy();
  expect(game.mutations.activateTheme(b.id)).toBe(true);
  expect(current().definition?.colorGroupId).toBe(b.id);
  const source={entryId:'base:activestory:schale_welcome',rootStoryId:'base:story:schale_welcome',owner:null,runId:'u02-run-a'};
  const host=game.storyPresentation;
  const apply=(run:typeof source,primary:string)=>host.execute({kind:'presentation',command:{command:'theme',value:{tokens:{primary}}}},run);
  expect(apply(source,'#123456').status).toBe('applied');
  expect(current().sourceId).toBe('story-node:u02-run-a');
  expect(current().definition?.tokens?.primary).toBe('#123456');
  expect(current('student').sourceId).not.toBe('story-node:u02-run-a');
  // A subsequent non-theme node leaves this run-owned source intact.
  expect(current().definition?.tokens?.primary).toBe('#123456');
  expect(apply(source,'#772255').status).toBe('applied');
  expect(current().definition?.tokens?.primary).toBe('#772255');
  expect(game.mutations.activateTheme(c.id)).toBe(true);
  expect(current().definition?.tokens?.primary).toBe('#772255');
  const second={...source,runId:'u02-run-b'};
  expect(apply(second,'#333222').status).toBe('applied');
  expect(current().sourceId).toBe('story-node:u02-run-b');
  host.close(second,'cancelled');
  host.close(second,'cancelled');
  expect(current().definition?.tokens?.primary).toBe('#772255');
  const snapshot=host.save(source);
  host.close(source,'completed');
  expect(current().definition?.colorGroupId).toBe(c.id);
  const replay={...source,runId:'u02-replay-run',replayId:'u02-replay',isReplay:true};
  host.restore(replay,snapshot);
  expect(current('u02-replay').definition?.tokens?.primary).toBe('#772255');
  expect(current().definition?.colorGroupId).toBe(c.id);
  host.close(replay,'cancelled');
  expect(current('u02-replay').definition?.colorGroupId).toBe(c.id);
  const explicit={...source,runId:'u02-persistent'};
  expect(host.execute({kind:'presentation',command:{command:'theme',value:{scope:'area',entityKey:('area:'+area.id) as `area:${string}`,tokens:{primary:'#abcdef'}}}},explicit).status).toBe('applied');
  const persistent=structuredClone(game.state.entityThemeSlots?.['area:'+area.id]);host.close(explicit,'completed');
  expect(game.state.entityThemeSlots?.['area:'+area.id]).toEqual(persistent);
  game.mutations.setEntityThemeSlot('area:'+area.id,{kind:'default'});
  game.mutations.activateTheme(null);
  expect(current().definition?.colorGroupId).toBe(a.id);
});


test('plays actual authored theme nodes, retains the theme across narration, and removes it at Story completion',async()=>{
 const pack=structuredClone(baseDatapack) as Datapack,area=pack.areas!.find(a=>a.id==='base:area:schale_main')!;
 const entry='base:activestory:proof-theme-nodes',story='base:story:proof-theme-nodes';
 const theme=(id:string,primary:string)=>({type:'operation' as const,id,action:{kind:'presentation' as const,command:{command:'theme' as const,value:{tokens:{primary}}}}});
 pack.stories=[...pack.stories,{id:story,name:'Theme probe',startContext:{type:'area',areaId:area.id},nodes:[theme('night','#123456'),{type:'talklet',id:'hold',content:{kind:'narration',text:'Keep night'}},theme('outage','#772255'),{type:'talklet',id:'finish',content:{kind:'narration',text:'Keep outage'}}]}];
 pack.activeStories=[...pack.activeStories,{id:entry,storyId:story,availableInits:[],activation:{kind:'active'},triggerCondition:{type:'AND',conditions:[]},replayable:true}];
 game=new GameInstance();game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
 const port=createRuntimeUiReadModel(game as never).colorSystem,selected=()=>port.selectThemeInput({...display,areaId:area.id,owner:null});
 expect(game.story.startActiveStory(entry,null).success).toBe(true);
 const seen:string[]=[];
 for(let i=0;i<20;i++){
  const v=game.story.getPlaybackView(null);
  if(!v.runId)break;
  const primary=selected().definition?.tokens?.primary;
  if(primary)seen.push(primary);
  if(!v.token){await Promise.resolve();continue;}
  if(v.phase==='continue')game.storyService.continueStory(null,v.token);
  else if(v.phase==='typing'||v.phase==='thinking')game.storyService.accelerateStoryPresentation(null,v.token);
  else await Promise.resolve();
 }
 expect(seen).toContain('#123456');expect(seen).toContain('#772255');
 expect(seen.lastIndexOf('#123456')).toBeLessThan(seen.lastIndexOf('#772255'));
 expect(game.story.getPlaybackView(null).runId).toBeUndefined();
 expect(selected().sourceId).not.toMatch(/^story-node:/);
});
