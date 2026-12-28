import { describe,expect,it,vi } from 'vitest';
import { CONDITION_PURPOSES,conditionPolicy,entryConditionPurpose } from '../../../src/ui/components/shared/conditions/policy';
import { CONDITION_TOOLS,describeConditionLeaf,stateRelation } from '../../../src/ui/components/shared/conditions/tools';
import { createConditionSession } from '../../../src/ui/components/shared/conditions/session';
import { ConditionSystem } from '../../../src/engine/expression/condition-system';
import { rewardConditionSystem } from '../../../src/arona-clicker/services/story/story-rewards';
import type { ConditionGroup,ConditionTarget } from '../../../src/engine/contracts/expression';
const leaf=(target:ConditionTarget,key:string,comparator:'=='|'!='|'>='='==',value=1)=>({target,key,comparator,value});
const and=(...conditions:ConditionGroup['conditions']):ConditionGroup=>({type:'AND',conditions});
describe('NEO condition policies',()=>{
  it('all actual field roles classify each engine target, and fail closed for unknown roles',()=>{
    for(const purpose of CONDITION_PURPOSES) {
      const policy=conditionPolicy(purpose);
      for(const target of Object.keys(CONDITION_TOOLS)) {
        expect(policy.targets.some(([t])=>t===target)).toBe(!policy.reasonFor(target));
      }
      expect(policy.reasonFor('unknown')).toBeTruthy();
    }
    expect(conditionPolicy('unknown' as never).targets).toEqual([]);
    expect(entryConditionPurpose(['conditionalRewards',0,'condition'])).toBe('entry.reward');
    expect(entryConditionPurpose(['reactions',0,'condition'])).toBe('entry.reaction');
    expect(entryConditionPurpose(['revealTriggers',0,'condition'])).toBe('entry.reveal');
  });
  it('author menu reflects actual completion chain and map context',()=>{
    const chain=leaf('visitedStoryInChain','story:a');
    const base=new ConditionSystem();
    expect(base.evaluateGroup(and(chain),{} as never)).toBe(false);
    expect(rewardConditionSystem(base,new Set(['story:a'])).evaluateGroup(and(chain),{} as never)).toBe(true);
    expect(conditionPolicy('entry.reward').reasonFor(chain.target)).toBeUndefined();
    expect(conditionPolicy('story.choice').reasonFor(chain.target)).toBeUndefined();
    for(const p of ['entry.trigger','entry.reaction','entry.unblock','entry.reveal','entry.pool'] as const)expect(conditionPolicy(p).reasonFor(chain.target)).toBeTruthy();
    expect(base.evaluateGroup(and(leaf('hasAreaMap','map:a')),{collectedAreaMapIds:['map:a']} as never)).toBe(true);
    expect(conditionPolicy('area.enter').reasonFor('hasAreaMap')).toBeUndefined();
    expect(conditionPolicy('story.choice').reasonFor('hasAreaMap')).toBeTruthy();
  });
});
describe('NEO condition sessions',()=>{
  it('preserves untouched raw values, missing optional fields, nonstandard comparisons',()=>{
    const commit=vi.fn();
    const original=and(leaf('hasEnh','enh:a','!=',0),leaf('alwaysTrue','', '!=',4));
    const session=createConditionSession({policy:conditionPolicy('entry.reward'),original,commit});
    expect(session.confirm()).toEqual({ok:true,changed:false});expect(commit).not.toHaveBeenCalled();
    const next=createConditionSession({policy:conditionPolicy('entry.reveal'),commit});
    expect(next.confirm()).toEqual({ok:true,changed:false});expect(commit).not.toHaveBeenCalled();
    const state={target:'hasEnh',key:'enh:a',comparator:'!=',value:'0'};
    expect(stateRelation(state)).toBeUndefined();expect(describeConditionLeaf(state)).toContain('≠ 0');
  });
  it('accepts only one checked write, preserves sibling values and retries failures',()=>{
    const original=and(leaf('resource','r', '>=',500),leaf('hasEnh','e','!=',0));
    const commit=vi.fn().mockReturnValueOnce('冲突').mockReturnValueOnce(undefined);
    const s=createConditionSession({policy:conditionPolicy('entry.trigger'),original,commit});
    const row=s.root.children[0];if(row.kind!=='leaf')throw Error('expected leaf');
    row.value='600';
    expect(s.confirm()).toMatchObject({ok:false,message:'冲突'});
    expect(s.confirm()).toEqual({ok:true,changed:true});
    expect(s.confirm()).toMatchObject({ok:false});
    expect(commit).toHaveBeenCalledTimes(2);
    expect(commit.mock.calls[1][0]).toEqual(and(leaf('resource','r','>=',600),original.conditions[1]));
    expect(original.conditions[0]).toMatchObject({value:500});
  });
  it('invalid or forbidden leaf cannot bypass policy including incomplete draft',()=>{
    const commit=vi.fn(),commitIncomplete=vi.fn();
    const s=createConditionSession({policy:conditionPolicy('entry.pool',{allowIncomplete:true}),commit,commitIncomplete});
    s.add('leaf');s.add('leaf');
    const bad=s.root.children[1];
    if(bad.kind!=='leaf')throw Error('expected leaf');
    Object.assign(bad,{target:'visitedStoryInChain',key:'s',comparator:'==',value:'1'});
    expect(s.confirm(true)).toMatchObject({ok:false,nodeId:bad.id});
    expect(commit).not.toHaveBeenCalled();expect(commitIncomplete).not.toHaveBeenCalled();
    s.select(bad.id);s.remove();
    expect(s.confirm(true)).toEqual({ok:true,changed:true});
    expect(commitIncomplete).toHaveBeenCalledTimes(1);expect(commit).not.toHaveBeenCalled();
  });
  it('moves nested nodes by identity only, rejects root/descendant/cross-session drops',()=>{
    const create=()=>createConditionSession({policy:conditionPolicy('entry.trigger'),original:and(and(and(leaf('area','a'))),leaf('resource','r','>=',5)),commit:vi.fn()});
    const a=create(),b=create(); const group=a.root.children[0],other=b.root.children[0];
    if(group.kind!=='group'||other.kind!=='group'||group.children[0].kind!=='group')throw Error('group');
    expect(a.move(group.id,group.children[0])).toBe(false);expect(a.move(group.id,other)).toBe(false);expect(a.move(a.root.id,group)).toBe(false);
    expect(a.move(a.root.children[1].id,group)).toBe(true);
    expect(group.children).toHaveLength(2);
  });
  it('keeps unparseable inputs and rejects empty number, illegal references, forbidden edits',()=>{
    const commit=vi.fn();
    const s=createConditionSession({policy:conditionPolicy('entry.reward'),original:and(leaf('resource','r','>=',1)),commit,validateReference:()=> '候选已变化'});
    const n=s.root.children[0];if(n.kind!=='leaf')throw Error('leaf');
    n.value='';expect(s.confirm()).toMatchObject({ok:false,nodeId:n.id});
    n.value='2';expect(s.confirm()).toMatchObject({ok:false,message:'候选已变化'});
    expect(commit).not.toHaveBeenCalled();s.cancel();
    expect(s.confirm()).toMatchObject({ok:false});
    const readonly=createConditionSession({policy:conditionPolicy('entry.reward'),readOnly:true,commit});
    expect(readonly.add('leaf')).toBe(false);expect(readonly.confirm()).toMatchObject({ok:false});
  });
  it('validates root empty semantics and can explicitly remove optional fields',()=>{
    const commit=vi.fn(),commitRemove=vi.fn();
    const s=createConditionSession({policy:conditionPolicy('area.enter'),original:and(leaf('area','a')),commit,commitRemove});
    s.select(s.root.children[0].id);s.remove();expect(s.confirm()).toMatchObject({ok:false,nodeId:s.root.id});
    expect(s.clear()).toEqual({ok:true,changed:true});expect(commitRemove).toHaveBeenCalledTimes(1);
  });
});
