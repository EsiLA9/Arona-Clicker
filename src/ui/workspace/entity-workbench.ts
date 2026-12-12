import { createWorkingDefinitionFile } from '../../data-services/datapack/working-definitions';
import { entityFilePath } from '../../data-services/datapack/entity-file-layout';
import { parseEntityId } from '../../engine/core/entity-id';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import type { UIController } from '../controller/controller';
import type { UIContext } from '../runtime/context';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { editorToolIcon } from './editor-workspace';
import type { WorkbenchExplorerRegistration, WorkbenchToolProvider } from './editor-workbench';
import { entityFields, entityRoute, entityRoutes, type EntitySection } from './entity-routes';
import { documentFields, documentSeed, entityRows, itemRarities, itemTypes, saveEntity, type EntityDraft } from './entity-document';
import { openPackWorkingFile } from './pack-working-files';

function splitRows(text: string): string[] {
  try { return JSON.parse(text).map((item: unknown) => JSON.stringify(item,null,2)); }
  catch { return []; } // Invalid input is restored in the complete field editor.
}

type Host = () => UIController;
type Open = (seed: ReturnType<typeof documentSeed>) => boolean;
const icons = {economy:'apply', characters:'mode', rules:'check', operations:'play', presentation:'edit'} as const;

export function entityPane(ctrl: UIController, ctx: UIContext, section: EntitySection, open: Open) {
  const e = ctx.escapeHtml;
  const state = ctrl.workbench.explorer.snapshot(section);
  const channel = 'entities-' + section;
  const term = state.queries[channel]?.trim().toLowerCase() ?? '';
  const fields = entityFields.filter(x => x.section === section && documentFields[x.table as DatapackListField]);
  const rows = entityRows(ctrl, fields.map(f => f.table as DatapackListField));
  const packages = new Map(rows.map(r => [r.record,r.source]));
  const packs = (ctrl.game as Partial<PackCatalogReadModel>).getRunningPackSources?.() ?? [];
  const writable = packs.filter(p => ctrl.workbenchContentRuntime?.workingCopies.get(p.packRecordId)?.entityFileMod);
  const create = section === 'economy' && writable.length ? `<details><summary>新建物品</summary>
    <label>目标包<select data-item-pack>${writable.map(p => `<option value="${e(p.packRecordId)}">${e(p.name)} · ${e(p.packRecordId)}</option>`).join('')}</select></label>
    <label>ID 后缀<input data-item-key></label><label>名称<input data-item-name></label>
    <button class="mini-action" data-item-create>创建物品</button></details>` : '';
  const addressOf = (r: typeof rows[number]) => JSON.stringify([r.record,r.table,r.key]);
  const revealing = (r: typeof rows[number]) => state.reveal?.resourceKey === addressOf(r);
  const matches = (r: typeof rows[number],label:string) => revealing(r) || (!state.filters.record || state.filters.record === r.record)
    && [r.label, r.key, r.source, label].some(text => text.toLowerCase().includes(term));
  const parent = (r: typeof rows[number]) => {
    const found = rows.filter(item => item.table === 'characters' && item.record === r.record && item.key === r.value.proto);
    return found.length === 1 ? found[0] : undefined;
  };
  const children = (r: typeof rows[number]) => r.table === 'characters'
    ? rows.filter(child => child.table === 'characterVariants' && parent(child) === r && matches(child,'变体')) : [];
  const leaf = (r: typeof rows[number]) => `<button type="button" class="story-editor-list-item" data-editor-placement-select data-editor-placement-key="${e(addressOf(r))}" ${revealing(r) ? 'data-editor-reveal-target' : ''} data-entity-open="${e(addressOf(r))}" >
    <strong>${e(r.label)}${r.value.isDefault ? ' · 默认' : ''}</strong><small>${e(r.key)} · ${e(r.source)}</small></button>`;
  const list = fields.map(({table, label}) => {
    const filtered = rows.filter(r => r.table === table && !(table === 'characterVariants' && parent(r))
      && (matches(r,label) || children(r).length));
    if (!filtered.length) return '';
    const key = (term ? 'search:' : 'group:') + table;
    return `<details data-entity-group="${key}" ${state.filters[key] === 'closed' && !filtered.some(r=>revealing(r)||children(r).some(revealing)) ? '' : 'open'}>
      <summary>${e(table === 'characterVariants' ? '待归属变体' : label)} · ${filtered.length}</summary>
      ${filtered.map(r => {
        const variants = children(r);
        return leaf(r) + (variants.length ? '<ul>'+variants.map(v=>'<li>'+leaf(v)+'</li>').join('')+'</ul>' : '');
      }).join('')}</details>`;
  }).join('');
  return { key: channel, title: entityRoutes[section].label, scrollKey: channel, listKey: channel, search: {channel},
    filters: {id: channel, facets: [{key:'record',label:'来源', options:[{value:'',label:'全部包'},
      ...Array.from(packages, ([value,label]) => ({value,label}))]}]},
    list: create + (list || (term || state.filters.record ? '无匹配结果，请清除筛选。' : '当前装载范围暂无内容。')),
    mount(root: HTMLElement, controls: {signal: AbortSignal; setFilter(k:string,v:string):void}) {
      root.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        if (event.target.closest('[data-item-create]')) {
          const record = root.querySelector<HTMLSelectElement>('[data-item-pack]')!.value;
          const copies = ctrl.workbenchContentRuntime?.workingCopies;
          const copy = copies?.get(record);
          const query = ctrl.game as Partial<PackCatalogReadModel>;
          if (!copies || !copy?.entityFileMod || query.isPackInteractionBlocked?.()
            || !query.getRunningPackSources?.().some(p => p.packRecordId === record)) return;
          const key = copy.entityFileMod + ':item:' + root.querySelector<HTMLInputElement>('[data-item-key]')!.value.trim();
          const name = root.querySelector<HTMLInputElement>('[data-item-name]')!.value.trim();
          if (!parseEntityId(key) || !name) return ctrl.toast.show('请填写正确的物品 ID 和名称。','error');
          const value = {id:key,name,description:'',type:'material',rarity:'common',maxStack:99,useEffects:[]};
          try {
            const next = createWorkingDefinitionFile(copies,copy,'items',value);
            open(documentSeed({record,source:record,key,label:name,value,table:'items',path:entityFilePath('items',key,copy.entityFileMod)}));
            void copies.flush(next).catch(error => ctrl.toast.show(e(String(error)),'error'));
          } catch (error) { ctrl.toast.show(e(String(error)),'error'); }
          return;
        }
        const group = event.target.closest('summary')?.parentElement;
        if (group instanceof HTMLDetailsElement && group.dataset.entityGroup) {
          event.preventDefault();
          controls.setFilter(group.dataset.entityGroup, group.open ? 'closed' : 'open');
        }
        const address = event.target.closest<HTMLElement>('[data-entity-open]')?.dataset.entityOpen;
        if (!address) return;
        const [record, table, key] = JSON.parse(address);
        const matches = entityRows(ctrl,[table]).filter(r => r.record === record && r.key === key);
        if (matches.length !== 1) ctrl.toast.show('目标缺失或重复，请刷新来源。','error');
        else ctrl.openAuthorDeclaration(record,table,key);
      }, {signal: controls.signal});
    }};
}

export function entityExplorers(host: Host, open: Open): WorkbenchExplorerRegistration[] {
  return (Object.keys(icons) as (keyof typeof icons)[]).filter(id =>
    entityFields.some(f => f.section === id && documentFields[f.table as DatapackListField])).map(id => ({
      id, name:entityRoutes[id].label, icon: editorToolIcon(icons[id]),
      provider: ctx => ({describe: () => ({title:entityRoutes[id].label, panes:[entityPane(host(),ctx,id,open)]})}),
    }));
}

export function entityTool(host: Host): WorkbenchToolProvider {
  return { id:'entity-document', documentOnly:true, name:'实体', icon:editorToolIcon('edit'),
    create() { throw new Error('请从浏览树选择实体。'); },
    hasPendingInput: state => (state.tool as EntityDraft).inputs.size > 0,
    project(ctx,state) {
      const ctrl = host();
      const draft = state.tool as EntityDraft;
      const {row} = draft;
      const e = ctx.escapeHtml;
      const query = ctrl.game as Partial<PackCatalogReadModel>;
      const available = () => !query.isPackInteractionBlocked?.() && !!query.getRunningPackSources?.().some(p => p.packRecordId === row.record);
      const writable = () => available() && !!row.path && query.getPackRecord?.(row.record)?.editingMode === 'editing';
      const editable = writable();
      const order = documentFields[row.table]?.split(' ') ?? [];
      const fields = [...new Set([...order,...Object.keys(row.value)])].filter(f => Object.prototype.hasOwnProperty.call(row.value,f));
      const form = fields.map(field => {
        const value = row.value[field];
        const text = draft.inputs.get(field) ?? (typeof value === 'string' ? value : JSON.stringify(value,null,2));
        const locked = !editable || field === 'id' || field === 'resourceId';
        const choices = row.table === 'items' ? field === 'type' ? itemTypes : field === 'rarity' ? itemRarities : undefined : undefined;
        if (choices) return `<label class="story-editor-property">${e(field)}
          <select data-entity-field="${e(field)}"${locked ? ' disabled' : ''}>
            ${choices.some(choice => choice === text) ? '' : `<option selected disabled>${e(text)}（原值）</option>`}
            ${choices.map(choice => `<option value="${choice}"${choice === text ? ' selected' : ''}>${choice}</option>`).join('')}
          </select></label>`;
        if (row.table === 'items' && field === 'maxStack') return `<label class="story-editor-property">${e(field)}
          <input data-entity-field="maxStack" inputmode="numeric" value="${e(text)}"${locked ? ' readonly' : ''}></label>`;
        if (Array.isArray(value) && value.length) {
          const lines: string[] = draft.inputs.has(field) ? splitRows(text) : value.map(v => JSON.stringify(v,null,2));
          if (lines.length) return `<details open data-entity-array><summary>${e(field)} · ${lines.length}</summary>${lines.map((line,i) => {
            const section = field === 'entries' && row.table === 'shops' && Array.isArray(row.value.sections)
              ? row.value.sections.find(s => s.id === value[i]?.sectionId)?.name ?? '未归组' : '';
            return `<label class="story-editor-property">${i+1} ${e(section)}
              <textarea rows="${line.includes('\n') ? 5 : 1}" data-entity-field="${e(field)}" data-entity-index="${i}"${locked?' readonly':''}>${e(line)}</textarea></label>`;
          }).join('')}</details>`;
        }
        return `<label class="story-editor-property">${e(field)}
          <textarea data-entity-field="${e(field)}" rows="${typeof value === 'object' ? 6 : 1}"${locked?' readonly':''}>${e(text)}</textarea></label>`;
      }).join('');
      const index = ctrl.authoringProjectIndex();
      const declaration = index?.candidates(row.table,row.key).find(d => d.recordId === row.record)?.declaration;
      const links = declaration && index?.references(declaration);
      const related = links ? [...links.incoming.map(r => '引用方 · ' + (r.source.key ?? r.source.source.path)),
        ...links.outgoing.map(r => r.relation + ' · ' + r.value + ' · ' + r.status)] : [];
      const targets: [string,DatapackListField][] = [
        ['listenerId','milestoneListeners'],['milestoneId','milestones'],['areaId','areas'],
        ['curve','cultivateCurves'],['proto','characters'],['colorGroupId','colorGroups'],
        ['characterId','characters'],['initialLocationId','operationLocations'],['initId','inits'],
        ['avatar','pics'],['strategyProfileId','operationStrategyProfiles'],
      ];
      const jumps = targets.flatMap(([field,table]) => typeof row.value[field] === 'string'
        ? [{table,key:String(row.value[field])}] : []);
      const group = row.table === 'colorEquipments' ? entityRows(ctrl,['colorGroups']).find(r =>
        r.record === row.record && r.key === row.value.colorGroupId)?.value : row.value;
      const slots = Array.isArray(group?.slots) ? group.slots.map(item => [item?.role,item?.color]) : [];
      const tokens = row.value.theme && typeof row.value.theme === 'object' ? Object.entries(row.value.theme) : [];
      const palette = [...slots,...tokens].map(([name,color]) =>
        typeof color === 'string' && /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(color)
          ? `<p><span style="background-color:${color};display:inline-block;width:2em;height:1em"></span> ${e(String(name))} · ${e(color)}</p>` : '').join('');
      if (Array.isArray(row.value.entries)) for (const entry of row.value.entries) {
        const item = entry?.itemId ?? entry?.offer?.itemId;
        if (typeof item === 'string') jumps.push({table:'items',key:item});
        if (typeof entry?.actionId === 'string') jumps.push({table:'operationActions',key:entry.actionId});
      }
      if (Array.isArray(row.value.avatars)) for (const avatar of row.value.avatars) {
        if (typeof avatar?.pic === 'string') jumps.push({table:'pics',key:avatar.pic});
      }
      const details = `<p>${e(row.source)}</p><code>${e(row.path ?? '普通包 · 只读')}</code>
        <p>${e(row.key)}</p>${palette}<h4>前往关联内容</h4>${jumps.map(({table,key},i) =>
          `<button class="mini-action" data-entity-jump="${i}">${e(entityRoute(table)?.label ?? table)} · ${e(key)}</button>`).join('')}
        <h4>已索引引用</h4>${related.map(text => '<p>'+e(text)+'</p>').join('')}
        <pre data-entity-preview>${e(draft.selected ?? '')}</pre>`;
      const columns = (['center','right'] as const).map(slot => createEditorWorkspaceColumn(ctx,{
        slot, key:'entity-'+slot, hostId:'entity-'+slot, bindingKey:JSON.stringify([row.record,row.table,row.key,slot]),
        workspaceOwner:'editor-workbench',themeScope:slot+'.editor',className:'story-editor-properties',
        title:slot === 'center' ? (entityRoute(row.table)?.label ?? row.table) + ' · ' + row.label : '来源与详情',
        content:slot === 'right' ? details : `${writable()?'<button class="mini-action" data-entity-save>保存到工作文件</button><button class="mini-action" data-entity-file>打开源文件</button>':''}
          <p role="status" data-entity-status>${e(available()?draft.message:'来源已停用，保留原内容。')}</p>${form}`,
        bind(root, signal) {
          if (slot === 'right') {
            root.addEventListener('click', event => {
              if (!(event.target instanceof Element) || !available()) return;
              const target = jumps[Number(event.target.closest<HTMLElement>('[data-entity-jump]')?.dataset.entityJump)];
              if (!target) return;
              const matches = entityRows(ctrl,[target.table]).filter(r => r.key === target.key);
              if (matches.length !== 1) return ctrl.toast.show('来源缺失或有歧义。','error');
              ctrl.openAuthorDeclaration(matches[0].record, target.table, target.key);
            },{signal});
            return;
          }
          const preview = (input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
            draft.selected = input.dataset.entityField + '\n' + input.value;
            const right = root.closest('[data-editor-workspace]')?.querySelector('[data-entity-preview]');
            if (right) right.textContent = draft.selected;
          };
          root.addEventListener('focusin', event => {
            const input = event.target;
            if ((input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement || input instanceof HTMLSelectElement)
              && input.dataset.entityField) preview(input);
          },{signal});
          const status = (message:string) => {
            draft.message = message;
            const element = root.querySelector<HTMLElement>('[data-entity-status]');
            if (!signal.aborted && element) element.textContent = message;
          };
          root.addEventListener('input',event => {
            const input = event.target;
            if (!(input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement || input instanceof HTMLSelectElement)
              || !input.dataset.entityField || !writable() || input.disabled || 'readOnly' in input && input.readOnly) return;
            preview(input);
            const array = input.closest('[data-entity-array]');
            const text = array ? '[' + Array.from(array.querySelectorAll('textarea'), node => node.value).join(',') + ']' : input.value;
            draft.inputs.set(input.dataset.entityField,text);
            status('待保存');
          },{signal});
          root.addEventListener('click',async event => {
            const runtime = ctrl.workbenchContentRuntime;
            if (!(event.target instanceof Element) || !runtime) return;
            if (!writable()) return status('来源不可用。');
            if (event.target.closest('[data-entity-file]')) return openPackWorkingFile(ctrl,runtime,row.record,row.path!,writable);
            if (!event.target.closest('[data-entity-save]')) return;
            try {
              const next = saveEntity(runtime.workingCopies,draft);
              status('正在保存…');
              await runtime.workingCopies.flush(next);
              if (!draft.inputs.size) status('已保存工作修订 r'+next.revision);
            } catch (error) { status(String(error)); }
          },{signal});
        },
      }));
      return {columns, canDuplicate:false,commands:'',status:row.source};
    },
  };
}
