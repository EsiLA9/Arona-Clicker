import type { BindingState,StoryInput } from './binding-contracts';
import type { ReferenceField } from './reference-navi';
import type { StoryPreviewDecision } from '../../arona-clicker/contracts/runtime/story-authoring';
import { currentAuthoringDraft } from './model';
export interface PreviewReferenceClickPorts extends BindingState{
  previewActive():boolean;
  decide(id:string,selections:Record<string,StoryPreviewDecision>):void;
  openContentNavi(field:ReferenceField,anchor:HTMLButtonElement):void;
  openFlagNavi(input:HTMLInputElement,includeInternal:boolean):void;
  confirmFlagImport(key:string):void;
  openFlagRename(slot:HTMLElement):void;
  openCardGradient(trigger:HTMLElement):void;
}
export function previewReferenceClick(root:HTMLElement,event:Event,ports:PreviewReferenceClickPorts):boolean{
      const previewControl = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-preview-confirm], [data-preview-toggle]') : null;
      if (previewControl && root.contains(previewControl)) {
        const view = ports.state.preview;
        const pending = view?.decisions.pending;
        if (!view || !pending || !ports.previewActive()) return true;
        if (previewControl.hasAttribute('data-preview-confirm')) {
          const id = previewControl.closest<HTMLElement>('[data-preview-check]')?.dataset.previewCheck;
          if (id === pending.id) ports.decide(id,view.selections??{});
        } else {
          view.collapsedCheck = previewControl.dataset.previewToggle === 'collapse' ? pending.id : undefined;
          ports.requestRefresh();
        }
        return true;
      }
      const referenceNavi = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-reference-navi]') : null;
      if (referenceNavi && root.contains(referenceNavi)) {
        event.preventDefault();
        const field = referenceNavi.closest('[data-reference-control]')?.querySelector<ReferenceField>('[data-story-reference]');
        if (!referenceNavi.disabled && field) ports.openContentNavi(field, referenceNavi);
        return true;
      }
      const flagNavi = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-local-flag-navi]') : null;
      if (flagNavi && root.contains(flagNavi)) {
        event.preventDefault();
        const input = flagNavi.closest('label')?.querySelector<HTMLInputElement>('input');
        if (!flagNavi.disabled && input && !input.disabled && !input.readOnly) ports.openFlagNavi(input,flagNavi.hasAttribute('data-local-flag-internal'));
        return true;
      }
      const flagImport = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-flag-import]') : null;
      if (flagImport && root.contains(flagImport)) {
        if (!flagImport.disabled) ports.confirmFlagImport(flagImport.dataset.storyFlagImport ?? '');
        return true;
      }
      const flagRename = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-flag-rename], [data-story-flag-rename-cancel]') : null;
      if (flagRename && root.contains(flagRename)) {
        const slot = flagRename.closest<HTMLElement>('[data-story-flag-rename-slot]');
        if (slot && flagRename.hasAttribute('data-story-flag-rename-cancel')) {
          slot.querySelector('form')?.remove();
          slot.querySelector<HTMLButtonElement>('[data-story-flag-rename]')?.focus({ preventScroll: true });
        } else if (slot) ports.openFlagRename(slot);
        return true;
      }
      const cardEditor = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-card-edit]') : null;
      if (cardEditor && root.contains(cardEditor)) {
        ports.openCardGradient(cardEditor);
        return true;
      }

  return false;
}
export function previewInput(target:StoryInput,_event:Event,ports:BindingState):boolean{
      if (target.dataset.previewDecision !== undefined) {
        const view = ports.state.preview;
        const id = target.closest<HTMLElement>('[data-preview-check]')?.dataset.previewCheck;
        if (view && id && view.decisions.pending?.id === id && ['actual', 'pass', 'fail'].includes(target.value)) {
          (view.selections ??= Object.create(null))[target.dataset.previewDecision] = target.value as StoryPreviewDecision;
        }
        return true;
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-authoring-preview-entry')) {
        const draft = currentAuthoringDraft(ports.state);
        if (draft) (ports.state.previewEntryByDraft ??= new Map()).set(draft.draftId, target.value);
        ports.requestRefresh();
        return true;
      }

  return false;
}
