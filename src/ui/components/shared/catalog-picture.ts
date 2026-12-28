import type { UIContext } from '../../runtime/context';
import { renderBuiltinSvg, type BuiltinSvgPicture } from '../../../data-services/builtin-svg';
import { renderSelectedPicture } from './selected-picture';
import { builtinAssetForSource } from '../../../arona-clicker/content/builtin-pictures';

/** Product illustration fallback. All geometry and its selectable Pic share one source. */
export function renderCatalogPicture(ctx:UIContext,picture:BuiltinSvgPicture,attrs=''):string {
  const pics=ctx.game.pics;
  const pic=pics.defOf(picture.id),url=pics.urlOf(picture.id);
  if(!picture.tintable&&!pic?.tintable&&builtinAssetForSource(url)?.picture===picture)return renderBuiltinSvg(picture,attrs);
  return renderSelectedPicture(pic,url,attrs)||renderBuiltinSvg(picture,attrs);
}
