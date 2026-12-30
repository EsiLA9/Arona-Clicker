import type { UIContext } from '../../runtime/context';
import {neoValue} from './neo-controls';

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


/** Keep exact author identity accessible without letting physical filenames and
 * long technical source signatures dominate ordinary document inspectors. */
export function neoDocumentSource(ctx:Pick<UIContext,'escapeHtml'>,
  spec:{source:string;version?:string;path?:string}):string {
  const e=ctx.escapeHtml;
  const long=spec.source.length>64;
  const visible=long?spec.source.slice(0,61)+'…':spec.source;
  return neoValue(ctx,'source','来源',visible,'reference')
    +(spec.version?neoValue(ctx,'version','版本',spec.version,'reference'):'')
    +(long||spec.path?'<details class="neo-document-source" data-editor-key="source-diagnostics"><summary>来源详情</summary>'
      +(long?'<p><span>完整来源</span><code>'+e(spec.source)+'</code></p>':'')
      +(spec.path?'<p><span>文件</span><code>'+e(spec.path)+'</code></p>':'')
      +'</details>':'');
}
