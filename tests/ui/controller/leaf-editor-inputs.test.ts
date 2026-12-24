// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { restoreRuntimeEditorDraft } from '../../../src/ui/runtime-editor/debug';
import { createRuntimeDatapackEditorState, snapshotRuntimeEditor } from '../../../src/ui/runtime-editor/state';
import { syncEditorThemeControls } from '../../../src/ui/controller/editor-theme-controls';

test('invalid or absent draft cannot select an area or install data, a valid draft is detached', () => {
  const fallback = vi.fn(() => 'area:fallback');
  expect(restoreRuntimeEditorDraft({status:'invalid',reason:'bad data'},fallback)).toEqual({status:'invalid',reason:'bad data'});
  expect(restoreRuntimeEditorDraft({status:'empty'},fallback)).toEqual({status:'empty'});
  const source = createRuntimeDatapackEditorState('area:authored','mod:source','pack:1');
  source.modName = 'before';
  const saved = snapshotRuntimeEditor(source);
  const result = restoreRuntimeEditorDraft({status:'restored',savedAt:1,snapshot:saved},fallback);
  expect(fallback).not.toHaveBeenCalled();
  expect(result.status).toBe('restored');
  if(result.status !== 'restored') throw Error('draft did not restore');
  expect(result.editor.selectedAreaId).toBe('area:authored');
  expect(result.editor.packRecordId).toBe('pack:1');
  expect(result.editor.modName).toBe('before');
  result.editor.modName = 'after';
  expect(saved.modName).toBe('before');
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
