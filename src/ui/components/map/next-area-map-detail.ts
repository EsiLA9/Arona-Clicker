import type { UIContext } from '../../runtime/context';
import type { AreaMapSession } from '../../workspace/area-map-session';
import { renderAreaMapDetail } from './area-map-workspace';
import { areaArt } from '../world/next-area-page';
import { buildNextVisualStacks,type NextVisualStack } from '../world/next-visual-layers';
import { resolveEntityPresentation } from '../presentation/entity-presentation';
import { getSpotReveal } from '../tooltip/tooltip';

/** The map's public node projection is the authority for a remote preview.
 * Never substitute the raw target definition when its public action is null. */
function target(ctx:UIContext,s:AreaMapSession){
  const node=s.view.nodes.find(row=>row.id===s.selectedNodeId);
  const f=node?.functionCount===1?node.functionalities[0]:undefined;
  if(f?.action.kind!=='attemptAreaTravel'||!node?.nameKnown||!node.utilityKnown)return;
  const id=f.action.areaId,info=ctx.game.areaMap.getAreaInfo(id);
  if(!info.existenceKnown||!info.nameKnown||!info.utilityKnown)return;
  const area=ctx.game.world.areas.get(id);
  if(!area||area.initId!==ctx.view.activeInit)return;
  const display=resolveEntityPresentation(ctx,'area',id);
  return {id,area,display};
}
export function nextAreaMapTargetSources(ctx:UIContext,s:AreaMapSession):NextVisualStack[]{
  const t=target(ctx,s);
  if(!t)return [];
  return buildNextVisualStacks(ctx,{kind:'area',id:t.id},t.display?t.display.theme:t.area.theme,'default',t.area.coverPicId)
    .filter(stack=>stack.part==='area-panorama').map(stack=>({...stack,part:'map-target-cover'}));
}
export function renderNextAreaMapDetail(ctx:UIContext,s:AreaMapSession):string{
  const t=target(ctx,s),e=ctx.escapeHtml;
  const summary=renderAreaMapDetail(ctx,s);
  if(!t)return summary;
  // Show only disclosed names. Remote purchase or production cannot be inferred.
  const seen=ctx.game.world.spotsOfArea(t.id).flatMap(id=>{
    const spot=ctx.game.world.spots.get(id);
    if(!spot||spot.areaId!==t.id||!getSpotReveal(ctx,spot).nameKnown)return [];
    return [resolveEntityPresentation(ctx,'spot',id)?.name??spot.name];
  });
  return '<article class="next-map-target" data-ui-key="map-target:'+e(t.id)+'" data-next-map-target="'+e(t.id)+'" data-next-motion-piece="map-target:'+e(t.id)+'">'
    +'<div class="next-map-target-art">'+areaArt(ctx,t.id,'map-target-cover')+'</div>'
    +'<div class="next-map-target-copy">'+summary
    +(seen.length?'<section class="next-map-target-services"><h3>可见设施</h3>'+seen.map(name=>'<span>'+e(name)+'</span>').join('')+'</section>':'')
    +'</div></article>';
}