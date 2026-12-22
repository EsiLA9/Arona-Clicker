// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { mountStaticDirectory } from '../../../src/ui/workspace/editor-static-directory';

it('shares expansion, selection, escaping and source-specific reveal without a runtime', () => {
  const root = document.createElement('div');
  const select = vi.fn();
  const tree = mountStaticDirectory(root, [{key:'pack',label:'Pack',children:[
    {key:'one',label:'<img src=x>',kind:'story'}, {key:'two',label:'<img src=x>',kind:'story'}
  ]}], select);
  expect(root.querySelector('img')).toBeNull();
  const toggle = root.querySelector<HTMLButtonElement>('[data-editor-expand]')!;
  toggle.click();
  const children = root.querySelector<HTMLUListElement>('ul ul')!;
  expect(children.hidden).toBe(true);
  tree.reveal('two');
  expect(children.hidden).toBe(false);
  expect(select).not.toHaveBeenCalled();
  expect(root.querySelector('[aria-pressed=true]')?.getAttribute('data-editor-placement-key')).toBe('two');
  root.querySelector<HTMLButtonElement>('button[data-editor-placement-key=one]')!.click();
  expect(select).toHaveBeenCalledWith('one');
});
