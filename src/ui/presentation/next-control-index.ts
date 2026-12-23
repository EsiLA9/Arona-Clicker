import type {ConsumerBinding as Binding,ThemePlacement as Placement} from './next-consumer-bindings';
import {controlKey} from './next-control-forest';

const same=(a:unknown,b:unknown)=>a===b||JSON.stringify(a)===JSON.stringify(b);
const sameParts=(a:Binding,b:Binding)=>a.parts.length===b.parts.length&&a.parts.every((p,i)=>p.target===b.parts[i].target&&p.kind===b.parts[i].kind);
const sourceIds=(b:Binding)=>Array.from(new Set([...b.colorSources.map(s=>'color:'+controlKey(s.owner)+':'+s.id.replace(/\/hosts(?:\/|\[)\d+\]?/g,'/hosts/@')),...b.policySources.map(s=>'policy:'+controlKey(s.owner)+':'+s.id.replace(/\/hosts(?:\/|\[)\d+\]?/g,'/hosts/@'))]));
const entity=(b:Binding)=>b.host.dataset.nextThemeKind&&b.host.dataset.nextThemeId?b.host.dataset.nextThemeKind+':'+b.host.dataset.nextThemeId:undefined;
const add=<K,V>(map:Map<K,Set<V>>,key:K,v:V)=>{let bucket=map.get(key);if(!bucket)map.set(key,bucket=new Set());bucket.add(v);};
const del=<K,V>(map:Map<K,Set<V>>,key:K,v:V)=>{const bucket=map.get(key);if(bucket){bucket.delete(v);if(!bucket.size)map.delete(key);}};
const cut=(a:Binding[]|undefined,b:Binding)=>{if(!a)return;const i=a.indexOf(b);if(i>=0)a.splice(i,1);};
export class ControlIndex {
  readonly byElement=new Map<Element,Binding>();
  readonly byKey=new Map<string,Binding>();
  readonly hosts=new Map<string,Set<Binding>>();
  readonly sources=new Map<string,Set<Binding>>();
  readonly resources=new Map<string,Set<Binding>>();
  readonly entities=new Map<string,Set<Binding>>();
  readonly entityMembers=new Map<HTMLElement,Set<Binding>>();
  private readonly indexedEntity=new WeakMap<Binding,string>();
  private index(b:Binding,put:boolean){
    const act=put?add:del;
    act(this.hosts,b.placement.hostId,b);if(b.placement.fallbackHostId&&b.placement.fallbackHostId!==b.placement.hostId)act(this.hosts,b.placement.fallbackHostId,b);if(b.declarationOwner)act(this.entityMembers,b.declarationOwner,b);
    const k=put?entity(b):this.indexedEntity.get(b);if(k){act(this.entities,k,b);if(put)this.indexedEntity.set(b,k);else this.indexedEntity.delete(b);}
    for(const s of sourceIds(b))act(this.sources,s,b);
    for(const pic of b.resources)act(this.resources,pic,b);
    if(put){this.byElement.set(b.host,b);this.byKey.set(controlKey(b.node.key),b);}
    else{this.byElement.delete(b.host);this.byKey.delete(controlKey(b.node.key));}
  }
  constructor(rows:Iterable<Binding>=[]){for(const b of rows)this.index(b,true);}
  /* An exact candidate includes unchanged ancestors for validation, not their siblings. A changed
     semantic output expands along the corresponding real edge, never the entire document. */
  prepare(changes:Map<HTMLElement,Placement>,retired:Set<HTMLElement>,forced:Set<HTMLElement>,
    solve:(ps:Placement[],external:(h:HTMLElement)=>boolean)=>Binding[]){
    const selected=new Map<HTMLElement,Placement>();let visits=0,sourceHits=0;
    const addHost=(h:HTMLElement|null|undefined)=>{
      if(!h||retired.has(h)||selected.has(h))return;
      const old=this.byElement.get(h),p=changes.get(h)??old?.placement;if(!p)return;
      selected.set(h,p);
      for(const a of [p.logicalParent,p.backing,p.styleParent,p.opener,p.physicalParent,h.parentElement]){
        for(let el=a;el;el=el.parentElement)if(!retired.has(el)&&(changes.has(el)||this.byElement.has(el))){addHost(el);break;}
      }
      for(const a of [old?.parent,old?.backing,old?.styleParent])addHost(a?.host);
    };
    for(const h of retired){const old=this.byElement.get(h);if(!old)continue;
      for(const b of [old.parent,old.backing,old.styleParent,...old.children,...old.backingChildren,...old.styleChildren])addHost(b?.host);
    }
    for(const h of changes.keys())addHost(h);
    const styleRestore=new Set<HTMLElement>(),roleScanned=new Set<HTMLElement>();
    let rows:Binding[]=[];
    for(;;){
      const size=selected.size;
      if(!size)break;
      rows=solve([...selected.values()],h=>{const b=this.byElement.get(h);return !!b&&(b.backingChildren.some(c=>!retired.has(c.host)&&!selected.has(c.host))||b.styleChildren.some(c=>!retired.has(c.host)&&!selected.has(c.host)));});
      visits+=rows.length;
      for(const b of rows){
        const old=this.byElement.get(b.host);if(!old)continue;
        // A newly authorized surface or provider can attract consumers which
        // previously bypassed it. Its old reverse backing/style lists alone
        // cannot describe those new edges. Rebind its actual registered subtree,
        // not unrelated siblings or a whole-view scan.
        if(!roleScanned.has(b.host)&&(old.node.capabilitiesId!==b.node.capabilitiesId||!same(old.placement.backingContribution,b.placement.backingContribution)||old.placement.scope!==b.placement.scope||!same(old.placement.fixedParts,b.placement.fixedParts))){
          roleScanned.add(b.host);
          for(const descendant of b.host.querySelectorAll<HTMLElement>('*'))if(this.byElement.has(descendant)||changes.has(descendant))addHost(descendant);
        }
        if(!same(old.exportedColors,b.exportedColors)||!same(old.exportedPolicies,b.exportedPolicies)||!same(old.node.groupRoot,b.node.groupRoot)){
          for(const s of new Set([...sourceIds(old),...sourceIds(b)])){
            if(!s.startsWith('color:'+controlKey(b.node.key)+':')&&!s.startsWith('policy:'+controlKey(b.node.key)+':'))continue;
            const users=this.sources.get(s);if(users){sourceHits+=users.size;for(const user of users)addHost(user.host);}
          }
          for(const child of old.children)if(child.node.themeParent)addHost(child.host);
        }
        if(!same(old.samples,b.samples)||!same(old.node.backingParent,b.node.backingParent))for(const child of old.backingChildren)addHost(child.host);
        if(!same(old.plan?.vars,b.plan?.vars)||old.ownership.mode!==b.ownership.mode||!same(old.node.styleParent,b.node.styleParent)){
          for(const child of old.styleChildren){addHost(child.host);styleRestore.add(child.host);}
        }
      }
      if(size===selected.size)break;
    }
    const removedOutputs=new Set<HTMLElement>();
    const writes=rows.filter((b):b is Binding&{plan:NonNullable<Binding['plan']>}=>{
      const old=this.byElement.get(b.host);
      if(!b.plan){if(old?.plan)removedOutputs.add(b.host);return false;}
      return !old?.plan||old.plan.fingerprint!==b.plan.fingerprint||!sameParts(old,b)||!same(b.node.styleParent,old.node.styleParent)||forced.has(b.host)||styleRestore.has(b.host);
    });
    const reused=new Map<HTMLElement,Binding>();
    for(const b of rows){const sameId=this.byKey.get(controlKey(b.node.key));if(sameId&&sameId.host!==b.host&&!retired.has(sameId.host)&&!changes.has(sameId.host))throw Error('duplicate-control-instance '+controlKey(b.node.key));}
    return {rows,writes,removedOutputs,visits,sourceHits,apply:()=>{
      for(const h of new Set([...retired,...rows.map(b=>b.host)])){
        const old=this.byElement.get(h);if(!old)continue;
        cut(old.parent?.children,old);cut(old.backing?.backingChildren,old);cut(old.styleParent?.styleChildren,old);
        this.index(old,false);if(!retired.has(h))reused.set(h,old);
      }
      for(const b of rows){
        const old=reused.get(b.host);
        const kept=old?Object.assign(old,b,{children:old.children,backingChildren:old.backingChildren,styleChildren:old.styleChildren})
          :{...b,children:[],backingChildren:[],styleChildren:[]};
        this.index(kept,true);
      }
      for(const b of rows){const kept=this.byElement.get(b.host)!;
        for(const [field,inverse] of [['parent','children'],['backing','backingChildren'],['styleParent','styleChildren']] as const){
          const parent=b[field]&&this.byElement.get(b[field]!.host);
          kept[field]=parent;parent?.[inverse].push(kept);
        }
      }
    }};
  }
}