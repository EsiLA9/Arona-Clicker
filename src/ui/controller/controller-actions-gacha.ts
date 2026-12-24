import type { UISurfaceToken } from '../update/ui-surface';
import type { NextGachaPageState } from '../workspace/page-local-state';
import type { CommerceLabels } from './commerce-feedback';
import type { GachaOfferPort } from './controller-gacha-feedback';

export interface GachaActionPort extends GachaOfferPort {
  readonly root:HTMLElement;
  currentVisit():NextGachaPageState|undefined;
  surface():UISurfaceToken;
  isCurrent(surface:UISurfaceToken):boolean;
  mounted():boolean;
  modalOpen():boolean;
  leave():void;
  render():void;
  labels():CommerceLabels;
  worldProgressId():string|null;
}
import { installNextGachaOffers,nextGachaShownOffer,knownGachaVisit } from '../components/character/next-gacha-page';
import { submitGachaOffer } from './controller-gacha-feedback';
export function bindNextGachaActions(ctrl:GachaActionPort,root:HTMLElement):()=>void{
  const state=ctrl.currentVisit();if(!state)return ()=>{};
  const life=new AbortController(),surface=ctrl.surface();
  const current=()=>root.isConnected&&ctrl.root.contains(root)&&ctrl.currentVisit()===state&&ctrl.mounted()&&ctrl.isCurrent(surface);
  installNextGachaOffers(root,state);
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
    if(!button||!root.contains(button)||!current()||button.disabled||ctrl.modalOpen()||state.busy)return;
    if(button.hasAttribute('data-next-gacha-leave')){ctrl.leave();return;}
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
    const world=ctrl.worldProgressId();
    state.busy=true;button.disabled=true;
    try{
      const submission=submitGachaOffer(ctrl,ctrl.labels(),offer,current);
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

export interface CommerceEntryPort {
  openGacha():void;
  openSpotGacha(spotId:string,button:HTMLElement):void;
  openSpotShop(spotId:string):void;
  bindLegacyPulls(buttons:NodeListOf<HTMLButtonElement>):void;
}
export function bindCommerceEntries(ctrl:CommerceEntryPort,scope:ParentNode):void {
  // Gacha 入口
  scope.querySelector('#open-gacha')?.addEventListener('click', () => ctrl.openGacha());
  scope.querySelectorAll<HTMLButtonElement>('[data-open-spot-gacha]').forEach(button => {
    button.addEventListener('click', () => ctrl.openSpotGacha(button.dataset.openSpotGacha!,button));
  });
  scope.querySelectorAll<HTMLButtonElement>('[data-open-spot-shop]').forEach(button => {
    button.addEventListener('click', () => ctrl.openSpotShop(button.dataset.openSpotShop!));
  });
  // 抽取按钮在 body 级弹窗内，由 openGachaModal 打开时单独绑定（bindGachaButtons）
  ctrl.bindLegacyPulls(scope.querySelectorAll('[data-gacha]'));
}
