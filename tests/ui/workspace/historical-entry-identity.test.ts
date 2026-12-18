// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { prepareReferenceNavi } from '../../../src/ui/story-editor/reference-navi';
import { renderStoryEditorTarget } from '../../../src/ui/story-editor/target-view';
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
  const readOnly = { ctx, resolve: () => undefined, linkedStoryLabel: 'Working title', readOnly: true };
  prepareReferenceNavi(history, () => true, readOnly);
  prepareReferenceNavi(history, () => true, readOnly);
  const row = (root: HTMLElement) => root.querySelector('.story-editor-flag-control.linked-story-field')!;
  const input = (root: HTMLElement) => row(root).querySelector<HTMLInputElement>('input')!;
  expect([...row(history).children].map(node => node.tagName)).toEqual([...row(working).children].map(node => node.tagName));
  expect(history.querySelectorAll('[data-reference-control]')).toHaveLength(1);
  expect(input(working).value).toBe('Working title');
  expect(input(history).value).toBe('Working title');
  expect(input(history).readOnly).toBe(true);
  expect(input(history).disabled).toBe(false);
  expect(input(history).hasAttribute('role')).toBe(false);
  expect(row(history).querySelector<HTMLButtonElement>('button')?.disabled).toBe(true);
  expect(row(history).querySelector('select')?.hidden).toBe(true);
});

it('uses the actual identity card in historical views, not a semantic-reference placeholder', () => {
  const ctx = { escapeHtml: (value: unknown) => String(value) } as UIContext;
  const history = { ...ctx, historicalAuthorFile: {} as NonNullable<UIContext['historicalAuthorFile']> };
  const props = { gradient: { start: '#202f40', end: '#46576a' }, relation: { key: 'rel', detail: '已有调用', path: 'nodes/1' } };
  const current = renderStoryEditorTarget(ctx, 'story', 'pack:story:prior', 'Same label', true, props);
  const previous = renderStoryEditorTarget(history, 'story', 'pack:story:prior', 'Same label', true, props);
  expect(previous).toBe(current);
  expect(previous).toContain('story-identity-card');
  expect(previous).toContain('已有调用');
  expect(previous).toContain('nodes/1');
  expect(previous).toContain('#202f40');
  expect(previous).not.toContain('disabled');
});
