import type { UIContext } from '../runtime/context';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';

export interface BoundColumn { id:string;root:HTMLElement }
export interface RegionRefreshPort {
  columns():BoundColumn[];
  context():UIContext;
  rebuild(entries:BoundColumn[],context:UIContext):boolean;
  rebuildOne(id:string,context:UIContext):boolean;
  repaint(key:string,id:string):boolean;
}
export interface RegionDefinition {
  binding:string|null|undefined;
  marker:string;
  key(node:HTMLElement):string|undefined;
  expected(context:UIContext):string[];
  ordered?:boolean;
}

/** Reconcile only mounted columns, with the same stale-binding and changed-membership fallbacks. */
export function refreshBoundRegion(port:RegionRefreshPort,definition:RegionDefinition):boolean {
  const columns=port.columns();
  if(!columns.length)return false;
  const context=port.context();
  const stale=columns.filter(({root})=>root.dataset.columnBinding!==definition.binding);
  if(stale.length&&!port.rebuild(stale,context))return false;
  const live=columns.filter(({root})=>root.dataset.columnBinding===definition.binding);
  const expected=definition.expected(context);
  for(const {id,root} of live){
    const actual=[...root.querySelectorAll<HTMLElement>(definition.marker)].map(definition.key).filter((id):id is string=>Boolean(id));
    if(definition.ordered)actual.sort();
    if(expected.length!==actual.length||expected.some((key,index)=>definition.ordered?key!==actual[index]:!actual.includes(key))){
      if(!port.rebuildOne(id,context))return false;
      continue;
    }
    for(const key of expected)if(!port.repaint(key,id))return false;
  }
  return true;
}

/** Repaint exact matching rendered entity rows, preserving focus and rebinding only the replaced DOM. */
export function repaintRegionRows(options:{
  roots:HTMLElement[];fallbackRoot:HTMLElement;selector:string;key(node:HTMLElement):string|undefined;id:string;
  markup():string;matches(current:HTMLElement,html:string):boolean;
  beforeReplace(node:HTMLElement):void;bind(node:HTMLElement):boolean;after():void;
}):boolean{
  const rows=options.roots.flatMap(root=>[...root.querySelectorAll<HTMLElement>(options.selector)]).filter(node=>options.key(node)===options.id);
  if(!rows.length)return false;
  const html=options.markup();if(!html)return false;
  for(const current of rows){
    if(options.matches(current,html))continue;
    const root=current.closest<HTMLElement>('[data-column-instance]')??options.fallbackRoot;
    const focus=captureFocusWithin(current);
    options.beforeReplace(current);current.outerHTML=html;
    const next=[...root.querySelectorAll<HTMLElement>(options.selector)].find(node=>options.key(node)===options.id);
    if(next&&options.bind(next))restoreFocusWithin(next,focus);
  }
  options.after();
  return true;
}
