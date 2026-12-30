
import { bindRuntimeEditorEvent } from './action-bindings';

import { conditionAtPath, conditionPathForElement, readAtomicConditionEditor, renderAdditionalConditionHtml, renderAtomicConditionEditor, renderConditionItemHtml, renderEffectRowHtml, renderNestedConditionHtml, replaceConditionAtPath } from './dsl-editors';
import { closeSubDialog, openSubDialog } from './subdialog';
import { MAX_CONDITION_ITEMS, validateConditionGroup } from '../../data-services/authoring/content-policy-dsl';
import type { Condition, ConditionGroup } from '../../engine/types/expression';

import { collectionPrototype, collectionRowItem, readCollection, renderCollection, writeCollectionRow, type CollectionPrototype } from './collection-prototypes';
import type { RuntimeEditorHost } from './host';

import { createUIContext } from '../runtime/context';
import { bindConditionReferencePicker, createConditionReferencePicker, storyReferenceRow } from '../components/shared/condition-reference-picker';
import { resolveStoryIdentity } from '../components/story/story-identity';

/** Collection dialogs receive readonly game facts and feedback, not a game controller. */
export type RuntimeCollectionPort=Pick<RuntimeEditorHost,'game'|'toast'>;
export function bindRuntimeCollectionActions(ctrl: RuntimeCollectionPort, scope: ParentNode): void {
  const context = (): ReturnType<typeof createUIContext> => createUIContext(ctrl.game);
  const dialogMode = scope instanceof HTMLElement && scope.classList.contains('runtime-subdialog') ? 'push' : 'replace';
  scope.querySelectorAll<HTMLElement>('[data-runtime-collection]').forEach(section => {
    // The author-file document owns its collection events and persists the
    // exact working revision. Do not replace its rows with transient form DOM.
    if (section.closest('[data-ias-working-fields]')) return;
    const prototype = collectionPrototype(section.dataset.runtimeCollection ?? '');
    if (!prototype) return;
    if (section.dataset.runtimeCollectionBound === '1') return;
    section.dataset.runtimeCollectionBound = '1';

    section.querySelectorAll<HTMLElement>('[data-runtime-collection-add]').forEach(button => {
      bindRuntimeEditorEvent(button,'bindRuntimeCollectionActions:1','click', () => {
        const items = readCollection(section, prototype);
        items.push(prototype.createEmpty(context()) as never);
        replaceCollectionBlock(ctrl, scope, section, renderCollection(context(), prototype, items));
      });
    });

    section.querySelectorAll<HTMLElement>('[data-runtime-collection-remove]').forEach(button => {
      bindRuntimeEditorEvent(button,'bindRuntimeCollectionActions:2','click', () => {
        const row = button.closest<HTMLElement>('[data-runtime-collection-row]');
        const index = Number(row?.dataset.runtimeCollectionIndex ?? -1);
        const items = readCollection(section, prototype).filter((_item, i) => i !== index);
        replaceCollectionBlock(ctrl, scope, section, renderCollection(context(), prototype, items));
      });
    });

    section.querySelectorAll<HTMLElement>('[data-runtime-collection-edit]').forEach(button => {
      bindRuntimeEditorEvent(button,'bindRuntimeCollectionActions:3','click', () => {
        const row = button.closest<HTMLElement>('[data-runtime-collection-row]');
        const item = row ? collectionRowItem(row) : undefined;
        if (!row || item === undefined) return;
        openCollectionItemDialog(ctrl, row, prototype, item, dialogMode);
      });
    });
  });
}

function replaceCollectionBlock(ctrl: RuntimeCollectionPort, scope: ParentNode, section: HTMLElement, html: string): void {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html.trim();
  const next = wrapper.firstElementChild;
  if (!next) return;
  section.replaceWith(next);
  bindRuntimeCollectionActions(ctrl, scope);
}

function openCollectionItemDialog(
  ctrl: RuntimeCollectionPort,
  row: HTMLElement,
  prototype: CollectionPrototype<never>,
  current: unknown,
  mode: 'replace' | 'push' = 'replace',
): void {
  const ctx = createUIContext(ctrl.game);
  const host = openSubDialog({
    title: `${prototype.label} · 编辑`,
    body: prototype.renderItem(ctx, current as never),
    footer: '<button type="button" class="toolbar-button" data-runtime-subdialog-close>取消</button><button type="button" class="primary-button" data-subdialog-save>保存</button>',
    mode,
  });
  host.dataset.runtimeItemPrototype = prototype.id;
  bindItemDialogActions(ctrl, host, row, current, mode);
  host.querySelector('[data-subdialog-save]')?.addEventListener('click', () => {
    const item = prototype.readItem(host, current as never);
    const problem = prototype.validate?.(ctx, item as never);
    if (problem) {
      ctrl.toast.show(problem, 'error');
      return;
    }
    writeCollectionRow(ctx, row, prototype, item);
    closeSubDialog();
  });
}

export function openRuntimeStoryReference(ctrl: RuntimeCollectionPort, label: string, field: HTMLInputElement | HTMLSelectElement): void {
  if (field.disabled || field instanceof HTMLInputElement && field.readOnly) return;
  const ctx = createUIContext(ctrl.game);
  const { stories, activeStories, storyEntries } = ctx.game.registry;
  const rows = field instanceof HTMLSelectElement
    ? [...field.options].flatMap(option => {
      if (!option.value || option.disabled) return [];
      const entry = activeStories?.get(option.value);
      const story = stories.get(entry?.storyId ?? option.value);
      if (!entry && !story) return [];
      const identity = resolveStoryIdentity({ kind: entry ? 'entry' : 'story', id: option.value }, stories, storyEntries);
      const row = storyReferenceRow(ctx, { value: option.value, label: option.label || option.textContent || option.value }, story?.initId, identity);
      return [entry ? { ...row, scope: `主动入口 · ${row.scope}` } : row];
    })
    : [...stories.values()].map(story => storyReferenceRow(ctx, { value: story.id, label: story.name || story.id }, story.initId,
      resolveStoryIdentity({ kind: 'story', id: story.id }, stories, storyEntries)));
  const picker = createConditionReferencePicker(ctx, label, rows, field.value, value => {
    closeSubDialog();
    if (!field.isConnected || field.disabled) return;
    field.value = value;
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }, { otherLabel: '其他', cancelLabel: '取消' });
  let releasePicker:(()=>void)|undefined;
  const host = openSubDialog({
    title: `选择${label}`, body: picker.render(), mode: 'push', panelClass: 'runtime-story-reference-dialog',
    onClose: () => { releasePicker?.(); if (field.isConnected) field.focus({ preventScroll: true }); },
  });
  releasePicker=bindConditionReferencePicker(host, picker, closeSubDialog);
}

function openConditionItemDialog(
  ctrl: RuntimeCollectionPort,
  row: HTMLElement,
  prototype: CollectionPrototype<never>,
  item: unknown,
  path: readonly number[],
  condition: Condition,
  parentMode: 'replace' | 'push' = 'replace',
): void {
  let committed = false;
  const ctx = createUIContext(ctrl.game);
  const host = openSubDialog({
    title: `${prototype.label} · 原子条件`,
    body: renderAtomicConditionEditor(ctx, condition),
    footer: '<button type="button" class="toolbar-button" data-runtime-subdialog-close>取消</button><button type="button" class="primary-button" data-subdialog-save>保存条件</button>',
    onClose: () => {
      if (!committed) openCollectionItemDialog(ctrl, row, prototype, item, parentMode);
    },
  });
  host.addEventListener('change', event => {
    if (!(event.target instanceof HTMLSelectElement) || !event.target.matches('[data-runtime-condition-editor-field="target"]')) return;
    const next = readAtomicConditionEditor(host);
    const body = host.querySelector<HTMLElement>('.runtime-subdialog-body');
    if (body) body.innerHTML = renderAtomicConditionEditor(ctx, next);
    host.querySelector<HTMLSelectElement>('[data-runtime-condition-editor-field="target"]')?.focus();
  });
  host.addEventListener('click', event => {
    if (!(event.target instanceof Element) || !event.target.closest('[data-runtime-story-reference]')) return;
    const field = host.querySelector<HTMLInputElement>('[data-runtime-condition-editor-field="key"]');
    if (field) openRuntimeStoryReference(ctrl, 'Story', field);
  });
  host.querySelector('[data-subdialog-save]')?.addEventListener('click', () => {
    const next = readAtomicConditionEditor(host);
    const problem = validateConditionGroup({ type: 'AND', conditions: [next] }, 'condition');
    if (problem) {
      ctrl.toast.show(problem.message, 'error');
      return;
    }
    const current = item as { condition?: ConditionGroup };
    const group = current.condition ?? { type: 'AND', conditions: [] };
    const updated = replaceConditionAtPath(group, path, next);
    committed = true;
    closeSubDialog(false);
    openCollectionItemDialog(ctrl, row, prototype, { ...current, condition: updated }, parentMode);
  });
}

function bindItemDialogActions(
  ctrl: RuntimeCollectionPort,
  host: HTMLElement,
  parentRow?: HTMLElement,
  fallbackItem?: unknown,
  dialogMode: 'replace' | 'push' = 'replace',
): void {
  if (host.dataset.runtimeItemBound === '1') return;
  host.dataset.runtimeItemBound = '1';
  const ctx = (): ReturnType<typeof createUIContext> => createUIContext(ctrl.game);
  const prototype = collectionPrototype(host.dataset.runtimeItemPrototype ?? '');
  const fallback = fallbackItem ?? prototype?.createEmpty(ctx()) ?? {};
  bindRuntimeCollectionActions(ctrl, host);

  const variantKey = prototype?.variantKey ?? 'kind';
  const kindSelect = host.querySelector<HTMLSelectElement>(`[data-runtime-item-field="${variantKey}"]`);
  if (kindSelect && prototype?.variantFields) {
    const sync = (): void => {
      const current = prototype.readItem(host, fallback as never) as Record<string, unknown>;
      const next = { ...current, [variantKey]: kindSelect.value };
      host.querySelector<HTMLElement>('.runtime-subdialog-body')!.innerHTML = prototype.renderItem(ctx(), next as never);
      host.dataset.runtimeItemBound = '';
      bindItemDialogActions(ctrl, host, parentRow, next, dialogMode);
    };
    kindSelect.addEventListener('change', sync);
  }

  host.addEventListener('click', event => {
    const target = event.target as HTMLElement;

    if (target.closest('[data-runtime-item-condition]')) {
      const conditionHost = host.querySelector<HTMLElement>('[data-runtime-item-condition-host]');
      if (!conditionHost) return;
      if (conditionHost.hidden) {
        conditionHost.hidden = false;
      } else {
        const list = conditionHost.querySelector<HTMLElement>('[data-runtime-condition-list]');
        list?.insertAdjacentHTML('beforeend', renderAdditionalConditionHtml(ctx()));
      }
      return;
    }
    if (target.closest('[data-runtime-item-effects]')) {
      const effectsHost = host.querySelector<HTMLElement>('[data-runtime-item-effects-host]');
      if (effectsHost) effectsHost.hidden = !effectsHost.hidden;
      return;
    }
    const conditionToggle = target.closest<HTMLButtonElement>('[data-runtime-condition-toggle]');
    if (conditionToggle) {
      const next = conditionToggle.dataset.runtimeConditionType === 'OR' ? 'AND' : 'OR';
      conditionToggle.dataset.runtimeConditionType = next;
      conditionToggle.setAttribute('aria-pressed', String(next === 'OR'));
      conditionToggle.textContent = next === 'OR' ? '任一满足（OR）' : '全部满足（AND）';
      return;
    }
    const editCondition = target.closest<HTMLElement>('[data-runtime-condition-edit]');
    if (editCondition && prototype && parentRow) {
      const itemNode = editCondition.closest<HTMLElement>('[data-runtime-condition-item="condition"]');
      const path = itemNode ? conditionPathForElement(itemNode) : [];
      const current = prototype.readItem(host, fallback as never) as { condition?: ConditionGroup };
      const condition = conditionAtPath(current.condition, path);
      if (isCondition(condition)) openConditionItemDialog(ctrl, parentRow, prototype, current, path, condition, dialogMode);
      return;
    }
    const addCondition = target.closest<HTMLElement>('[data-runtime-condition-add]');
    if (addCondition) {
      const group = addCondition.closest<HTMLElement>('.runtime-condition');
      const items = group ? [...group.children].find(child => child.classList.contains('runtime-condition-items')) : undefined;
      if (!(items instanceof HTMLElement) || !group) return;
      const currentItems = [...items.children].filter(child => child.matches('[data-runtime-condition-item]'));
      if (currentItems.length >= MAX_CONDITION_ITEMS) return;
      const depth = Number(group?.dataset.runtimeConditionDepth ?? '1');
      const addingGroup = addCondition.dataset.runtimeConditionAdd === 'group';
      items.querySelector(':scope > .runtime-editor-hint')?.remove();
      items.insertAdjacentHTML('beforeend', addingGroup
        ? renderNestedConditionHtml(ctx(), depth + 1)
        : renderConditionItemHtml(ctx(), depth));
      syncConditionGroupControls(group);
      if (!addingGroup && prototype && parentRow) {
        const itemNode = items.lastElementChild as HTMLElement | null;
        const path = itemNode ? conditionPathForElement(itemNode) : [];
        const current = prototype.readItem(host, fallback as never) as { condition?: ConditionGroup };
        const condition = conditionAtPath(current.condition, path);
        if (!isCondition(condition)) return;
      }
      return;
    }
    if (target.closest('[data-runtime-condition-item-remove]')) {
      const item = target.closest<HTMLElement>('[data-runtime-condition-item]');
      const items = item?.parentElement;
      item?.remove();
      if (items?.matches('[data-runtime-condition-items]')) {
        syncConditionGroupEmptyState(items);
        const group = items.parentElement;
        if (group?.matches('.runtime-condition')) syncConditionGroupControls(group);
      }
      return;
    }
    if (target.closest('[data-runtime-condition-outer-remove]')) {
      target.closest<HTMLElement>('[data-runtime-condition-outer]')?.remove();
      return;
    }
    if (target.closest('[data-runtime-effect-add]')) {
      const container = host.querySelector<HTMLElement>('[data-runtime-effects]');
      if (!container) return;
      const template = document.createElement('template');
      template.innerHTML = renderEffectRowHtml(ctx()).trim();
      const node = template.content.firstElementChild;
      if (node) container.insertBefore(node, container.querySelector('.runtime-condition-actions'));
      return;
    }
    if (target.closest('[data-runtime-effect-remove]')) {
      target.closest<HTMLElement>('[data-runtime-effect-row]')?.remove();
    }
  });
}

function syncConditionGroupEmptyState(items: HTMLElement): void {
  const hasItems = [...items.children].some(child => child.matches('[data-runtime-condition-item]'));
  const hint = items.querySelector(':scope > .runtime-editor-hint');
  if (hasItems) hint?.remove();
  else if (!hint) items.insertAdjacentHTML('afterbegin', '<p class="runtime-editor-hint">还没有条件项；留空表示无条件。</p>');
}

function syncConditionGroupControls(group: HTMLElement): void {
  const items = [...group.children].find(child => child.classList.contains('runtime-condition-items'));
  const actions = [...group.children].find(child => child.classList.contains('runtime-condition-actions'));
  const count = items ? [...items.children].filter(child => child.matches('[data-runtime-condition-item]')).length : 0;
  actions?.querySelectorAll<HTMLButtonElement>('[data-runtime-condition-add]').forEach(button => {
    button.disabled = count >= MAX_CONDITION_ITEMS;
  });
}

function isCondition(value: Condition | ConditionGroup | undefined): value is Condition {
  return Boolean(value && !('type' in value));
}
