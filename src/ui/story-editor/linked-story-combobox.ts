import { linkedStoryNaviResults, type NaviRow } from '../workspace/author-navi-query';
import { bindOverlayScrollbars, renderOverlayViewport } from '../interaction/overlay-scrollbar';

const suggestionLimit = 24;
let popupId = 0;

/** The visible input is a search query; the Entry field is only written through select. */
export function openLinkedStoryCombobox<T extends NaviRow>(input: HTMLInputElement, rows: readonly T[],
  select: (row: T) => string | undefined, closed: () => void,
  match: (rows: readonly T[], query: string) => T[] = (rows, query) => linkedStoryNaviResults(rows, query) as T[]) {
  const doc = input.ownerDocument;
  const view = doc.defaultView!;
  const control = input.closest<HTMLElement>('[data-reference-control]')!;
  const panel = doc.createElement('div');
  panel.className = 'linked-story-quick';
  panel.dataset.authorNaviDropdown = '';
  const list = doc.createElement('div');
  list.id = 'linked-story-suggestions-' + ++popupId;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', '可选关联剧情');
  const status = doc.createElement('div');
  status.setAttribute('role', 'status');
  panel.innerHTML = renderOverlayViewport('linked-story-quick__viewport', '', '<div data-overlay-scrollbar-content></div>');
  panel.querySelector('[data-overlay-scrollbar-content]')!.append(list,status);
  (input.closest('dialog') ?? doc.body).append(panel);
  const scrollbars = bindOverlayScrollbars(panel,true);
  const owner = new AbortController();
  const listener = { signal: owner.signal };
  const eligible = rows.filter(row => !row.disabled);
  let query: string | undefined;
  let choices: T[] = [];
  let options: HTMLButtonElement[] = [];
  let selected = -1;
  let composing = false;

  const highlight = (index: number) => {
    selected = index;
    options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
    if (index < 0) input.removeAttribute('aria-activedescendant');
    else {
      input.setAttribute('aria-activedescendant', options[index].id);
      options[index].scrollIntoView?.({ block: 'nearest' });
    }
  };
  function close(name = input.defaultValue): void {
    if (owner.signal.aborted) return;
    owner.abort(); scrollbars.dispose(); panel.remove();
    input.value = name; input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-controls'); input.removeAttribute('aria-activedescendant');
    closed();
  }
  const choose = (index: number) => {
    if (owner.signal.aborted || !input.isConnected || composing || !choices[index]) return;
    const row = choices[index];
    const error = select(row);
    if (error) status.textContent = error;
    else close(row.label);
  };
  const position = () => {
    if (!input.isConnected) { close(); return; }
    if (panel.hidden) return;
    const box = control.getBoundingClientRect();
    const below = view.innerHeight - box.bottom - 6;
    const above = box.top - 6;
    const opensUp = below < 144 && above > below;
    const width = Math.min(Math.max(box.width, 180), view.innerWidth - 12);
    panel.style.width = width + 'px';
    panel.style.left = Math.max(6, Math.min(box.left, view.innerWidth - width - 6)) + 'px';
    panel.style.maxHeight = Math.max(0, Math.min(opensUp ? above : below, 280)) + 'px';
    panel.style.top = opensUp ? 'auto' : box.bottom + 4 + 'px';
    panel.style.bottom = opensUp ? view.innerHeight - box.top + 4 + 'px' : 'auto';
  };
  const setVisible = (visible: boolean) => {
    panel.hidden = !visible;
    input.setAttribute('aria-expanded', String(visible));
    if (!visible) highlight(-1);
    position();
  };
  const update = () => {
    if (composing) return;
    setVisible(true);
    if (query === input.value) return;
    query = input.value;
    const matches = match(eligible, query);
    choices = matches.slice(0, suggestionLimit);
    options = choices.map((row, i) => {
      const button = doc.createElement('button');
      button.type = 'button'; button.tabIndex = -1;
      button.className = 'story-editor-required-flag-option';
      button.id = list.id + '-' + i;
      button.setAttribute('role', 'option');
      button.textContent = row.label;
      const identity = doc.createElement('small');
      identity.textContent = [row.sourceLabel, row.value].filter(Boolean).join(' · ');
      button.append(identity); button.title = button.textContent;
      button.onclick = () => { if (options[i] === button) choose(i); };
      return button;
    });
    list.replaceChildren(...options); highlight(-1);
    status.textContent = !matches.length ? '没有可选用的剧情。' : matches.length > choices.length
      ? '显示前 ' + choices.length + ' 项；可用「选择…」查看全部 ' + matches.length + ' 项。' : '';
  };
  // Keep DOM focus and composition in the input while using the list.
  panel.addEventListener('mousedown', event => event.preventDefault(), listener);
  input.addEventListener('compositionstart', () => { composing = true; }, listener);
  input.addEventListener('compositionend', () => { composing = false; update(); }, listener);
  input.addEventListener('keydown', event => {
    if (event.isComposing || composing) return;
    if (event.key === 'Escape') close();
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (options.length) highlight(selected < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
        : Math.max(-1, Math.min(options.length - 1, selected + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter') {
      if (selected >= 0) choose(selected);
    } else return;
    event.preventDefault(); event.stopPropagation();
  }, listener);
  control.addEventListener('focusout', event => {
    if (event.relatedTarget === input) setVisible(true);
    else if (event.relatedTarget instanceof Element && event.relatedTarget.matches('[data-reference-navi]')
      && control.contains(event.relatedTarget)) setVisible(false);
    else close();
  }, listener);
  view.addEventListener('resize', position, listener);
  view.addEventListener('scroll', event => {
    if (!(event.target instanceof Node && panel.contains(event.target))) position();
  }, { ...listener, capture: true });
  input.setAttribute('aria-controls', list.id);
  update();
  return { input, update, close };
}
