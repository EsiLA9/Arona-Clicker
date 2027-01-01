import type { UIContext } from '../../runtime/context';
import { renderPlayResourceMeter } from './play-resource-meter';
import { renderTripCardFace } from '../map/field-trip-page';
import { safePictureUrl } from '../../../data-services/contracts/pic';

/** These are component input shapes, not author or game entity types.
 * Until a real roaming port exists, use only inside isolated preview. */
export interface PlayRouteModel {name:string;choices:readonly {id:string;label:string;known:boolean}[]}
export interface PlayCompanionModel {id:string;name:string;present:boolean}
export interface PlayConfrontationModel {
 id:string;title:string;opponent?:{name:string;known:boolean;silhouette?:string};
 ownMeter:{name:string;value:number;max:number;weights?:readonly number[]};
 otherMeter?:{name:string;value:number;max:number;weights?:readonly number[]};
 intent?:string;
}
export function renderPlayRoutes(ctx:UIContext,model:PlayRouteModel):string{
 const e=ctx.escapeHtml;
 return '<section class="next-area-places" data-play-preview-routes><h3>'+e(model.name)+'</h3>'+model.choices.filter(row=>row.known).map(row=>'<div class="next-area-place" data-play-preview-route="'+e(row.id)+'"><strong>'+e(row.label)+'</strong></div>').join('')+'</section>';
}
export function renderPlayCompanions(ctx:UIContext,rows:readonly PlayCompanionModel[],compact=false):string{
 return '<section class="next-area-places" data-play-preview-companions><h3>同行成员</h3>'+rows.map(row=>'<div class="next-area-place" data-play-preview-companion="'+ctx.escapeHtml(row.id)+'"><strong>'+ctx.escapeHtml(row.name)+'</strong>'+(!compact?'<small>'+ (row.present?'同行中':'暂离')+'</small>':'')+'</div>').join('')+(rows.length?'':'<p class="next-area-empty">暂无同行成员</p>')+'</section>';
}
export function renderPlayConfrontation(ctx:UIContext,model:PlayConfrontationModel,showIntent=true):string{
 const e=ctx.escapeHtml,own=model.ownMeter,other=model.otherMeter;
 return '<div data-play-preview-confrontation class="next-area-chat-title"><div><strong>'+e(model.title)+'</strong>'+renderPlayResourceMeter(e(own.name),own.value,own.max,'hp',own.weights)+'</div>'+
 (model.opponent?.known&&other?'<div><strong>'+e(model.opponent.name)+'</strong>'+renderPlayResourceMeter(e(other.name),other.value,other.max,'hp',other.weights)+(showIntent&&model.intent?'<small>'+e(model.intent)+'</small>':'')+'</div>':'<small>对方尚未公开</small>')+'</div>';
}
export function renderPlayPreviewCard(ctx:UIContext,title:string):string{
 return '<button type="button" data-play-preview-card class="trip-card" aria-expanded="false">'+renderTripCardFace(ctx,{name:title,kind:'normal',cost:0,gain:0,description:'只读卡面示例',source:'预览',effectText:'示例'},'对方')+'</button>';
}
/** Inert art layer: stale asynchronous image decode never paints a successor. */
export class PlaySilhouette {
 private epoch=0;
 private key?:string;
 constructor(private readonly host:HTMLElement){}
 async show(model:PlayConfrontationModel|undefined){
  const src=model?.opponent?.known?model.opponent.silhouette:undefined;
  const key=src?JSON.stringify([model?.id,src]):undefined;
  if(key===this.key)return;
  this.key=key;const epoch=++this.epoch;this.host.replaceChildren();
  if(!safePictureUrl(src))return;
  const image=this.host.ownerDocument.createElement('img');
  image.alt='';image.src=src!;try{await image.decode()}catch{return}
  if(epoch!==this.epoch||!this.host.isConnected)return;
  this.host.replaceChildren(image);
 }
 dispose(){this.epoch++;this.key=undefined;this.host.replaceChildren()}
}
