import { hostIntentAttributes } from '../../presentation/host-visual-intent';
import type { ThemeDef } from '../../../engine/types/theme';
import type { PicQueryPort } from '../../../arona-clicker/contracts/presentation/pic-query';
import type { ViewFormatting } from '../../presentation/view-format';

export interface CardPictureContext extends Pick<ViewFormatting,'escapeHtml'> {
  game: { readonly pics: Pick<PicQueryPort,'urlOf'> };
}
import { safeImageUrl } from '../../presentation/next-surfaces';

export interface CardPicture { readonly attributes:string; readonly html:string; }
const none:CardPicture=Object.freeze({attributes:hostIntentAttributes('card'),html:''});

/** The production-card template itself knows how to draw a single centered,
 * cover-fitted picture. Its source is the already-supported authored picture
 * layer, not CSS. If this template cannot implement a declaration, it does not
 * register a picture provider; a requested takeover must then be rejected.
 * Enabled layers, host opacity and layer opacity are respected exactly. */
export function cardPicture(ctx:CardPictureContext,theme:ThemeDef|undefined):CardPicture {
  const card=theme?.presentation?.hosts?.find(h=>h.id==='card');
  if(!card||card.shape==='rounded-parallelogram'||(card.skewXDeg??0)!==0||
     Object.values(card.states??{}).some(s=>s?.layers||s?.layerOrder))return none;
  const layers=card.layers?.filter(layer=>layer.enabled!==false)??[];
  if(layers.length!==1)return none;
  const pic=layers[0];
  if(pic.kind!=='image'||(pic.position&&!['center','center center','50% 50%'].includes(pic.position))||
     (pic.size&&pic.size!=='cover')||(pic.repeat&&pic.repeat!=='no-repeat')||
     (pic.blendMode&&pic.blendMode!=='normal')||(pic.attachment&&pic.attachment!=='scroll')||
     (pic.rotation??0)!==0||(pic.scale??1)!==1)return none;
  const url=ctx.game.pics.urlOf(pic.value);
  if(!safeImageUrl(url))return none;
  const factors=[card.opacity??1,pic.opacity??1];
  if(factors.some(x=>!Number.isFinite(x)||x<0||x>1))return none;
  const opacity=factors[0]*factors[1];
  return {attributes:`${hostIntentAttributes('image-card')} data-next-background-provider="image" data-next-background-pic="${ctx.escapeHtml(pic.value)}" data-next-background-opacity="${opacity}"`,
    html:`<span data-next-card-picture aria-hidden="true" style="opacity:${opacity}"><img alt="" draggable="false" loading="lazy" src="${ctx.escapeHtml(url)}"></span>`};
}
