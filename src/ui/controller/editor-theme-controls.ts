interface ControlSelection {
  readonly selection: 'initial' | 'scene' | 'color-group' | 'custom';
  readonly groupId?: string;
  readonly label: string;
  readonly hasCustom: boolean;
}

/** Reflect selection only, never resolve or write a theme. */
export function syncEditorThemeControls(root: ParentNode, editor?: ControlSelection): void {
  if (editor) {
    const label = root.querySelector('[data-story-editor-theme-label]');
    const text=editor.label;
    const updates=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-activate-group], [data-activate-custom-theme]'),button=>{
      const custom = button.hasAttribute('data-activate-custom-theme');
      const id = button.dataset.activateGroup;
      const active = custom ? editor.selection === 'custom' : id ? editor.selection === 'color-group' && editor.groupId === id : editor.selection === 'initial';
      return {button,active,disabled:custom?!editor.hasCustom:button.disabled};
    });
    // Read the complete editor selection before touching the first control.
    if(label&&label.textContent!==text)label.textContent=text;
    for(const {button,active,disabled} of updates){
      button.classList.toggle('active', active); if(button.getAttribute('aria-pressed')!==String(active))button.setAttribute('aria-pressed', String(active));
      if(button.disabled!==disabled)button.disabled=disabled;
    }
  }
}
