import type { UIController } from './controller';
import { createUIContext } from '../runtime/context';
import { installNextGachaOffers,nextGachaShownOffer,knownGachaVisit } from '../components/character/next-gacha-page';
import { submitGachaOffer } from './controller-gacha-feedback';
export function bindNextGachaActions(ctrl:UIController,root:HTMLElement):()=>void{
  const state=ctrl.panelState.nextGacha;if(!state)return ()=>{};
  const life=new AbortController(),surface=ctrl.getCurrentSurfaceToken();
  const current=()=>root.isConnected&&ctrl.root.contains(root)&&ctrl.panelState.nextGacha===state&&ctrl.isNextPageMounted('gacha')&&ctrl.isSurfaceCurrent(surface,false);
  installNextGachaOffers(root,state);
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
    if(!button||!root.contains(button)||!current()||button.disabled||ctrl.modal.isOpen()||state.busy)return;
    if(button.hasAttribute('data-next-gacha-leave')){ctrl.returnFromNextGacha();return;}
    const scope=button.dataset.nextGachaScope;
    if(state.spotId&&(scope==='own'||scope==='global')){
      if(state.scope!==scope){state.scope=scope;ctrl.render();}
      return;
    }
    const pool=button.dataset.nextGachaPool;
    if(pool){if(state.poolId!==pool){state.poolId=pool;ctrl.render();}return;}
    if(!button.hasAttribute('data-next-gacha-pull')||state.uncertain||event.detail>1)return;
    const offer=nextGachaShownOffer(button);
    if(offer?.status!=='ready')return;
    const intent=offer.terms.intent;
    if(intent.poolId!==state.poolId||intent.count!==Number(button.dataset.nextGachaPull)||
      (state.spotId?intent.via.kind!=='spot'||intent.via.spotId!==state.spotId||intent.via.tab!==state.scope:intent.via.kind!=='general'))return;
    const world=ctrl.game.state.worldProgressId??null;
    state.busy=true;button.disabled=true;
    try{
      const submission=submitGachaOffer(ctrl,createUIContext(ctrl.game),offer,current);
      if(!submission||!current())return;
      const {outcome,message}=submission;
      if(outcome.status==='indeterminate')state.uncertain=true;
      const batch=outcome.status==='committed'&&!outcome.replayed?outcome.result:
        outcome.status==='indeterminate'?outcome.knownPrefix:undefined;
      if(batch&&outcome.status!=='rejected'){
        const status=outcome.status==='indeterminate'?'indeterminate':batch.stop?'stopped':'committed';
        const visit=knownGachaVisit(batch,status,outcome.operationId,world,message);
        if(!state.recent.some(row=>row.id===visit.id))state.recent=[visit,...state.recent].slice(0,5);
      }
    }finally{state.busy=false;if(current())ctrl.render();}
  },{signal:life.signal});
  return ()=>life.abort();
}