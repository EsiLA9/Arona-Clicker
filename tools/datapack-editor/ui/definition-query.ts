import { createDefinitionCatalog, type CatalogDeclaration, type DeclarationRef } from '../../../src/data-services/authoring/definition-catalog';
import { createReferenceIndex } from '../../../src/data-services/authoring/reference-index';
import type { ProjectRead, SourcePoint } from '../../../src/data-services/datapack/project-source';
import { TABLES } from '../schema/datapack.schema';

const labels = new Map<string, string>(TABLES.map(table => [table.key, table.label]));
const statusLabel = { resolved: '已定位', ambiguous: '有歧义', missing: '未找到', unverified: '未核实' };

export function mountDefinitionQuery(root: HTMLElement, onOpen: (ref: DeclarationRef) => void) {
  root.innerHTML = `
    <h2>定义与引用</h2>
    <div class="file-layout-bar">
      <select class="field-input" aria-label="数据表"></select>
      <input class="field-input" type="search" aria-label="名称或 ID" placeholder="名称或 ID">
    </div>
    <p data-coverage role="status"></p>
    <ul data-matches aria-label="定义查询结果"></ul>
    <div data-definition-detail></div>`;
  const table = root.querySelector('select')!;
  const search = root.querySelector('input')!;
  const coverage = root.querySelector<HTMLElement>('[data-coverage]')!;
  const matches = root.querySelector<HTMLElement>('[data-matches]')!;
  const detail = root.querySelector<HTMLElement>('[data-definition-detail]')!;
  let catalog: ReturnType<typeof createDefinitionCatalog> | undefined;
  let references: ReturnType<typeof createReferenceIndex> | undefined;

  function setSource(project?: ProjectRead): void {
    catalog = project ? createDefinitionCatalog(project) : undefined;
    references = undefined;
    search.value = '';
    table.replaceChildren(new Option('全部数据表', ''));
    for (const key of new Set(catalog?.declarations.map(row => row.record.table))) {
      table.add(new Option(labels.get(key) ?? key, key));
    }
    detail.replaceChildren();
    const diagnostics = project?.diagnostics.map(item => `${item.path} · ${item.message}`) ?? [];
    const absent = catalog?.coverage.missingDependencies ?? [];
    coverage.textContent = [project ? '查询使用本次导入的原始声明。' : '', ...diagnostics,
      absent.length ? `未载入依赖：${absent.join('、')}` : ''].filter(Boolean).join('\n');
    renderMatches();
  }

  function renderMatches(): void {
    matches.replaceChildren();
    if (!catalog || (!table.value && !search.value.trim())) return;
    const entries = catalog.find({ table: table.value || undefined, query: search.value });
    if (!entries.length) matches.append(element('li', '当前已读范围内没有匹配定义。'));
    const visible = 60;
    for (const entry of entries.slice(0, visible)) {
      const row = element('li');
      row.append(button(declarationName(entry), () => open(entry)), element('small', sourceLabel(entry.record.source)));
      matches.append(row);
    }
    if (entries.length > visible) matches.append(element('li', `共 ${entries.length} 条，继续输入可缩小范围。`));
  }

  function open(ref: DeclarationRef, location?: SourcePoint): void {
    const entry = catalog?.get(ref);
    if (!catalog || !entry) return;
    onOpen(entry);
    references ??= createReferenceIndex(catalog);
    const { incoming, outgoing } = references.relations(ref);
    const origin = entry.record.source;
    const source = location ?? origin;
    const title = element('h3', declarationName(entry));
    title.tabIndex = -1;
    detail.replaceChildren(title, element('p', sourceLabel(source)));
    if (source.documentPointer && origin.documentPointer && source.documentPointer !== origin.documentPointer) {
      const field = valueAt(entry.record.value, source.documentPointer.slice(origin.documentPointer.length));
      if (field !== undefined) detail.append(element('pre', JSON.stringify(field, null, 2)));
    }
    const diagnostics = references.diagnostics.filter(item => item.path === origin.path && item.documentPointer === origin.documentPointer);
    for (const item of diagnostics) detail.append(element('p', item.message));
    const raw = element('details');
    const schema = TABLES.find(row => row.key === entry.record.table);
    raw.append(element('summary', '原始声明'));
    if (entry.record.value && typeof entry.record.value === 'object' && !Array.isArray(entry.record.value)) {
      const fields = element('dl');
      for (const [key, value] of Object.entries(entry.record.value)) {
        const field = schema?.fields.find(field => field.key === key);
        fields.append(element('dt', field ? `${field.label} · ${key} (${field.type.kind})` : key));
        const definition = element('dd');
        definition.append(element('pre', JSON.stringify(value, null, 2)));
        fields.append(definition);
      }
      raw.append(fields);
    } else raw.append(element('pre', JSON.stringify(entry.record.value, null, 2)));
    detail.append(raw);
    for (const [heading, edges, inward] of [['出向引用', outgoing, false], ['入向引用', incoming, true]] as const) {
      const list = element('ul');
      detail.append(element('h4', heading), list);
      for (const edge of edges ?? []) {
        const row = element('li');
        const trust = edge.confidence === 'inferred' || edge.scope === 'candidate' ? ' · 候选' : '';
        row.append(element('div', `${edge.relation} · ${edge.value} · ${statusLabel[edge.status]}${trust}`));
        const from = edge.source;
        const location = sourceLabel(from.source) + (from.precision === 'declaration' ? ` · 声明级 · ${from.path ?? ''}` : '');
        row.append(button(location, () => open(from, from.source)));
        if (!inward) for (const target of edge.candidates) {
          row.append(button(`${target.key ?? target.table} · ${sourceLabel(target.source)}`, () => open(target, target.source)));
        }
        list.append(row);
      }
      if (!list.childElementCount) list.append(element('li', '当前范围内无记录。'));
    }
    title.focus({ preventScroll: true });
    title.scrollIntoView?.({ block: 'nearest' });
  }

  table.onchange = renderMatches;
  search.oninput = renderMatches;
  return { setSource, open };
}

function declarationName(entry: CatalogDeclaration): string {
  const key = entry.key && entry.name !== entry.key ? ` · ${entry.key}` : '';
  const state = entry.state === 'duplicate' ? ' · 重复键' : entry.state === 'unkeyed' ? ' · 无可查询键' : '';
  return `${labels.get(entry.record.table) ?? entry.record.table} · ${entry.name}${key}${state}`;
}

function sourceLabel({ path, documentPointer }: SourcePoint): string {
  return documentPointer === undefined ? path : `${path}#${documentPointer}`;
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, content?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  return node;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const node = element('button', label);
  node.type = 'button';
  node.className = 'btn';
  node.onclick = onClick;
  return node;
}

function valueAt(value: unknown, pointer: string): unknown {
  for (const part of pointer.split('/').slice(1)) {
    const key = part.replace(/~1/g, '/').replace(/~0/g, '~');
    if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}
