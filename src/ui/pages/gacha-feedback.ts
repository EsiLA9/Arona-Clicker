import type { GachaQuote } from '../../arona-clicker/contracts/economy/gacha-query';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ToastLevel } from '../components/shared/toast';
import type { ChatEntry } from '../flow/flow-entry';
import type { CommerceLabels } from '../controller/commerce-feedback';

export interface GachaOfferPort {
  pull: GameCommands['pullGacha'];
  variantName(variantId: string): string | undefined;
  toast(text:string, level?:ToastLevel):void;
  pushChat(entry: Omit<ChatEntry,'id'|'timestamp'>):void;
}
import { escapeHtml } from '../runtime/context';
import { actualCharges,commerceRejected,commerceReason,commerceUnknown } from '../controller/commerce-feedback';

/** One actual accepted quote → command → receipt feedback, shared by both pages. */
export function submitGachaOffer(ctrl:GachaOfferPort,ctx:CommerceLabels,offer:Extract<GachaQuote,{status:'ready'}>,current:()=>boolean){
  if(!current())return;
  const outcome=ctrl.pull({accepted:offer.terms});
  const show=current();
  if(outcome.status==='rejected'){
    const message=commerceRejected(ctx,'抽取',outcome.reason,outcome.detail?.quote.payment);
    if(show)ctrl.toast(escapeHtml(message),'error');return {outcome,message};
  }
  if(outcome.status==='committed'&&outcome.replayed)return {outcome,message:''};
  const summary=outcome.status==='committed'?outcome.result:outcome.knownPrefix;
  for(const r of show?summary?.results??[]:[]){
    const v=ctrl.variantName(r.variantId);
    const member=r.duplicate?'招募重复 · '+(v??r.variantId)+' → 碎片 +'+r.shards:'招募成功 · '+(v??r.variantId)+' 加入通讯录！';
    const bonuses=Object.entries(r.bonusResources).filter(([,amount])=>amount!==0).map(([resource,amount])=>ctx.nameOf('resource',resource)+' '+(amount>0?'+':'')+amount);
    ctrl.pushChat({kind:'reward',text:member+(bonuses.length?' · '+bonuses.join('、'):'')});
  }
  const spent=actualCharges(ctx,summary?.results.flatMap(pull=>pull.ledger.map(row=>({account:row.account,debit:row.charged})))??[]);
  const countLabel='已确认 '+(summary?.completed??0)+'/'+(summary?.requested??offer.terms.intent.count)+' 抽 · 实付 '+spent;
  const stop=summary?.stop;
  const message=outcome.status==='indeterminate'?countLabel+' · '+commerceUnknown(outcome):
    stop?countLabel+' · 第 '+stop.at+' 抽停止：'+commerceReason(stop.reason):
      countLabel+(outcome.notificationWarnings.length?' · 部分表现未送达，招募已入账':'');
  if(show)ctrl.toast(escapeHtml(message),outcome.status==='indeterminate'||stop?'info':'success');return {outcome,message};
}