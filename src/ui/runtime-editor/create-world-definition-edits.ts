import { cachedWorkingProject,readWorkingProject,type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { confirmDevicePreset,createWorkingDefinitionFile,devicePresetResourceOptions,previewDevicePreset,validateWorkingDefinitionCreation,WorkingDefinitionCreationError,workingDefinitionFiles,type DevicePresetInput,type DevicePresetPreview } from '../../data-services/datapack/working-definitions';
import { parseEntityId } from '../../engine/core/entity-id';
import type {AuthoringProjectIndex} from '../../data-services/authoring/authoring-project-index';
import type {PackCatalogReadModel} from '../../arona-clicker/contracts/runtime/runtime';
import {editorPackSources} from '../workspace/runtime-pack-source';
import type { UIContext } from '../runtime/context';
import { storyReferenceOptions } from '../story-editor/property-options';
import { valueAt } from '../story-editor/structured-value';
import { clearCreationFeedback,showCreationFeedback } from '../workspace/definition-creation-feedback';
import type { OnWorldCreated,OpenDeviceQuery,OpenWorldAction,WorldEditAccess } from "./world-edit-ports";

export function createWorldDefinitionEdits(ctx: UIContext, access: WorldEditAccess, available: () => boolean, accept: (copy: PackWorkingCopy) => void, openAction?: OpenWorldAction, openDeviceQuery?: OpenDeviceQuery, onCreated?: OnWorldCreated, onSaveError?: (message:string)=>void, currentIndex?:()=>AuthoringProjectIndex|undefined) {
  const { copies, signal, workingFields, editWorkingDefinitions } = access;
  const editDefinition = (button: HTMLButtonElement) => {
    const opened = workingFields();
    if (!opened || !openAction) return;
    const child = button.dataset.workingInitAction === 'create-child';
    const table = child ? opened.table === 'inits' ? 'areas' : 'spots' : opened.table;
    const kind = table === 'inits' ? 'init' : table === 'areas' ? 'area' : 'spot';
    const label = kind === 'init' ? 'Init' : kind === 'area' ? 'Area' : 'Spot';
    const identity = parseEntityId(opened.value.id);
    if (!identity) return;
    const files = workingDefinitionFiles(opened.copy, [table]);
    const create = child || button.dataset.workingInitAction === 'create';
    const e = ctx.escapeHtml;
    const sourceKind = kind === 'area' ? 'init' : 'area';
    const sourceField = kind === 'area' ? opened.value.initId : opened.value.areaId;
    const sourceOptions = kind === 'init' ? [] : storyReferenceOptions(ctx, sourceKind)
      .filter(option => !option.disabled);
    const referenceList = `creation-parents-${crypto.randomUUID()}`;
    const deviceAvailable = kind === 'spot' && create && !!opened.copy.entityFileMod && !!openDeviceQuery;
    const deviceMode = () => panel.querySelector<HTMLSelectElement>('[data-device-preset-mode]')?.value === 'device';
    const deviceInput = (): DevicePresetInput => {
      const read = (selector:string) => panel.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector)!.value.trim();
      const readNumber = (selector:string) => {
        const value = read(selector);
        return value === '' ? NaN : Number(value);
      };
      return {
        id:`${identity.mod}:spot:${read('[data-working-init-id]')}`,
        name:read('[data-working-init-name]'),description:read('[data-working-init-description]'),
        areaId:read('[data-working-spot-area]'),resourceId:read('[data-device-yield]'),
        priceResourceId:read('[data-device-payment-resource]'),
        purchasePrice:readNumber('[data-device-price]'),amountPerLevel:readNumber('[data-device-yield-amount]'),
        maxLevel:readNumber('[data-device-max-level]'),upgradePrice:readNumber('[data-device-upgrade]'),
      };
    };
    let pendingDevice: DevicePresetPreview | undefined;
    let previewSequence = 0;
    let deviceBusy = false;
    const panel = openAction(button, {
      title: `${create ? '新增' : '删除'} ${label}`,
      body: (create ? (opened.copy.entityFileMod ? '' : `<label>文件<select data-working-init-path data-creation-field="path">${files.map(file =>
        `<option value="${e(file.path)}"${file.path === opened.path ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>
        `) + `<label>ID 名称<input data-working-init-id data-creation-field="id" required></label><label>显示名称<input data-working-init-name data-creation-field="name" required></label>
        <label>说明<textarea data-working-init-description data-creation-field="description" required></textarea></label>
        ${kind === 'init' ? '' : `<label>${kind === 'area' ? '所属世界线' : '所属区域'}<input
        ${kind === 'area' ? 'data-working-area-init data-creation-field="initId"' : 'data-working-spot-area data-creation-field="areaId"'}
        value="${e(String(child ? opened.value.id : sourceField ?? ''))}" list="${referenceList}" required></label>
        <datalist id="${referenceList}">${sourceOptions.map(option => `<option value="${e(option.value)}" label="${e(option.label)}"></option>`).join('')}</datalist>
        <p data-working-init-reference-note role="status"></p>`}` : `<p>从工作文件删除 ${e(opened.value.id)}？</p>`)
        + (deviceAvailable ? `<label>创建方式<select data-device-preset-mode>
          <option value="plain">普通空白定义</option><option value="device">基础生产设备</option></select></label>
          <fieldset data-device-preset-fields hidden><legend>基础生产设备</legend>
            <label>产出资源<select data-device-yield data-creation-field="resourceId"><option value="">请选择资源</option></select></label>
            <label>每级每 tick 产出<input type="number" min="1" step="1" value="1" data-device-yield-amount data-creation-field="amountPerLevel"></label>
            <label>支付资源<select data-device-payment-resource data-creation-field="priceResourceId"><option value="">免费可不选</option></select></label>
            <label>购买价格<input type="number" min="0" step="1" value="0" data-device-price data-creation-field="purchasePrice"></label>
            <label>最高等级<input type="number" min="1" max="20" step="1" value="2" data-device-max-level data-creation-field="maxLevel"></label>
            <label>每级升级价格<input type="number" min="0" step="1" value="0" data-device-upgrade data-creation-field="upgradePrice"></label>
            <p data-device-resource-status role="status"></p>
            <button type="button" class="mini-action" data-device-resource-refresh>刷新资源</button>
            <button type="button" class="mini-action" data-modal-action="preview-device-preset" disabled>预览变更</button>
            <p data-device-preview-result role="status">选择资源并预览。预设只生成普通 Spot，可以在 World 继续编辑。</p>
          </fieldset>` : '')
        + '<p class="editor-author-error" data-working-init-error role="alert" hidden></p>',
      footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="commit-working-init">确认</button>',
      onAction: action => {
        if (action !== 'commit-working-init' && action !== 'preview-device-preset' || deviceBusy) return;
        void (async () => {
          try {
            const current = workingFields();
            if (signal.aborted || !button.isConnected || !current || current.copy !== opened.copy) throw new Error(`${label} 来源已变化，请重新打开。`);
            if (deviceAvailable && deviceMode()) {
              const notice = panel.querySelector<HTMLElement>('[data-working-init-error]')!;
              clearCreationFeedback(panel,notice);
              const input = deviceInput();
              const sequence = ++previewSequence;
              deviceBusy = true;
              try {
                if (action === 'preview-device-preset') {
                  pendingDevice = undefined;
                  panel.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!.disabled = true;
                  panel.querySelector<HTMLElement>('[data-device-preview-result]')!.textContent = '正在核对当前工作文件…';
                } else if (!pendingDevice) throw new Error('请先预览本次设备变更。');
                const queryResult = await openDeviceQuery!(opened.copy.recordId);
                if (!panel.isConnected || !available() || sequence !== previewSequence) {
                  if (queryResult.kind === 'ready') queryResult.query.close();
                  return;
                }
                if (queryResult.kind !== 'ready') throw new Error(queryResult.reason);
                const currentQuery = queryResult.query;
                try {
                  if (copies.get(opened.copy.recordId) !== opened.copy) throw new Error('工作修订已变化，请重新打开创建设备。');
                  if (action === 'preview-device-preset') {
                    const plan = previewDevicePreset(copies,opened.copy,currentQuery,input);
                    pendingDevice = plan;
                    panel.querySelector<HTMLElement>('[data-device-preview-result]')!.textContent = `${plan.change}。文件：${plan.paths.join('、')}`;
                    panel.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!.disabled = false;
                  } else {
                    const next = confirmDevicePreset(copies,pendingDevice!,currentQuery,input);
                    accept(next);
                    panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
                    void copies.flush(next).catch(error=>onSaveError?.(String(error)));
                    await readWorkingProject(next);
                    if (available() && copies.get(next.recordId) === next) onCreated?.(input.id,next.recordId,'spot');
                  }
                } finally { currentQuery.close(); }
              } finally { deviceBusy = false; }
              return;
            }
            if (action === 'preview-device-preset') return;
            if (create) {
              clearCreationFeedback(panel,panel.querySelector<HTMLElement>('[data-working-init-error]')!);
              const name = panel.querySelector<HTMLInputElement>('[data-working-init-name]')?.value.trim() ?? '';
              const description = panel.querySelector<HTMLTextAreaElement>('[data-working-init-description]')?.value.trim() ?? '';
              const suffix = panel.querySelector<HTMLInputElement>('[data-working-init-id]')?.value.trim() ?? '';
              const id = `${identity.mod}:${kind}:${suffix}`;
              const path = panel.querySelector<HTMLSelectElement>('[data-working-init-path]')?.value;
              if (!current.copy.entityFileMod && (!path || !files.some(file => file.path === path))) {
                throw new WorkingDefinitionCreationError('path','path','请选择有效的目标文件。');
              }
              const initId = panel.querySelector<HTMLInputElement>('[data-working-area-init]')?.value.trim() ?? '';
              const areaId = panel.querySelector<HTMLInputElement>('[data-working-spot-area]')?.value.trim() ?? '';
              const value = kind === 'init' ? { id, name, description, defaultAreas: [] }
                : kind === 'area' ? { id, name, description, initId, defaultSpots: [] }
                  : { id, name, description, areaId, purchaseOptions: [], tags: [] };
              if (!current.copy.entityFileMod) validateWorkingDefinitionCreation(current.copy, table, value);
              const next = current.copy.entityFileMod ? createWorkingDefinitionFile(copies, current.copy, table, value)
                : editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision,
                  [{ kind: 'add', table, path: path!, id, value }]);
              panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
              await readWorkingProject(next);
              if (available() && copies.get(next.recordId) === next) onCreated?.(id, next.recordId, kind);
            } else {
              const id = current.value.id;
              const project = await readWorkingProject(current.copy);
              if(!available()||!panel.isConnected||copies.get(current.copy.recordId)!==current.copy)throw new Error('当前来源已变化，请重新打开。');
              const index=currentIndex?currentIndex():ctx.authoringProjectIndex;
              if(currentIndex){
                const query=ctx.game as Partial<PackCatalogReadModel>,entries=query.getPackCatalog?.().entries;
                const selected=index?.resolve({recordId:current.copy.recordId,table,key:id});
                const complete=index&&entries&&index.coverage.missingDependencies.length===0&&index.coverage.unindexedTables.length===0
                  &&index.coverage.projects.every(source=>source.status==='complete')
                  &&index.coversSource(current.copy.recordId,current.copy.revision,project)
                  &&selected?.kind==='unique'&&selected.row.revision===current.copy.revision
                  &&selected.row.declaration.record.source.path===current.path&&selected.row.declaration.record.source.documentPointer===current.pointer;
                if(!complete)throw new Error('当前作者引用索引未完整就绪，暂不允许删除。');
                // Every editable record is part of the author search scope; a
                // pending/unread copy must not disappear from protection.
                const editing=entries.filter(entry=>entry.editingMode==='editing');
                for(const entry of editing){
                  const record=entry.packRecordId??entry.id,copy=copies.get(record),snapshot=copy&&cachedWorkingProject(copy);
                  if(!copy||!snapshot||!index.coversSource(record,copy.revision,snapshot))throw new Error('当前作者引用索引未完整就绪，暂不允许删除。');
                }
                // Fixed installed/dependency copies use their recorded source,
                // unless the current author scope intentionally prefers an editor of that Mod.
                for(const source of editorPackSources(query)){
                  if(editing.some(entry=>entry.modName===source.modName))continue;
                  if(!index.coversSource(source.packRecordId,0))throw new Error('当前作者引用索引未完整就绪，暂不允许删除。');
                }
              }
              const references = index?.candidates(table, id).filter(row => row.recordId === current.copy.recordId)
                .flatMap(row => index.references(row.declaration, 'in').incoming) ?? [];
              const paths = kind === 'init' ? ['initId', 'availableInits'] : kind === 'area' ? ['areaId', 'defaultAreas', 'adjacentAreaIds'] : ['spotId', 'defaultSpots'];
              const uses = (row: unknown) => paths.some(field => {
                const value = valueAt(row, [field]);
                return value === id || Array.isArray(value) && value.includes(id);
              });
              const local = project.definitions.find(row => valueAt(row.value, ['id']) !== id && uses(row.value));
              const applied = kind !== 'area' ? [...ctx.game.registry.areas.values()]
                : [...ctx.game.registry.areas.values(), ...ctx.game.registry.spots.values(), ...ctx.game.registry.inits.values()];
              const runtime = applied.find(row => parseEntityId(row.id)?.mod !== identity.mod && uses(row));
              if (references.length || local || runtime) {
                const first = references[0]?.source.source.path ?? local?.source.path ?? runtime?.id;
                throw new Error(`${label} 仍被引用：${first}`);
              }
              if (!available() || !panel.isConnected || copies.get(current.copy.recordId) !== current.copy) return;
              editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision,
                [{ kind: 'remove', table, path: current.path, pointer: current.pointer, id }]);
              panel.querySelector<HTMLButtonElement>('.modal-close')?.click();
            }
          } catch (error) {
            const message = panel.querySelector<HTMLElement>('[data-working-init-error]')!;
            showCreationFeedback(panel, message, error);
            const previewNotice = panel.querySelector<HTMLElement>('[data-device-preview-result]');
            if (previewNotice?.textContent === '正在核对当前工作文件…') previewNotice.textContent = '请修正后重新预览。';
          }
        })();
      },
    });
    if (deviceAvailable) {
      const mode = panel.querySelector<HTMLSelectElement>('[data-device-preset-mode]')!;
      const status = panel.querySelector<HTMLElement>('[data-device-resource-status]')!;
      const refresh = panel.querySelector<HTMLButtonElement>('[data-device-resource-refresh]')!;
      const previewButton = panel.querySelector<HTMLButtonElement>('[data-modal-action="preview-device-preset"]')!;
      const resourceSelects = [...panel.querySelectorAll<HTMLSelectElement>('[data-device-yield],[data-device-payment-resource]')];
      let request = 0;
      const invalidateDevicePreview = () => {
        ++previewSequence;
        pendingDevice = undefined;
        panel.querySelector<HTMLElement>('[data-device-preset-fields]')!.hidden = !deviceMode();
        panel.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-init"]')!.disabled = deviceMode();
        panel.querySelector<HTMLElement>('[data-device-preview-result]')!.textContent = '请选择资源并预览当前变更。';
      };
      const refreshDeviceResources = async () => {
        const issued = ++request;
        if (!deviceMode()) return;
        invalidateDevicePreview();
        const isCurrent = () => panel.isConnected && available() && issued === request && deviceMode();
        const enable = (ready: boolean) => {
          previewButton.disabled = !ready;
          for (const select of resourceSelects) select.disabled = !ready;
        };
        enable(false);
        refresh.disabled = true;
        status.textContent = '正在读取当前工作文件中的资源…';
        try {
          const openedQuery = await openDeviceQuery!(opened.copy.recordId);
          if (openedQuery.kind !== 'ready') throw new Error(openedQuery.reason);
          try {
            if (!isCurrent()) return;
            if (copies.get(opened.copy.recordId) !== opened.copy) throw new Error('工作修订已变化，请重新打开创建设备。');
            const options = devicePresetResourceOptions(openedQuery.query);
            for (const select of resourceSelects) {
              const selected = select.value;
              select.replaceChildren(select.options[0], ...options.map(({id,label}) => {
                const option = document.createElement('option');
                option.value = id;
                option.textContent = `${label} · ${id}`;
                return option;
              }));
              if (options.some(option => option.id === selected)) select.value = selected;
            }
            status.textContent = options.length ? '' : '当前工作范围没有可用资源，请先创建或启用所属数据包。';
            enable(options.length > 0);
          } finally { openedQuery.query.close(); }
        } catch (error) {
          if (isCurrent()) status.textContent = error instanceof Error ? error.message : String(error);
        } finally {
          if (isCurrent()) refresh.disabled = false;
        }
      };
      panel.addEventListener('input',invalidateDevicePreview,{signal});
      panel.addEventListener('change',invalidateDevicePreview,{signal});
      mode.addEventListener('change',() => { void refreshDeviceResources(); },{signal});
      refresh.addEventListener('click',() => { void refreshDeviceResources(); },{signal});
    }
    const reference = panel.querySelector<HTMLInputElement>('[data-working-area-init],[data-working-spot-area]');
    if (reference) {
      const note = panel.querySelector<HTMLElement>('[data-working-init-reference-note]')!;
      const showReference = () => {
        const target = reference.value.trim();
        const resolved = sourceOptions.some(option => option.value === target);
        note.textContent = target && !resolved ? `暂未找到 ${target}。可以先创建；发行前须在本定义的 ${reference.dataset.creationField} 字段更正，或补建所在数据包的定义。` : '';
      };
      reference.addEventListener('input', showReference, {signal});
      showReference();
    }
  };

  return { editDefinition };
}
