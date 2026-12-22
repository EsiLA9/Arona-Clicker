import type { UIController } from './controller';

/** Reflect selection only, never resolve or write a theme. */
export function syncEditorThemeControls(ctrl:UIController){
  const editor = ctrl.activeEditorTheme();
  if (editor) {
    const label = ctrl.root.querySelector('[data-story-editor-theme-label]');
    if (label && label.textContent!==editor.label) label.textContent = editor.label;
    ctrl.root.querySelectorAll<HTMLButtonElement>('[data-activate-group], [data-activate-custom-theme]').forEach(button => {
      const custom = button.hasAttribute('data-activate-custom-theme');
      const id = button.dataset.activateGroup;
      const active = custom ? editor.selection === 'custom' : id ? editor.selection === 'color-group' && editor.groupId === id : editor.selection === 'initial';
      button.classList.toggle('active', active); if(button.getAttribute('aria-pressed')!==String(active))button.setAttribute('aria-pressed', String(active));
      if (custom && button.disabled!==!editor.custom) button.disabled = !editor.custom;
    });
  }
}
