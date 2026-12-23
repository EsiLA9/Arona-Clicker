import {BindingIssue} from './next-control-relations';
import type { SurfaceKey } from '../../engine/theme-next/surface-contract';
import type { PaintPart, PaintPolicy, ThemeReach } from '../../engine/types/theme';

export const controlKey=(key:SurfaceKey)=>JSON.stringify([key.viewId,key.hostId,key.instanceId]);
export type ControlKind='root'|'surface'|'button'|'portal'|'selector-node'|'custom';
export type ControlRenderer='standard'|'selector-node'|'custom';
export interface Capabilities {
  readonly id:string;
  readonly parts:readonly PaintPart[];
  readonly take:readonly PaintPart[];
  readonly inherent?:readonly PaintPart[];
  readonly requestedRoles?:readonly import('../../engine/theme-next/types').Role[];
  readonly own?:boolean;
  /** Content can retain its product ink under an inherited self-painted boundary. */
  readonly inheritedOwn?:true;
  readonly reconnect?:boolean;
  readonly ownBackground?:boolean;
  /** Trusted renderer owns native state feedback, not a pack-settable option. */
  readonly nativeState?:'fixed-css'|'finite-follow-css';
}
export interface ControlNodeInput {
  readonly key:SurfaceKey;
  readonly kind:ControlKind;
  readonly themeParent?:SurfaceKey;
  readonly backingParent?:SurfaceKey;
  readonly styleParent?:SurfaceKey;
  readonly newGroup?:boolean;
  readonly sourceIds:readonly string[];
  readonly policy?:PaintPolicy;
  readonly renderer:ControlRenderer;
  readonly capabilities:Capabilities;
}
export interface ControlNode extends Omit<ControlNodeInput,'newGroup'> {
  readonly groupRoot:SurfaceKey;
  readonly capabilitiesId:string;
}
export interface ControlForest {
  readonly nodes:ReadonlyMap<string,ControlNode>;
  readonly themes:ReadonlyMap<string,readonly string[]>;
  readonly backings:ReadonlyMap<string,readonly string[]>;
  readonly styles:ReadonlyMap<string,readonly string[]>;
  readonly sources:ReadonlyMap<string,readonly string[]>;
}
export function buildControlForest(inputs:readonly ControlNodeInput[]):ControlForest {
  const pending=new Map<string,ControlNodeInput>(),nodes=new Map<string,ControlNode>();
  for(const input of inputs){
    const id=controlKey(input.key);
    if(pending.has(id))throw new BindingIssue('duplicate-control-instance','instance',input.key);
    pending.set(id,input);
  }
  const relations=['themeParent','backingParent','styleParent'] as const;
  for(const relation of relations){
    const done=new Set<string>(),visiting=new Set<string>();
    function validate(id:string){
      if(done.has(id))return;
      if(visiting.has(id))throw new BindingIssue('control-cycle',relation,pending.get(id)!.key);
      visiting.add(id);
      const node=pending.get(id)!;
      const parent=node[relation];
      if(parent){
        const pid=controlKey(parent);
        if(parent.viewId!==node.key.viewId||!pending.has(pid))throw new BindingIssue('control-parent-missing',relation,node.key,parent);
        validate(pid);
      }
      visiting.delete(id);done.add(id);
    }
    for(const id of pending.keys())validate(id);
  }
  function materialize(id:string):ControlNode {
    const existing=nodes.get(id);if(existing)return existing;
    const {newGroup,...input}=pending.get(id)!;
    const parent=input.themeParent?materialize(controlKey(input.themeParent)):undefined;
    const groupRoot=parent&&!newGroup?parent.groupRoot:input.key;
    const node=Object.freeze({...input,groupRoot,capabilitiesId:input.capabilities.id});
    nodes.set(id,node);return node;
  }
  for(const id of pending.keys())materialize(id);
  function index(keys:(n:ControlNode)=>readonly string[]){
    const result=new Map<string,string[]>();
    for(const [id,n] of nodes)for(const key of keys(n)){let values=result.get(key);if(!values)result.set(key,values=[]);values.push(id);}
    for(const values of result.values())values.sort();
    return result;
  }
  const relation=(r:typeof relations[number])=>index(n=>n[r]?[controlKey(n[r]!)]:[]);
  return {nodes,themes:relation('themeParent'),backings:relation('backingParent'),styles:relation('styleParent'),sources:index(n=>n.sourceIds)};
}
export interface ScopedSource<T> {
  readonly id:string;
  readonly owner:SurfaceKey;
  readonly groupRoot:SurfaceKey;
  readonly reach:ThemeReach;
  readonly declaration:T;
}
export function scopeAt<T>(node:ControlNode,passed:readonly ScopedSource<T>[],own:readonly ScopedSource<T>[]=[]){
  const effective=[...passed.filter(source=>source.reach==='subtree'||source.reach==='group'&&controlKey(source.groupRoot)===controlKey(node.groupRoot)),...own];
  return {effective,exported:effective.filter(source=>source.reach!=='self')};
}
export interface SurfaceOwnership {
  readonly mode:'follow'|'patch'|'own';
  readonly themeParts:readonly PaintPart[];
  readonly controlParts:readonly PaintPart[];
  readonly requestedRoles:readonly import('../../engine/theme-next/types').Role[];
  readonly source?:string;
  readonly reason?:string;
  readonly hasOwnBackground?:boolean;
}
/** Fixed native controls with actual dependent consumers must still report
 * state-dependent backing. This decision belongs to the trusted forest. */
export function canUseFixedNativeState(node:ControlNode,ownership:SurfaceOwnership|undefined,hasDependents:boolean):boolean{
  return node.renderer==='standard'&&node.capabilities.nativeState==='fixed-css'
    &&ownership?.mode==='own'&&ownership.themeParts.length===0&&ownership.requestedRoles.length===0
    &&!ownership.hasOwnBackground&&!hasDependents;
}
export function resolvePaintOwnership(node:ControlNode,effective:readonly ScopedSource<PaintPolicy>[]):SurfaceOwnership{
  const capabilities=node.capabilities;
  const latest=effective[effective.length-1];
  const forcedOwn=node.renderer==='selector-node';
  const mode=forcedOwn?'own':latest?.declaration.mode??'follow';
  const ownAncestor=effective.slice(0,-1).find(source=>source.declaration.mode==='own');
  if(mode!=='own'&&ownAncestor&&latest&&controlKey(latest.owner)===controlKey(node.key)&&!capabilities.reconnect)throw new BindingIssue('control-reentry-denied','paintPolicy',node.key,latest?.owner,latest?.id);
  const parts=capabilities.parts, inherent=capabilities.inherent??[];
  const take=mode==='patch'&&latest?.declaration.mode==='patch'?latest.declaration.take.filter(p=>parts.includes(p)):[];
  if(mode==='own'&&!forcedOwn&&!capabilities.own&&((parts.length>0&&!capabilities.inheritedOwn)||latest&&controlKey(latest.owner)===controlKey(node.key)))throw new BindingIssue('control-own-unsupported','paintPolicy',node.key,latest?.owner,latest?.id);
  for(const part of take)if(!capabilities.take.includes(part)&&!inherent.includes(part))throw new BindingIssue('control-take-unsupported','paintPolicy',node.key,part,latest?.id);
  if(take.includes('background')!==take.includes('backgroundEffect')&&parts.includes('background')&&parts.includes('backgroundEffect'))throw new BindingIssue('control-background-effects-must-be-together','paintPolicy',node.key,latest?.owner,latest?.id);
  const controlParts=mode==='own'?parts:parts.filter(p=>take.includes(p)||inherent.includes(p));
  const themeParts=parts.filter(p=>!controlParts.includes(p));
  return Object.freeze({mode,themeParts,controlParts,requestedRoles:capabilities.requestedRoles??[],source:latest?.id,
    reason:forcedOwn?'trusted selector renderer':undefined,hasOwnBackground:capabilities.ownBackground&&controlParts.includes('background')});
}
