import type { ConditionGroup } from '../../../../engine/contracts/expression';
import { createConditionTree, conditionTreeLocation, moveConditionTreeNode, switchConditionTarget, compileConditionTree, conditionTreeDraft, type ConditionTreeNode, type ConditionTreeGroup } from './model';
import type { ConditionPolicy } from './policy';

export interface ConditionSessionOptions {
  policy:ConditionPolicy;
  original?:unknown;
  pendingValue?:(path:readonly(string|number)[])=>string|undefined;
  readOnly?:boolean;
  identity?:string;
  /** Host verifies original owner, record and revision on every write. */
  check?:()=>string|undefined;
  /** Host/Navi verify reference visibility and unique storage identity (not merely the current filtered list). */
  validateReference?:(target:string,key:string)=>string|undefined;
  commitRemove?:()=>string|undefined;
  commit:(value:ConditionGroup)=>string|undefined;
  commitIncomplete?:(value:unknown)=>string|undefined;
}
type Confirmation={ok:true;changed:boolean}|{ok:false;message:string;nodeId?:string};
export function createConditionSession(options:ConditionSessionOptions) {
  const original=structuredClone(options.original);
  const {policy}=options;
  const tree=createConditionTree(original,options.pendingValue,policy.plainRoot);
  let mode=tree.mode,selected:ConditionTreeNode=tree.root,closed=false,submitting=false;
  const compile=()=>compileConditionTree(tree.root,mode,policy.targets,policy,options.validateReference);
  const draft=()=>conditionTreeDraft(tree.root,policy.targets);
  const signature=()=>JSON.stringify([mode,draft()]);
  const initial=signature();
  const forbidden=(group:ConditionTreeGroup):{nodeId:string;message:string}|undefined=>{
    for(const node of group.children){
      if(node.kind==='group'){const result=forbidden(node);if(result)return result;}
      else if(node.target){const message=policy.reasonFor(node.target)??(node.key?options.validateReference?.(node.target,node.key):undefined);if(message)return {nodeId:node.id,message};}
    }
  };
  const node=(id:string)=>id===tree.root.id?tree.root:conditionTreeLocation(tree.root,id)?.node;
  const writable=()=>!closed&&!submitting&&!options.readOnly;
  return {
    ...tree,
    get mode(){return mode;},set mode(value){if(writable())mode=value;},
    get selected(){return selected;},set selected(value){if(!closed&&node(value.id)===value)selected=value;},
    get closed(){return closed;},
    get dirty(){return !closed&&!options.readOnly&&signature()!==initial;},
    select(id:string){const value=node(id);if(closed||!value)return false;selected=value;return true;},
    move(id:string,parent:ConditionTreeGroup,before?:ConditionTreeNode){return writable()&&moveConditionTreeNode(tree.root,id,parent,before);},
    add(kind:'leaf'|'group'){if(!writable()||selected.kind!=='group')return false;selected.children.push(kind==='group'?tree.newGroup():tree.newLeaf());selected.expanded=true;return true;},
    remove(){if(!writable())return false;const location=conditionTreeLocation(tree.root,selected.id);if(!location)return false;location.parent.children.splice(location.index,1);selected=location.parent;return true;},
    switchTarget(target:string){return writable()&&selected.kind==='leaf'&&switchConditionTarget(selected,target,policy,options.validateReference);},
    compile,
    confirm(incomplete=false):Confirmation{
      if(!writable())return {ok:false,message:'当前条件不可写入。'};
      if(signature()===initial){closed=true;return {ok:true,changed:false};}
      const result=compile();
      if('message'in result&&(!incomplete||!policy.allowIncomplete||!options.commitIncomplete))return {ok:false,...result};
      const disallowed=forbidden(tree.root);
      if(disallowed)return {ok:false,...disallowed};
      submitting=true;
      try{
        const error=options.check?.()??('message'in result?options.commitIncomplete!(draft()):options.commit(result.condition));
        if(error)return {ok:false,message:error};
        closed=true;return {ok:true,changed:true};
      }catch(error){return {ok:false,message:error instanceof Error?error.message:String(error)};}
      finally{submitting=false;}
    },
    clear():Confirmation{
      if(!writable()||!policy.optional||!options.commitRemove)return {ok:false,message:'此条件不可移除。'};
      if(original===undefined){closed=true;return {ok:true,changed:false};}
      submitting=true;
      try{
        const error=options.check?.()??options.commitRemove();
        if(error)return {ok:false,message:error};
        closed=true;return {ok:true,changed:true};
      }catch(error){return {ok:false,message:error instanceof Error?error.message:String(error)};}
      finally{submitting=false;}
    },
    cancel(){if(!submitting)closed=true;},
  };
}
export type ConditionSession=ReturnType<typeof createConditionSession>;

