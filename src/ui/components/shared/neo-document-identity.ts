import type { UIContext } from '../../runtime/context';

/** Stable identity presentation independent of Story/World data ownership.
 * Only the domain decides whether the overview opens an editor. */
export function neoIdentityContent(ctx:Pick<UIContext,'escapeHtml'>,title:string,id:string,art=''){
  return '<strong>'+ctx.escapeHtml(title)+'</strong>'
    +(title===id?'':'<code>'+ctx.escapeHtml(id)+'</code>')+art;
}

export function neoIdentityOverview(ctx:Pick<UIContext,'escapeHtml'>,
  spec:{title:string;id:string;art?:string;className?:string;attributes?:string;button?:boolean}){
  const tag=spec.button?'button':'div';
  return '<'+tag+(spec.button?' type="button"':'')+' class="neo-document-identity'+(spec.className?' '+spec.className:'')+'"'
    +' data-editor-key="card-overview:'+ctx.escapeHtml(spec.id)+'" '+(spec.attributes??'')+'>'
    +neoIdentityContent(ctx,spec.title,spec.id,spec.art??'')+'</'+tag+'>';
}
