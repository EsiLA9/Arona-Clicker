// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { syncEditorThemeControls } from '../../../src/ui/controller/editor-theme-controls';
import { createRuntimeDatapackEditorState, snapshotRuntimeEditor } from '../../../src/ui/runtime-editor/state';

test('an in-memory Runtime preview snapshot keeps its identity and cannot mutate its source', () => {
  const editor = createRuntimeDatapackEditorState('area:authored','mod:source','pack:1');
  editor.modName='before';
  const snapshot=snapshotRuntimeEditor(editor);
  expect(snapshot.selectedAreaId).toBe('area:authored');
  expect(snapshot.packRecordId).toBe('pack:1');
  snapshot.modName='after';
  expect(editor.modName).toBe('before');
});


test('a render-only selection updates the local editor buttons without applying any theme', () => {
  const root = document.createElement('div');
  root.innerHTML='<span data-story-editor-theme-label></span><button data-activate-group="a"></button><button data-activate-group="b"></button><button data-activate-custom-theme></button>';
  const [a,b,custom]=root.querySelectorAll('button');
  syncEditorThemeControls(root);
  expect(a.getAttribute('aria-pressed')).toBeNull();
  syncEditorThemeControls(root,{label:'B',selection:'color-group',groupId:'b',hasCustom:false});
  expect([a,b,custom].map(button=>button.getAttribute('aria-pressed'))).toEqual(['false','true','false']);
  expect(custom.disabled).toBe(true);
  expect(root.querySelector('span')?.textContent).toBe('B');
  syncEditorThemeControls(root,{label:'Custom',selection:'custom',hasCustom:true});
  expect(custom.disabled).toBe(false);
  expect(custom.getAttribute('aria-pressed')).toBe('true');
});
