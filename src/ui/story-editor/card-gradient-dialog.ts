import { neoLine } from '../components/shared/neo-controls';
import type { StoryCardGradient } from '../../data-services/contracts/story-card-gradient';
import type { ModalManager } from '../interaction/modal';
import type { UIContext } from '../runtime/context';
import type { EditorEntryIconType } from '../components/shared/editor-entity-icon';
import type { StoryEditorTarget } from './model';
import { openEditorDialog } from '../components/shared/editor-dialog';
import { renderStoryCardOverview, storyCardPickerColors, storyCardStyle } from './target-view';

export function openStoryCardGradientDialog(modal: ModalManager, ctx: UIContext, trigger: HTMLElement, target: StoryEditorTarget,
  name: string, original: StoryCardGradient | undefined, entryType: EditorEntryIconType | undefined, onPreview: (gradient?: StoryCardGradient) => void,
  onApply: (gradient?: StoryCardGradient) => boolean, onClose: () => void): HTMLElement {
  const { kind, id } = target;
  const initial = storyCardPickerColors(kind, id, original);
  let pending = original;
  let applied = false;
  const colorField = (key: 'start' | 'end', label: string) => neoLine(ctx, key, label, 'edit',
    `<input type="color" aria-label="${label}取色" name="${key}" value="${initial[key]}">
     <input aria-label="${label}色值" data-hex="${key}" value="${initial[key]}" maxlength="7" autocomplete="off" spellcheck="false">`, undefined, true);
  const panel = openEditorDialog(modal, {
    title: '编辑卡片渐变',
    panelClass: 'story-id-dialog story-gradient-dialog',
    overlayScrollbar: true,
    body: `<div class="story-gradient-layout">
      <div class="neo-story-swatch">${renderStoryCardOverview(ctx, kind, id, name, original, false, entryType)}</div>
      <div class="neo-fields">${colorField('start', '起始色')}${colorField('end', '结束色')}</div>
      </div>
      <p class="editor-author-error" data-card-gradient-error role="status" hidden></p>`,
    footer: '<button type="button" class="modal-close">取消</button><button type="button" class="mini-action" data-modal-action="reset">恢复自动配色</button><button type="button" class="primary-button" data-modal-action="apply">确认更改</button>',
    onClose: () => { onPreview(applied ? pending : original); onClose(); },
    onAction: action => {
      if (action === 'reset') {
        const defaults = storyCardPickerColors(kind, id);
        start.value = defaults.start;
        end.value = defaults.end;
        for (const input of [start, end]) hex(input).value = input.value;
        pending = undefined;
        preview();
      }
      if (action === 'apply') {
        if (!valid()) return;
        if (!onApply(pending)) {
          const error = panel.querySelector<HTMLElement>('[data-card-gradient-error]')!;
          error.textContent = '当前内容或数据包编辑状态已变化，无法应用。';
          error.hidden = false;
          return;
        }
        applied = true;
        modal.close();
      }
    },
  }, trigger);
  const start = panel.querySelector<HTMLInputElement>('[name="start"]')!;
  const end = panel.querySelector<HTMLInputElement>('[name="end"]')!;
  const card = panel.querySelector<HTMLElement>('.story-editor-card-overview')!;
  const hex = (input: HTMLInputElement) => panel.querySelector<HTMLInputElement>(`[data-hex="${input.name}"]`)!;
  function valid() {
    const error = panel.querySelector<HTMLElement>('[data-card-gradient-error]')!;
    const ok = [start, end].every(input => /^#[0-9a-f]{6}$/i.test(hex(input).value));
    panel.querySelector<HTMLButtonElement>('[data-modal-action="apply"]')!.disabled = !ok;
    error.hidden = ok;
    error.textContent = ok ? '' : '请输入六位十六进制色值，例如 #446688。';
    return ok;
  }
  function preview(): void {
    valid();
    card.setAttribute('style', storyCardStyle(kind, id, pending));
    onPreview(pending);
  }
  panel.addEventListener('input', event => {
    const input = [start, end].find(color => event.target === color || event.target === hex(color));
    if (!input) return;
    if (event.target === input) hex(input).value = input.value;
    else if (/^#[0-9a-f]{6}$/i.test(hex(input).value)) input.value = hex(input).value;
    pending = { start: start.value, end: end.value };
    preview();
  });
  return panel;
}
