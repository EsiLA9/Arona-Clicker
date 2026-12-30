import { resolveStorySpeaker } from '../../src/ui/components/story/story';
import { storySenders } from '../../src/ui/story-editor/senders';
import { applyNeoField } from '../../src/ui/story-editor/neo-fields';
import { writeZipArchive, jsonArchiveEntry } from '../../src/data-services/archive/archive-writer';
import { parsePackFromZipBuffer } from '../../src/data-services/datapack/pack-parser';
import { planWorkingNodeInsert } from '../../src/ui/story-editor/working-node-commands';
import { createStoryEditorState } from '../../src/ui/story-editor/model';
import { expect, it } from 'vitest';
import { projectStoryDefinition } from '../../src/data-services/authoring/story-definition-projection';
import { projectStoryContent } from '../../src/data-services/authoring/story-content-display';
import { collectDefinitionReferences } from '../../src/data-services/registry/runtime-content-reference-rules';
import { parseFragmentValue, mergeFragments } from '../../src/data-services/datapack/fragment-parser';
import { validateDatapacks } from '../../src/data-services/datapack/content-build';
import { changeCast } from '../../src/ui/story-editor/cast-model';
import { createStoryTalklet, senderForNode } from '../../src/ui/story-editor/model';

const source = 'base:variant:hoshino_swimsuit';
const npc = {id:'base:npc:guard', name:'值班员'};
const refs = {characterVariants:new Map([[source,{}]]), npcs:new Map([[npc.id,npc]])};
const talk = {kind:'talk', speaker:'student', text:'老师'} as const;
const line = {id:'line', type:'talklet', content:talk} as const;
const click = {id:'next', type:'click', interaction:{kind:'button',text:'继续'}} as const;
const story = {id:'base:story:test', name:'Test', startContext:{type:'area' as const,areaId:'base:area:home'},
  cast:{student:{source, name:'A'}}, nodes:[line,click]};
const project = (value:unknown) => projectStoryDefinition(value,refs);

it('orders only by nodes and diagnoses retired fields at their input paths',()=>{
  for (const nodes of [[],[line],[click],[line,{...line,id:'two'},click]]) expect(project({...story,nodes}).ok).toBe(true);
  for (const [input,path] of [
    [{...story,stages:{}},'$.stages'],
    [{...story,nodes:[{...line,stageId:'old'}]},'nodes[0].stageId'],
    [{...story,nodes:[{...click,stageId:'old'}]},'nodes[0].stageId'],
    [{...story,nodes:[{...line,content:{...talk,characterId:'old'}}]},'nodes[0].content.characterId'],
  ] as const) expect(project(input)).toMatchObject({ok:false,issues:[{path,message:'未知字段'}]});
});

it('accepts exact global or local identities and rejects guessing and recursive aliases',()=>{
  for (const speaker of [npc.id,source,'student','missing','','小鸟游星野','base:variant:Hoshino','base:character:hoshino','base:npc:missing']) {
    expect(project({...story,nodes:[{...line,content:{...talk,speaker}}]}).ok,speaker).toBe([npc.id,source,'student'].includes(speaker));
  }
  for (const student of [{source:'student'},{source,concealed:true},{name:' '}])
    expect(project({...story,cast:{student}}).ok).toBe(false);
  const sender={id:'variant:'+source,label:'泳装',speaker:source};
  const node=createStoryTalklet('test','hello',sender);
  expect(node.content).toEqual({kind:'talk',speaker:source,text:'hello'});
  expect(senderForNode({...node,appearance:{presentation:{side:'right'}}},[sender])).toBe(sender.id);
});

it('captures local names and identities before transfer and suppresses concealed sources',()=>{
  const first = projectStoryContent(talk,undefined,story);
  const second = projectStoryContent(talk,undefined,{id:'base:story:other',cast:{student:{source,concealed:true,name:'B'}}});
  expect(first).toMatchObject({displayName:'A', characterId:source});
  expect(first.speaker).not.toBe(second.speaker);
  expect(second.displayName).toBe('B');
  expect(JSON.stringify(second)).not.toContain(source);
  expect(projectStoryContent({...talk,speaker:'base:npc:teacher'}).side).toBe('right');
  expect(projectStoryContent({...talk,displayName:'X'},{avatar:'node'},story)).toMatchObject({avatar:'node',displayName:'X'});
});

it('renames exact local uses, blocks dangling deletion and links public source and avatar',()=>{
  const next = changeCast(story,'student','alias',story.cast.student);
  expect(next.nodes[0]).toMatchObject({content:{speaker:'alias'}});
  expect(story.nodes[0]).toEqual(line);
  expect(()=>changeCast(story,'student','')).toThrow();
  const edges=collectDefinitionReferences({definitionKind:'stories',fullId:story.id},
    {...story,cast:{student:{source,avatar:'base:avatar(pic):one'}},nodes:[line,{...line,content:{...talk,speaker:npc.id}}]},[]);
  expect(edges).toEqual(expect.arrayContaining([
    expect.objectContaining({path:'$.cast.student.source',targetKinds:['characterVariants']}),
    expect.objectContaining({path:'$.cast.student.avatar',targetKinds:['pics']}),
    expect.objectContaining({path:'$.nodes[1].content.speaker',targetKinds:['npcs']}),
  ]));
  expect(edges.some(e=>e.value==='student')).toBe(false);
});

it('installs a public NPC from a fragment and rejects duplicate declarations',()=>{
  const pack=mergeFragments([parseFragmentValue('content.json',{npcs:[npc]})]);
  expect(validateDatapacks([pack]).npcs.get(npc.id)).toEqual(npc);
  expect(()=>validateDatapacks([{...pack,npcs:[npc,npc]}])).toThrow(/Duplicate/);
});

it('round trips cast and NPCs through a v2 ZIP and reports the exact retired field',async()=>{
  const material = (node:unknown) => writeZipArchive({entries:[
    jsonArchiveEntry('datapack.json',{formatVersion:2,definitions:['lines.json'],modName:'base',name:'Proof',version:'1'}),
    jsonArchiveEntry('lines.json',{npcs:[npc],stories:[{...story,cast:{student:{source:npc.id}},nodes:[node]}]}),
  ]});
  const {datapack}=await parsePackFromZipBuffer(await material(line));
  expect(datapack.npcs).toEqual([npc]);
  expect(datapack.stories[0]).toMatchObject({cast:{student:{source:npc.id}},nodes:[line]});
  expect(project(datapack.stories[0]).ok).toBe(true);
  await expect(parsePackFromZipBuffer(await material({...line,stageId:'x'}))).rejects.toMatchObject({
    diagnostics:expect.arrayContaining([expect.objectContaining({path:'lines.json',documentPointer:'/stories/0/nodes/0/stageId'})]),
  });
});

it('duplicates only an exact node from the current working Story; a different Story cannot consume the source node ID',()=>{
  const target={...story,id:'base:story:b',cast:{student:{name:'B'}},nodes:[{...click,id:'current'}]};
  const working={path:'story-b.json',row:{table:'stories' as const,id:target.id,value:target},hasPending:()=>false};
  const before=structuredClone(target);
  expect(planWorkingNodeInsert(working,null,{copyId:'line'})).toBeUndefined();
  expect(target).toEqual(before);
  const original={path:'story-a.json',row:{table:'stories' as const,id:story.id,value:story},hasPending:()=>false};
  const copy=planWorkingNodeInsert(original,null,{copyId:'line'})!;
  expect(copy.node).toEqual({...line,id:'line-copy-1'});
  expect(copy.changes[0]).toMatchObject({path:'story-a.json',id:story.id,field:'nodes'});
});

it('validates nested overlay speakers in the declaring scope',()=>{
  const overlay={id:'overlay',type:'operation',action:{kind:'overlay',command:{command:'show',id:'message',x:0,y:1,
    content:{kind:'message',content:talk}}}};
  expect(project({...story,nodes:[overlay]}).ok).toBe(true);
  expect(project({...story,cast:{},nodes:[overlay]})).toMatchObject({ok:false,issues:[{path:'nodes[0].action.command.content.content.speaker'}]});
});

it('shares exact avatar and sender selection with the editor, ignoring names and sides',()=>{
  const avatar = 'base:avatar(pic):portrait';
  const variant={id:source,proto:'hoshino',displayName:'泳装',avatar};
  const game={
    registry:{characterVariants:new Map([[source,variant]]),characters:new Map(),npcs:new Map([[npc.id,npc]])},
    rosterSystem:{getOwned:()=>undefined}, pics:{urlOf:(id:string)=>id===avatar?'/images/portrait.svg':undefined},
  } as unknown as Parameters<typeof resolveStorySpeaker>[0];
  const senders=storySenders({game} as Parameters<typeof storySenders>[0],story);
  const state=createStoryEditorState();
  const draft={draftId:'a',sourceId:null,document:structuredClone(story),savedAt:null,dirty:false,persisted:false};
  state.drafts=[draft]; state.target={kind:'story',id:story.id}; state.selectedNodeId=line.id;
  const selected=senders.find(row=>row.speaker===source)!;
  expect(applyNeoField(draft,line,state,senders,'sender',selected.id,
    {values:['cast:student']} as Parameters<typeof applyNeoField>[6])).toBe(true);
  expect(draft.document.nodes[0]).toMatchObject({content:{speaker:source,text:talk.text}});
  expect(resolveStorySpeaker(game,{speaker:source,side:'right'})).toMatchObject({name:'泳装',avatarUrl:'/images/portrait.svg',variantId:source});
  expect(resolveStorySpeaker(game,{displayName:'泳装'}).variantId).toBeUndefined();
  expect(resolveStorySpeaker(game,projectStoryContent(talk,undefined,story))).toMatchObject({name:'A',variantId:source});
  const hidden=projectStoryContent(talk,undefined,{id:story.id,cast:{student:{source,concealed:true,name:'B'}}});
  const identity=resolveStorySpeaker(game,hidden);
  expect(identity.name).toBe('B');
  expect(identity.avatarUrl).toBeUndefined();
  expect(identity.variantId).toBeUndefined();
});
