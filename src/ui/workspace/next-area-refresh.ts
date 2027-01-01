import { areaPlayView } from './play-view';
import { syncAreaHud } from '../components/shared/next-game-hud';
import { renderNextContactRegions } from '../components/character/next-contacts-page';
import type { UIContext } from '../runtime/context';
import type { NextPageRefresh, NextPagePart } from './game-page-contracts';
import { renderNextAreaRegionsFromModel } from '../components/world/next-area-page';
import { buildNextAreaModel,type NextAreaModel } from '../components/world/next-area-model';
import { updateRegion,setText,setAttr } from './next-region-patch';
import { patchAreaSections,patchRightLedger,refreshRightFacts,patchLeftFacts,patchCenterFacts } from '../components/world/next-area-region-refresh';
import { patchContactRoster,refreshContactVariant } from '../components/character/next-contact-region-refresh';
import { compareNextPlayScenes } from './next-play-scene';
import {areaSpotReturnsToFlow} from './workspace-router';
import { characterFacts } from '../presentation/character-facts';
/** The classic chat owns its own updates; only mode/owner changes exchange the center subtree. */
export function refreshNextAreaPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextAreaModel {
  if(update.route.kind==='contacts'){
    const scene=update.scene,change=scene?compareNextPlayScenes(update.previousScene,scene):undefined;
    const modeChanged=root.dataset.nextAreaMode!=='contacts';
    if(!modeChanged&&!change?.sceneChanged&&update.targetVariantId){
      const target=refreshContactVariant(root,ctx,update,update.targetVariantId);
      if(target)return target;
    }
    const parts:NextPagePart[]=modeChanged?['left','center','right']:[...new Set<NextPagePart>([...(update.parts??['left','center','right']),...(change?.chatChanged||change?.selectionChanged?['left','center','right'] as const:[])])];
    // The existing chat refresh owns the live stream; exchange the pane only on owner/channel entry.
    const thread=root.querySelector<HTMLElement>('[data-next-contact-thread]');
    const owner=update.state.workspace?.type==='contacts'?update.state.workspace.conversationVariantId??'':'';
    const includeChat=modeChanged||update.includeChat===true||thread?.dataset.nextContactThread!==owner;
    if(!includeChat&&parts.includes('center'))parts.splice(parts.indexOf('center'),1);
    if(!includeChat&&owner){
      const title=root.querySelector('.next-contact-thread-title > strong');
      const facts=characterFacts(ctx.game,{kind:'variant',id:owner},'owned');
      if(facts)setText(title,facts.name);
    }
    const fragments=renderNextContactRegions(ctx,update.state,includeChat,parts);
    for(const part of parts){
      const region=root.querySelector<HTMLElement>('[data-next-area-'+part+']');
      if(part==='center'&&includeChat&&region){update.beforeRemove(region);region.innerHTML=fragments.center;update.bindRegion(region);}
      else updateRegion(region,fragments[part],update,patchContactRoster);
    }
    syncAreaHud(root,'contacts');
    setText(root.querySelector('[data-next-game-hud] h1'),'通讯录');
    setAttr(root,'data-next-area-mode','contacts');setAttr(root,'data-next-area-id',fragments.areaId);setAttr(root,'data-next-area-focus','');
    return fragments.model;
  }
  const areaId=ctx.view.currentAreaId??'',mode=update.route.kind==='area'?'area':'chat',focusId=update.state.nextAreaSpotId??update.state.nextAreaEnhancementId??'';
  const change=update.scene?compareNextPlayScenes(update.previousScene,update.scene):undefined;
  const changedArea=!!(change?.areaChanged||change?.presentationChanged)||root.dataset.nextAreaId!==areaId;
  const changedMode=change?.modeChanged??root.dataset.nextAreaMode!==mode;
  const changedFocus=change?.focusChanged??root.dataset.nextAreaFocus!==focusId;
  const parts:NextPagePart[]=changedArea?['left','center','right']:[...new Set<NextPagePart>([...(update.parts??['left','center','right']),...(changedMode||change?.chatChanged?['left','center','right'] as const:changedFocus?['center','right'] as const:[])])];
  const model=buildNextAreaModel(ctx,update.state,{parts:update.state.storyReplay?[]:parts});
  const title=model.area?.name??'当前区域';
  syncAreaHud(root,mode==='area'?focusId&&!areaSpotReturnsToFlow(update.state.workspaceNavigation)?'spot':'overview':undefined);
  setText(root.querySelector('[data-next-game-hud] h1'),title);
  const header=areaPlayView(ctx,model.area?.id,!!model.area?.utilityKnown).slots['center.header'];
  const headerNode=root.querySelector<HTMLElement>('[data-play-header-kind]');
  if(headerNode){if(headerNode.hidden!==(header.kind==='hidden'))headerNode.hidden=header.kind==='hidden';setAttr(headerNode,'data-play-header-kind',header.kind);}
  setText(root.querySelector('[data-next-area-chat-title]'),header.kind==='areaTitle'?header.title??title:'');
  // Navigation within one Area changes selection/gates, not the entire facility ledger.
  if(!update.state.storyReplay&&!change?.chatChanged&&!changedArea&&(update.factsOnly||changedMode||changedFocus)&&parts.includes('right')&&refreshRightFacts(root,ctx,model,update))parts.splice(parts.indexOf('right'),1);
  if(!update.state.storyReplay&&!change?.chatChanged&&update.factsOnly&&!changedArea&&!changedMode&&!changedFocus){
    if(parts.includes('left')&&patchLeftFacts(root,model,mode))parts.splice(parts.indexOf('left'),1);
    // A focused card's standard controls can have their own dynamic eligibility.
    // Its panel alone is reprojected if explicitly requested; not the entire Play tree.
    if(parts.includes('center')&&(mode==='chat'||patchCenterFacts(root,ctx,model,update)))parts.splice(parts.indexOf('center'),1);
  }
  const shouldChat=mode==='chat'&&(changedMode||change?.chatChanged||update.includeChat===true);
  if(mode==='chat'&&!shouldChat&&parts.includes('center'))parts.splice(parts.indexOf('center'),1);
  if(parts.length){
    const fragments=renderNextAreaRegionsFromModel(ctx,update.state,update.route,model,shouldChat,parts);
    for(const part of parts){
      const region=root.querySelector<HTMLElement>('[data-next-area-'+part+']');
      if(part==='center'&&shouldChat&&region){
        // A newly entered chat owns new markup and the original classic bindings.
        // A compatible tag/action name alone must not preserve an old context's listeners.
        const next=region.ownerDocument.createElement('template');next.innerHTML=fragments.center;
        update.beforeRemove(region);region.replaceChildren(next.content);update.bindRegion(region);
      }else updateRegion(region,fragments[part],update,part==='right'?patchRightLedger:patchAreaSections,changedArea);
    }
  }
  setAttr(root,'data-next-area-id',areaId);setAttr(root,'data-next-area-mode',mode);setAttr(root,'data-next-area-focus',focusId);
  return model;
}