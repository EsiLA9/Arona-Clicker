import type { UIContext } from '../runtime/context';

export function renderEditorReferencePeek(ctx: UIContext, key: string, content?: string): string {
  return `<details class="editor-reference-peek" data-editor-key="peek:${ctx.escapeHtml(key)}">
    <summary class="mini-action"${content === undefined ? ' data-editor-peek-lazy' : ''}>看一眼</summary>
    <div class="editor-reference-peek__card" data-editor-peek-card>${content ?? ''}</div>
  </details>`;
}

export function renderEditorReferenceSummary(ctx: UIContext, target: {
  name: string; id: string; source: string; description?: string; context?: string;
}, openButton: string): string {
  const e = ctx.escapeHtml;
  const description = target.description?.trim();
  return `<p><strong>${e(target.name || target.id)}</strong> <small>只读</small></p>
    <code>${e(target.id)}</code><p>${e(target.source)}${target.context ? ' · ' + e(target.context) : ''}</p>
    ${description ? `<p>${e(description.length > 160 ? description.slice(0, 160) + '…' : description)}</p>` : ''}
    ${openButton}`;
}
