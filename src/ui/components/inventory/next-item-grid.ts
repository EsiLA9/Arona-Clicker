import {itemCrate} from '../../../arona-clicker/content/other-pics';
import {renderCatalogPicture} from '../shared/catalog-picture';
import type { UIContext } from '../../runtime/context';
import type { ItemDef } from '../../../data-services/contracts/item';
import { isDirectUrl,isPicRef } from '../../../data-services/contracts/pic';
import { buildNextItemIconStack } from '../world/next-visual-layers';



/** Reusable artwork slot, not an inventory or shop policy. A missing asset
 * cannot expose an undeclared source; text/symbol icons remain ordinary UI. */
export function renderNextItemArt(ctx:UIContext,item:ItemDef|undefined,part:string):string {
  const e=ctx.escapeHtml,icon=item?.icon;
  const stack=item&&buildNextItemIconStack(ctx,item.id,part);
  const symbol=icon&&!isDirectUrl(icon)&&!isPicRef(icon)&&icon.length<16?e(icon):renderCatalogPicture(ctx,itemCrate,'class="next-item-fallback-art" aria-hidden="true"');
  return '<span class="next-item-art next-area-image-slot"'+(stack?' data-next-image-part="'+e(part)+'" data-next-image-entity="item:'+e(item!.id)+'" data-next-image-fallback="item"':'')+'><span data-next-image-placeholder>'+symbol+'</span></span>';
}

export interface NextItemTile {
  key:string; name:string; rarity?:ItemDef['rarity']|null; quantity:string;
  art:string; selected:boolean; pieceId:string; meta?:string;
  /** Trusted caller markup for the existing action and outer ownership. */
  actionAttrs:string; ownerAttrs?:string; draggable?:boolean;
}
export function renderNextItemTile(ctx:UIContext,tile:NextItemTile):string {
  const e=ctx.escapeHtml;
  return '<article class="next-item-tile'+(tile.selected?' is-selected':'')+(tile.meta?' has-meta':'')+'" data-ui-key="'+e(tile.key)+'" data-next-motion-piece="'+e(tile.pieceId)+'" data-item-rarity="'+e(tile.rarity??'unknown')+'"'+(tile.ownerAttrs?' '+tile.ownerAttrs:'')+(tile.draggable?' draggable="true"':'')+'><button type="button" class="next-item-select" '+tile.actionAttrs+' aria-label="'+e(tile.name)+'" aria-pressed="'+tile.selected+'">'+tile.art+(tile.quantity?'<small class="next-item-quantity" data-next-item-quantity>'+e(tile.quantity)+'</small>':'')+'<span class="next-item-name">'+e(tile.name)+'</span>'+(tile.meta?'<small class="next-item-meta">'+e(tile.meta)+'</small>':'')+'</button></article>';
}