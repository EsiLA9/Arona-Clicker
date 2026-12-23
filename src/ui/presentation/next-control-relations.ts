import type { SurfaceKey } from '../../engine/theme-next/surface-contract';
import type { ThemePlacement } from './next-consumer-bindings';

export type Relation = 'themeParent'|'backingParent'|'styleParent'|'opener'|'paintPolicy'|'instance'|'part';
export class BindingIssue extends Error {
  readonly viewId:string;
  constructor(readonly code:string,readonly relation:Relation,readonly instance:SurfaceKey,readonly target?:SurfaceKey|string,readonly sourcePath?:string){
    super([code,relation,JSON.stringify(instance),target&&JSON.stringify(target),sourcePath].filter(Boolean).join(' '));
    this.name='BindingIssue';this.viewId=instance.viewId;
  }
}
export type PlacementEdges={logical?:HTMLElement;backing?:HTMLElement;style?:HTMLElement};
/** Explicit edges must resolve in the candidate, including detached staged hosts. DOM
 * ancestry is a convenience for implicit relations, never a substitute for missing IDs. */
export function placementEdges(candidates:Map<HTMLElement,ThemePlacement>,viewId:string,doc:Document,root?:HTMLElement,canvas?:HTMLElement){
  const edges=new Map<HTMLElement,PlacementEdges>(),ids=new Set<string>(),parts=new Map<HTMLElement,HTMLElement>();
  const key=(p:ThemePlacement):SurfaceKey=>({viewId,hostId:p.hostId,instanceId:p.instanceId});
  const nearest=(el:HTMLElement|null|undefined)=>{for(;el;el=el.parentElement)if(candidates.has(el))return el;};
  for(const [host,p] of candidates){
    const k=key(p),id=JSON.stringify([k.viewId,k.hostId,k.instanceId]);
    if(ids.has(id))throw new BindingIssue('duplicate-control-instance','instance',k);
    ids.add(id);if(host.ownerDocument!==doc||p.viewId&&p.viewId!==viewId)throw new BindingIssue('control-foreign-view','instance',k,p.viewId);
    for(const part of p.parts??[]){
      if(part.ownerDocument!==doc||!host.contains(part)||nearest(part)!==host||parts.has(part))
        throw new BindingIssue('control-part-conflict','part',k,part.id||part.tagName);
      parts.set(part,host);
    }
  }
  for(const [host,p] of candidates){
    const k=key(p);
    function explicit(target:HTMLElement|null|undefined,relation:Relation){
      if(target===undefined)return;
      const anchor=relation==='opener'&&target?target.closest<HTMLElement>('[data-next-ink]'):undefined;
      const container=target&&nearest(target);const named=relation==='opener'&&target?(parts.get(target)??(anchor&&container?.contains(anchor)?container:undefined)):undefined;
      const owner=target&&(candidates.has(target)?target:named);
      if(!owner||owner.ownerDocument!==doc||!candidates.has(owner)||owner===root&&target!==root)
        throw new BindingIssue('control-parent-missing',relation,k,target?.id||target?.tagName||'lost',p.sourcePath);
      return owner;
    }
    const l=explicit(p.logicalParent,'themeParent'),o=explicit(p.opener,'opener'),b=explicit(p.backing,'backingParent'),s=explicit(p.styleParent,'styleParent');
    if(l&&o&&l!==o||p.independent&&(l||o))throw new BindingIssue('control-parent-conflict','themeParent',k,(l??o)?.id,p.sourcePath);
    const physical=nearest(host.parentElement), independent=p.independent||p.hostId==='preview'||p.renderer==='selector-node';
    edges.set(host,{logical:host===root||independent?undefined:l??o??physical??root,
      backing:host===root||host===canvas?undefined:(b??physical)===root?canvas:b??physical??canvas,style:host===root?undefined:s??physical??root});
  }
  for(const [field,relation] of [['logical','themeParent'],['backing','backingParent'],['style','styleParent']] as const){
    const done=new Set<HTMLElement>(),open=new Set<HTMLElement>();
    function visit(h:HTMLElement){
      if(done.has(h))return;
      if(open.has(h))throw new BindingIssue('control-cycle',relation,key(candidates.get(h)!),key(candidates.get(h)!));
      open.add(h);const parent=edges.get(h)?.[field];if(parent)visit(parent);open.delete(h);done.add(h);
    }
    for(const h of edges.keys())visit(h);
  }
  return {edges,nearest};
}
