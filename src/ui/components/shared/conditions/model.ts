import type { Condition, ConditionGroup, ConditionTarget } from '../../../../engine/contracts/expression';
import { CONDITION_COMPARATORS, conditionFieldLabels, conditionTool } from './tools';
import type { ConditionPolicy } from './policy';
import { parseExtraPath } from '../../../../engine/extra/extra-path';
import { parseStatCall } from '../../../../engine/expression/stat-dsl';
import { parseTagId } from '../../../../engine/core/tag';
import { TAG_STAT_KINDS } from '../../../../engine/stats/tag-stats';

export interface ConditionTreeGroup { kind:'group'; id:string; operator:ConditionGroup['type']|''; expanded:boolean; children:ConditionTreeNode[] }
export interface ConditionTreeLeaf { kind:'leaf'; id:string; target:string; key?:string; comparator:string; value:string }
export type ConditionTreeNode=ConditionTreeGroup|ConditionTreeLeaf;
export type ConditionRootMode='OR'|'true';
type Targets=readonly [ConditionTarget,string][];
type ReadPending=(path:readonly(number|string)[])=>string|undefined;
type Compile={condition:ConditionGroup}|{nodeId:string;message:string};
const TRUE_ROOT_OPERAND:Condition={target:'alwaysTrue',key:'$storyEditor:true',comparator:'==',value:1};
const record=(value:unknown):Record<string,unknown>|undefined=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:undefined;
export function isTrueConditionRoot(value:unknown):boolean {
  const g=record(value);
  if(!Array.isArray(g?.conditions))return false;
  if(g.type==='AND')return !g.conditions.length;
  if(g.type!=='OR')return false;
  const first=record(g.conditions[0]);
  return first?.target===TRUE_ROOT_OPERAND.target&&first.key===TRUE_ROOT_OPERAND.key&&first.comparator===TRUE_ROOT_OPERAND.comparator&&first.value===TRUE_ROOT_OPERAND.value;
}
const originals=new WeakMap<ConditionTreeNode,unknown>();
// Detect unparseable originals before a different sibling is written. A no-op never compiles.
const malformed=new WeakSet<ConditionTreeNode>();
export function createConditionTree(value:unknown,pendingValue?:ReadPending,plainRoot=false) {
  let nextId=0;
  const newGroup=():ConditionTreeGroup=>({kind:'group',id:String(nextId++),operator:'AND',expanded:true,children:[]});
  const newLeaf=():ConditionTreeLeaf=>({kind:'leaf',id:String(nextId++),target:'',comparator:'',value:''});
  const g=record(value),root=newGroup();
  root.operator=plainRoot?'AND':'OR';
  const mode:ConditionRootMode=!plainRoot&&isTrueConditionRoot(value)?'true':'OR';
  const read=(raw:unknown,path:readonly(string|number)[]):ConditionTreeNode=>{
    const r=record(raw);
    if(r&&('conditions'in r||r.type==='AND'||r.type==='OR')){
      const group=newGroup();
      group.operator=r.type==='AND'||r.type==='OR'?r.type:'';
      group.children=Array.isArray(r.conditions)?r.conditions.map((c,index)=>read(c,[...path,'conditions',index])):[];
      originals.set(group,structuredClone(raw));
      if(!Array.isArray(r.conditions))malformed.add(group);
      return group;
    }
    const node=newLeaf();
    node.target=typeof r?.target==='string'?r.target:'';
    node.key=typeof r?.key==='string'?r.key:undefined;
    node.comparator=typeof r?.comparator==='string'?r.comparator:'';
    node.value=pendingValue?.([...path,'value'])??(typeof r?.value==='number'||typeof r?.value==='string'?String(r.value):'');
    originals.set(node,structuredClone(raw));
    if(!r)malformed.add(node);
    return node;
  };
  if(plainRoot&&Array.isArray(g?.conditions)){
    root.operator=g.type==='AND'||g.type==='OR'?g.type:'';
    root.children=g.conditions.map((v,i)=>read(v,['conditions',i]));
    originals.set(root,structuredClone(value));
  }else if(value!==undefined){
    if(g?.type==='OR'&&Array.isArray(g.conditions)){
      const offset=mode==='true'?1:0;
      root.children=g.conditions.slice(offset).map((v,i)=>read(v,['conditions',i+offset]));
    }else if(mode==='OR')root.children.push(read(value,[]));
  }
  return {root,mode,newGroup,newLeaf};
}
export function conditionTreeLocation(parent:ConditionTreeGroup,id:string):{node:ConditionTreeNode;parent:ConditionTreeGroup;index:number}|undefined{
  for(const [index,node] of parent.children.entries()){
    if(node.id===id)return {node,parent,index};
    if(node.kind==='group'){const location=conditionTreeLocation(node,id);if(location)return location;}
  }
}
export function moveConditionTreeNode(root:ConditionTreeGroup,id:string,parent:ConditionTreeGroup,before?:ConditionTreeNode):boolean{
  const source=conditionTreeLocation(root,id);
  if(!source||source.node===before||source.node===parent||parent!==root&&conditionTreeLocation(root,parent.id)?.node!==parent)return false;
  if(source.node.kind==='group'&&conditionTreeLocation(source.node,parent.id))return false;
  if(before&&!parent.children.includes(before))return false;
  source.parent.children.splice(source.index,1);
  parent.children.splice(before?parent.children.indexOf(before):parent.children.length,0,source.node);
  parent.expanded=true;
  return true;
}
function finiteNumber(text:string):number|undefined {
  const s=text.trim();
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):undefined;
}
export function conditionFromLeaf(node:ConditionTreeLeaf,targets:Targets):Condition|undefined{
  const target=targets.find(([id])=>id===node.target)?.[0];
  const comparator=CONDITION_COMPARATORS.find(([id])=>id===node.comparator)?.[0];
  const key=node.key??(target==='alwaysTrue'?'':undefined),value=finiteNumber(node.value);
  if(target&&comparator&&key!==undefined&&(target==='alwaysTrue'||key.trim())&&value!==undefined){
    const original=record(originals.get(node));
    if(original?.target===target&&original.key===key&&original.comparator===comparator&&original.value===value) return structuredClone(original) as unknown as Condition;
    return {target,key,comparator,value};
  }
}
export function conditionTreeDraft(node:ConditionTreeNode,targets:Targets):unknown {
  if(node.kind==='group')return {...record(originals.get(node)),type:node.operator,conditions:node.children.map(c=>conditionTreeDraft(c,targets))};
  return conditionFromLeaf(node,targets)??{...record(originals.get(node)),target:node.target,key:node.key??'',comparator:node.comparator,value:node.value};
}
export function switchConditionTarget(node:ConditionTreeLeaf,target:string,policy:ConditionPolicy,validateReference?:(target:string,key:string)=>string|undefined):boolean {
  const next=conditionTool(target);
  if(!next||policy.reasonFor(target)||node.target===target)return false;
  const prev=conditionTool(node.target);
  const sameReference=prev?.reference&&prev.reference===next.reference;
  const key=sameReference&&node.key&&validateReference&&!validateReference(target,node.key)?node.key:target==='alwaysTrue'?'':undefined;
  Object.assign(node,{target,key,comparator:next.defaultComparator,value:next.defaultValue});
  originals.delete(node);
  malformed.delete(node);
  return true;
}
export function compileConditionTree(root:ConditionTreeGroup,mode:ConditionRootMode,targets:Targets,policy?:ConditionPolicy,validateReference?:(target:string,key:string)=>string|undefined):Compile {
  const read=(g:ConditionTreeGroup):Compile=>{
    if(malformed.has(g)&&!g.children.length)return {nodeId:g.id,message:'原条件组无法解析，请先明确添加或移除此组。'};
    if(!g.operator)return {nodeId:g.id,message:'请选择全部或任一满足。'};
    if(!g.children.length&&policy&&!(g===root?policy.emptyGroups:policy.emptyNestedGroups))return {nodeId:g.id,message:'此处的条件组至少需要一项判断。'};
    const conditions:(Condition|ConditionGroup)[]=[];
    for(const n of g.children){
      if(n.kind==='group'){
        const result=read(n);if('message'in result)return result;conditions.push(result.condition);
      }else{
        const reason=n.target&&policy?.reasonFor(n.target);
        if(reason)return {nodeId:n.id,message:reason};
        const condition=conditionFromLeaf(n,targets);
        if(!condition){const f=conditionFieldLabels(n.target);return {nodeId:n.id,message:n.target?'请正确填写'+(n.target==='alwaysTrue'?[f.comparator,f.value]:[f.key,f.comparator,f.value]).join('、'):'请选择判断对象。'};}
        const keyError=conditionTool(condition.target)?.reference&&validateReference?.(condition.target,condition.key);
        if(keyError)return {nodeId:n.id,message:keyError};
        if(condition.target==='extra')try{parseExtraPath(condition.key);}catch{return {nodeId:n.id,message:'Extra 路径无效。'};}
        if(condition.target==='stat'&&!parseStatCall(condition.key))return {nodeId:n.id,message:'请输入有效统计函数调用。'};
        if(condition.target==='hasTag'||condition.target==='countTags'){
          if(parseTagId(condition.key).some(segment=>!segment.trim()))return {nodeId:n.id,message:'请输入有效标签路径。'};
        }
        if(condition.target==='tagCount'){
          const colon=condition.key.indexOf(':');
          const kind=condition.key.slice(0,colon);
          if(colon<=0||!TAG_STAT_KINDS.some(value=>value===kind)||!condition.key.slice(colon+1).trim()||parseTagId(condition.key.slice(colon+1)).some(segment=>!segment.trim()))return {nodeId:n.id,message:'请输入有效统计类别和标签路径。'};
        }
        conditions.push(condition);
      }
    }
    return {condition:{...record(originals.get(g)),type:g.operator,conditions}};
  };
  const result=read(root);
  if(mode!=='true'||'message'in result)return result;
  const conditions=result.condition.conditions;
  return {condition:conditions.length?{type:'OR',conditions:[{...TRUE_ROOT_OPERAND},...conditions]}:{type:'AND',conditions:[]}};
}

