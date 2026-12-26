import type { UIContext } from '../../runtime/context';
import type { NextAreaModel } from '../world/next-area-model';
import { characterFacts } from '../../presentation/character-facts';
import { nextContactBlocked,renderNextContactRow,renderNextContactSummary } from './next-contacts-page';
import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import { patchUnit,patchChild,sameSlots,setText,setAttr } from '../../workspace/next-region-patch';

/** A Variant keeps its row even if the illustration or rarity changes. */
function patchContactRow(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):HTMLElement{
  if(!current.matches('[data-select-variant]')||current.dataset.selectVariant!==next.dataset.selectVariant)return patchUnit(current,next,update);
  if(!sameSlots(current,next))patchChild(current,next,'.next-contact-avatar',update);
  setAttr(current,'data-contact-rarity',next.dataset.contactRarity??'');
  return patchUnit(current,next,update);
}

export function patchContactRoster(current:HTMLElement,next:HTMLElement,update:NextPageRefresh):boolean{
  const old=current.querySelector<HTMLElement>('[data-next-contacts-roster]'),fresh=next.querySelector<HTMLElement>('[data-next-contacts-roster]');
  if(!old||!fresh)return false;
  patchChild(current,next,'.next-contact-hero',update);
  patchChild(current,next,'[data-next-contact-blocked]',update);
  patchChild(current,next,'[data-next-contact-themes]',update);
  const sync=(dest:HTMLElement,source:HTMLElement,group=false)=>{
    const prior=new Map([...dest.children].map(n=>[(n as HTMLElement).dataset.uiKey,n as HTMLElement]));
    for(const [i,item] of ([...source.children] as HTMLElement[]).entries()){
      const key=item.dataset.uiKey,existing=prior.get(key);prior.delete(key);
      let live=item;
      if(existing){
        const rows=group?existing.querySelector<HTMLElement>('[data-next-contact-rows]'):null;
        const nextRows=group?item.querySelector<HTMLElement>('[data-next-contact-rows]'):null;
        if(rows&&nextRows){sync(rows,nextRows);live=existing;}
        else live=patchContactRow(existing,item,update);
      }else {dest.append(item);update.bindRegion(item);}
      if(dest.children[i]!==live)dest.insertBefore(live,dest.children[i]??null);
    }
    for(const item of prior.values()){update.beforeRemove(item);item.remove();}
  };
  sync(old,fresh,true);return true;
}

/** One known row, with grouping/order checked against the same owned roster fields
 * used by contactGroups. Missing or changed membership uses the normal projection. */
export function refreshContactVariant(root:HTMLElement,ctx:UIContext,update:NextPageRefresh,id:string):NextAreaModel|undefined{
  const workspace=update.state.workspace;
  if(workspace?.type!=='contacts')return;
  const selected=workspace.selectedVariantId,owner=workspace.conversationVariantId;
  const roster=root.querySelector<HTMLElement>('[data-next-contacts-roster]');
  const row=roster?.querySelector<HTMLElement>('[data-select-variant="'+CSS.escape(id)+'"]');
  const variant=ctx.game.rosterSystem.getVariant(id);
  const entry=ctx.game.rosterSystem.getOwned(ctx.game.state,id);
  const facts=variant&&entry?characterFacts(ctx.game,{kind:'variant',id},'owned'):undefined;
  const blocked=nextContactBlocked(ctx,update.state);
  // A changed interaction gate affects every row; do not reuse stale buttons.
  const gate=root.querySelector('[data-next-contact-blocked]');
  if(!gate||gate.textContent!==blocked||!roster)return;
  if(!row&&!facts&&id!==selected&&id!==owner)
    return {sources:[],visualVariantId:id,overviewAllowed:!blocked,destinations:[],spots:[],stories:[]};
  if(!variant||!entry||!facts||!row||row.dataset.contactRarity!==variant.rarity
    ||row.closest<HTMLElement>('.next-contact-group')?.dataset.uiKey!=='school:'+variant.school)return;
  const summary=id===selected?root.querySelector<HTMLElement>('[data-next-contact-summary]'):undefined;
  const title=id===owner?root.querySelector<HTMLElement>('.next-contact-thread-title > strong'):undefined;
  if(id===selected&&summary?.dataset.nextContactSummary!==id||id===owner&&!title)return;
  const model:NextAreaModel={sources:[],visualVariantId:id,overviewAllowed:!blocked,destinations:[],spots:[],stories:[]};
  const template=root.ownerDocument.createElement('template');
  template.innerHTML=renderNextContactRow(ctx,update.state,variant,entry,facts,blocked,model.sources);
  patchContactRow(row,template.content.firstElementChild as HTMLElement,update);
  if(summary){
    template.innerHTML=renderNextContactSummary(ctx,id,facts,blocked,model.sources);
    patchUnit(summary,template.content.firstElementChild as HTMLElement,update);
  }
  // The live conversation owns the stream; only its title depends on this Variant.
  if(title)setText(title,facts.name);
  return model;
}