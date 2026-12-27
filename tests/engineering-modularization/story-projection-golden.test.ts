import { expect,it } from 'vitest';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import { ordinaryClickButtonTextIssues,projectStoryDefinition,stripLegacyStoryReplies } from '../../src/data-services/authoring/story-definition-projection';
import before from '../../ai/initiatives/architecture-convergence/baseline/story-projection-golden.json';

const base = { id:'fixture:story:projection', name:'Projection', startContext:{type:'area',areaId:'fixture:area:home'} };
const refs = { areas:new Map([['fixture:area:home',{}]]),characters:new Map(),pics:new Map(),resources:new Map(),
  stories:new Map(),storyEntries:new Map(),entityPresentationOptions:new Map() };
function cases() {
  const cyclic:Record<string,unknown>={type:'add',right:{type:'const',value:1}}; cyclic.left=cyclic;
  const condition:Record<string,unknown>={type:'AND',conditions:[]};(condition.conditions as unknown[]).push(condition);
  const hidden={kind:'talk',text:1,characterId:'unknown'};Object.defineProperty(hidden,'hidden',{value:true,enumerable:false});
  const extra:Record<string,unknown>={t:'dict',v:{}};(extra.v as Record<string,unknown>).loop=extra;
  const invalid={...base,extra,nodes:[
    {id:'talk',type:'talklet',content:hidden,performance:{style:{font:'bad'},pacing:{typing:-1}},unexpected:true},
    {id:'button',type:'click',interaction:{kind:'button',text:' ',press:{base:Number.MAX_SAFE_INTEGER,rand:2},reply:{text:'legacy'},result:true}},
    {id:'state',type:'operation',action:{kind:'state',effects:[{op:'addResource',resourceId:'missing',amount:cyclic},{op:'revealInformation',target:{entityKind:'area',entityId:'fixture:area:home',target:'name'}},{op:'unknown'}]}},
    {id:'overlay',type:'operation',action:{kind:'overlay',command:{command:'show',id:'x',x:2,content:{kind:'text',text:3,style:{font:'bad'}}}}},
    {id:'card',type:'click',interaction:{kind:'entryCard',card:{request:{entryId:'missing',entryType:'passive',owner:3,intent:'card'}}}},
    {id:'choice',type:'click',interaction:{kind:'choice',options:[{id:'one',text:'one',showWhen:condition,marks:['','invalid name'],result:[]}]}},
  ]};
  const valid = {...base,nodes:[
    {id:'wait',type:'operation',action:{}},
    {id:'button',type:'click',interaction:{kind:'button',text:'OK',reply:{text:'old'},press:{base:1,rand:1}}},
    {id:'loop',type:'transfer',transfer:{mode:'goto',storyId:base.id}},
  ]};
  const blank = {...base,nodes:[{id:'button',type:'click',interaction:{kind:'button',text:' '}}]};
  const cloned=structuredClone(valid);
  const validResult=projectStoryDefinition(valid,refs);
  expect(valid).toEqual(cloned);
  const retired=stripLegacyStoryReplies(cloned);
  return {
    invalid:projectStoryDefinition(invalid,refs),
    blank:projectStoryDefinition(blank,refs),
    draftBlank:projectStoryDefinition(blank,refs,{allowEmptyButtonText:true}),
    textIssues:ordinaryClickButtonTextIssues(blank),
    validResult,retired,retiredProjection:projectStoryDefinition(cloned,refs),
  };
}
it('keeps exact mixed diagnostic order and the current node payloads',()=>{
  const result=cases();
  expect(result.invalid.ok).toBe(false);
  expect(result.validResult).toEqual(result.retiredProjection);
  const invalid = structuredClone(before.invalid);
  const issues = invalid.issues;
  const retired = issues.findIndex(issue => issue.path === 'nodes[0].content.characterId');
  issues.splice(retired,1);
  issues.splice(2,0,{path:'nodes[0].content.characterId',message:'未知字段'});
  expect(result.invalid).toEqual(invalid);
  expect(result.blank).toEqual(before.blank);
  expect(result.textIssues).toEqual(before.textIssues);
  expect(result.retired).toBe(true);
  expect(result.draftBlank).toEqual({ok:true,story:{...base,nodes:[
    {id:'button',type:'click',interaction:{kind:'button',text:' '}},
  ]}});
  expect(result.validResult).toEqual({ok:true,story:{...base,nodes:[
    {id:'button',type:'click',interaction:{kind:'button',text:'OK',press:{base:1,rand:1}}},
    {id:'loop',type:'transfer',transfer:{mode:'goto',storyId:base.id}},
  ]}});
});
it('projects every shipped Story without losing authored node data',()=>{
  const stories = defaultDatapack.stories;
  expect(stories).toHaveLength(before.shippedCount);
  for (const story of stories) {
    const projected = projectStoryDefinition(story);
    expect(projected,story.id).toEqual({ok:true,story});
  }
});
