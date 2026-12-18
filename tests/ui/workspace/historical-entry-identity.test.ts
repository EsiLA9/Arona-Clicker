// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { prepareHistoricalEntryReference, prepareReferenceNavi } from '../../../src/ui/story-editor/reference-navi';
import type { UIContext } from '../../../src/ui/runtime/context';

it('uses the working linked Story controls without exposing editable history', () => {
  const fixture = () => {
    const root = document.createElement('section');
    root.innerHTML = '<select data-editor-key="work-entry:storyId" data-working-entry-field="storyId" data-story-reference="story"><option selected value="pack:story:prior">A title outside history</option></select>';
    return root;
  };
  const working = fixture(), history = fixture();
  const ctx = {} as UIContext;
  prepareReferenceNavi(working, () => true, { ctx, resolve: () => undefined, linkedStoryLabel: 'Working title' });
  prepareHistoricalEntryReference(history);
  prepareHistoricalEntryReference(history);
  const row = (root: HTMLElement) => root.querySelector('.story-editor-flag-control.linked-story-field')!;
  const input = (root: HTMLElement) => row(root).querySelector<HTMLInputElement>('input')!;
  expect([...row(history).children].map(node => node.tagName)).toEqual([...row(working).children].map(node => node.tagName));
  expect(history.querySelectorAll('[data-reference-control]')).toHaveLength(1);
  expect(input(working).value).toBe('Working title');
  expect(input(history).value).toBe('pack:story:prior');
  expect(input(history).readOnly).toBe(true);
  expect(input(history).disabled).toBe(false);
  expect(input(history).hasAttribute('role')).toBe(false);
  expect(row(history).querySelector<HTMLButtonElement>('button')?.disabled).toBe(true);
  expect(row(history).querySelector('select')?.hidden).toBe(true);
});
