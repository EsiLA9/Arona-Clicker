import type {UIContext} from '../../runtime/context';

export function renderAreaDetailHeader(ctx:UIContext,detail:{art:string;label:string;name:string;status:string;description?:string;badge?:string}):string{
  const e=ctx.escapeHtml;
  return `<header class="next-area-inspector-head">${detail.art}
    <div class="next-area-detail-heading"><small>${e(detail.label)}</small>
      <div class="next-area-detail-name"><h2>${e(detail.name)}</h2>${detail.badge?`<b>${e(detail.badge)}</b>`:''}</div>
      <span class="next-area-detail-status">${e(detail.status)}</span>
      ${detail.description?`<p>${e(detail.description)}</p>`:''}
    </div>
  </header>`;
}
export function detailMetric(ctx:UIContext,label:string,value:string,foot?:string):string{
  const e=ctx.escapeHtml;
  return `<div class="next-area-detail-metric"><small>${e(label)}</small><strong>${e(value)}</strong>${foot?`<span>${e(foot)}</span>`:''}</div>`;
}
