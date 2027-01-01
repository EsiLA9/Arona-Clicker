import { resolvePlayView,type EffectivePlayView } from '../../data-services/registry/play-view';
import type { UIContext } from '../runtime/context-contracts';
/** Only a disclosed target in its own world contributes Area declarations. */
export function areaPlayView(ctx:UIContext,areaId:string|undefined,known:boolean):EffectivePlayView{
 const area=areaId&&known?ctx.game.registry.areas.get(areaId):undefined;
 const init=ctx.game.registry.inits.get(area?.initId??ctx.view.activeInit??'');
 return resolvePlayView([{owner:'init:'+(init?.id??''),declaration:init?.playPresentation},{owner:'area:'+(area?.id??''),declaration:area?.playPresentation}],ctx.game.registry.views??new Map());
}
