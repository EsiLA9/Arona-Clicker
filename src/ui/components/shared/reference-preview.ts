import type { UIContext } from '../../runtime/context';

// Fallback for a resolved textual entity or an unavailable reference; hosts own navigation.
export function renderReferenceLabel(ctx:Pick<UIContext,'escapeHtml'>,id:string,label:string):string {
  return `<span class="nv-reference-text"><strong>${ctx.escapeHtml(label)}</strong><code>${ctx.escapeHtml(id)}</code></span>`;
}
