import type {UIContext} from '../../runtime/context';

/** Presentation of a resolved author relation; the caller owns its address and click behavior. */
export function neoRelationCard(ctx:Pick<UIContext,'escapeHtml'>,attributes:string,content:string|undefined,detail='',ready=true){
  return '<button class="neo-relation-target nv-card'+(ready?'':' nv-missing')+'" '+attributes+'>'+ (content??'')+
    (detail?'<small>'+ctx.escapeHtml(detail)+'</small>':'')+'</button>';
}
export function neoRelationRow(content:string){
  return '<div class="neo-relation-row">'+content+'</div>';
}
