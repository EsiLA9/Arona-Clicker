import type { SurfaceKey } from '../../engine/theme-next/surface-contract';
import type { ThemePlacement } from './next-consumer-bindings';
import { hostVisualContract, readHostBacking, readHostIntent } from './host-visual-intent';

export type Relation = 'themeParent'|'backingParent'|'styleParent'|'opener'|'paintPolicy'|'instance'|'part';
export class BindingIssue extends Error {
  readonly viewId:string;
  constructor(readonly code:string,readonly relation:Relation,readonly instance:SurfaceKey,readonly target?:SurfaceKey|string,readonly sourcePath?:string){
    super([code,relation,JSON.stringify(instance),target&&JSON.stringify(target),sourcePath].filter(Boolean).join(' '));
    this.name='BindingIssue';this.viewId=instance.viewId;
  }
}
export type PlacementEdges={logical?:HTMLElement;backing?:HTMLElement;style?:HTMLElement};
/** Explicit edges must resolve in the candidate, including detached staged hosts.
 * Ownership is decided here, not by the presence of a writer plan. */
export function placementEdges(candidates:Map<HTMLElement,ThemePlacement>,viewId:string,doc:Document,root?:HTMLElement,canvas?:HTMLElement){
  const edges=new Map<HTMLElement,PlacementEdges>(),ids=new Set<string>(),parts=new Map<HTMLElement,HTMLElement>();
  const key=(p:ThemePlacement):SurfaceKey=>({viewId,hostId:p.hostId,instanceId:p.instanceId});
  const intentOf=(host:HTMLElement)=>candidates.get(host)?.intent??readHostIntent(host);
  const contractOf=(host:HTMLElement)=>hostVisualContract(intentOf(host));
  const backingOf=(host:HTMLElement)=>candidates.get(host)?.backingContribution??readHostBacking(host,intentOf(host));
  const scopeOf=(host:HTMLElement)=>candidates.get(host)?.scope??contractOf(host).scope;
  const parentOf=(host:HTMLElement)=>candidates.get(host)?.physicalParent??host.parentElement;
  function nearest(el:HTMLElement|null|undefined,accept:(host:HTMLElement)=>boolean=()=>true){
    for(;el;el=parentOf(el))if(candidates.has(el)&&accept(el))return el;
  }
  /** A partial candidate set must not let an ancestor steal a part from a
   * still-mounted boundary that simply was not included in this update. */
  function partBoundary(part:HTMLElement){
    for(let el:HTMLElement|null|undefined=part;el;el=parentOf(el)){
      if(!(candidates.has(el)||el.hasAttribute('data-ui-host-intent')||el.hasAttribute('data-ui-host-backing')))continue;
      const c=contractOf(el);
      if(c.role!=='structure'||backingOf(el).kind!=='pass-through'||candidates.get(el)?.independent||el===root)return el;
    }
  }
  function partOwner(part:HTMLElement){return parts.get(part)??partBoundary(part);}
  for(const [host,p] of candidates){
    const k=key(p),id=JSON.stringify([k.viewId,k.hostId,k.instanceId]);
    if(ids.has(id))throw new BindingIssue('duplicate-control-instance','instance',k);
    ids.add(id);if(host.ownerDocument!==doc||p.viewId&&p.viewId!==viewId)throw new BindingIssue('control-foreign-view','instance',k,p.viewId);
    // Staged hosts declare their actual insertion point, not a virtual style
    // parent. Attached hosts cannot contradict the document they are in.
    const insertion=p.physicalParent;
    if(contractOf(host).kind==='portal'&&!host.parentElement&&!insertion)
      throw new BindingIssue('control-physical-parent-missing','styleParent',k,undefined,p.sourcePath);
    if(insertion&&(insertion.ownerDocument!==doc||host===insertion||host.contains(insertion)||host.parentElement!==null&&host.parentElement!==insertion))
      throw new BindingIssue('control-physical-parent-conflict','styleParent',k,insertion.id||insertion.tagName,p.sourcePath);
  }
  // A cycle in declared insertion points would hang physical traversal even
  // before ordinary relation-cycle validation. Refuse it at registration.
  const checkedPhysical=new Set<HTMLElement>();
  for(const host of candidates.keys()){
    const seen=new Set<HTMLElement>();
    for(let el:HTMLElement|null|undefined=host;el&&!checkedPhysical.has(el);el=parentOf(el)){
      if(seen.has(el))throw new BindingIssue('control-cycle','styleParent',key(candidates.get(host)!),key(candidates.get(host)!));
      seen.add(el);
    }
    for(const el of seen)checkedPhysical.add(el);
  }
  for(const [host,p] of candidates){
    const k=key(p);
    for(const part of p.parts??[]){
      if(part.ownerDocument!==doc||!host.contains(part)||partBoundary(part)!==host||parts.has(part))
        throw new BindingIssue('control-part-conflict','part',k,part.id||part.tagName,p.sourcePath);
      parts.set(part,host);
    }
  }
  const styleAssertions:{host:HTMLElement;asserted:HTMLElement;actual?:HTMLElement}[]=[];
  for(const [host,p] of candidates){
    const k=key(p);
    function explicit(target:HTMLElement|null|undefined,relation:Relation){
      if(target===undefined)return;
      const anchor=relation==='opener'&&target?target.closest<HTMLElement>('[data-next-ink]'):undefined;
      const named=relation==='opener'&&target?(parts.get(target)??(anchor?partOwner(anchor):undefined)):undefined;
      const owner=target&&(candidates.has(target)?target:named);
      if(!owner||owner.ownerDocument!==doc||!candidates.has(owner)||owner===root&&target!==root)
        throw new BindingIssue('control-parent-missing',relation,k,target?.id||target?.tagName||'lost',p.sourcePath);
      return owner;
    }
    const l=explicit(p.logicalParent,'themeParent'),o=explicit(p.opener,'opener'),b=explicit(p.backing,'backingParent'),s=explicit(p.styleParent,'styleParent');
    const independent=p.independent||intentOf(host)==='preview'||intentOf(host)==='selector-node';
    if(l&&o&&l!==o||independent&&(l||o))throw new BindingIssue('control-parent-conflict','themeParent',k,(l??o)?.id,p.sourcePath);
    const physical=nearest(parentOf(host));
    const actualStyle=host===root?undefined:nearest(parentOf(host),h=>h===root||scopeOf(h))??root;
    if(s&&s!==actualStyle)styleAssertions.push({host,asserted:s,actual:actualStyle});
    const actualBacking=nearest(parentOf(host),h=>h!==root&&backingOf(h).kind!=='pass-through');
    edges.set(host,{logical:host===root||independent?undefined:l??o??physical??root,
      backing:host===root||host===canvas?undefined:b&&b===root?canvas:b??actualBacking??canvas,
      style:host===root?undefined:s??actualStyle});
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
  // Preserve familiar cycle diagnostics, then verify even a non-cyclic
  // explicit style parent against the physical provider.
  for(const assertion of styleAssertions){
    const p=candidates.get(assertion.host)!;
    throw new BindingIssue('control-style-parent-conflict','styleParent',key(p),key(candidates.get(assertion.asserted)!),p.sourcePath);
  }
  // An explicit transparent wrapper can name an anchor but cannot manufacture
  // a background. Bypass only after validating the full declared graph.
  for(const edge of edges.values())while(edge.backing&&edge.backing!==canvas&&backingOf(edge.backing).kind==='pass-through')
    edge.backing=edges.get(edge.backing)?.backing;
  return {edges,nearest,partOwner};
}