import type { UIController } from '../controller/controller';
import type { BrowseInstanceSeed } from './browse-instance-manager';
import type { WorkbenchToolState } from './editor-browse-instances';
import type { WorkbenchToolProvider } from './editor-workbench';
import { editorToolIcon } from './editor-workspace';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { mountAuthorDiagnosticReview } from './author-diagnostic-review';
import { openPackWorkingFiles } from './pack-working-files';

export const authorMaintenanceWorkType = 'author-maintenance';
const name = '整理与检查';
const icon = editorToolIcon('locate');
interface MaintenanceState extends WorkbenchToolState { readonly scope?: string; readonly tool: { recordId: string } }

export function authorMaintenanceSeed(recordId: string): BrowseInstanceSeed<MaintenanceState> {
  return {
    kind: 'tool', providerKey: authorMaintenanceWorkType, reuseKey: JSON.stringify(['author-maintenance', recordId]),
    target: { view: 'record', kind: authorMaintenanceWorkType, id: recordId }, state: { scope: recordId, tool: { recordId } },
    presentation: { title: name, typeLabel: '作者工具', icon },
  };
}

export function createAuthorMaintenanceTool(controller: () => UIController): WorkbenchToolProvider {
  return {
    id: authorMaintenanceWorkType, name, icon, create: () => ({ tool: { recordId: '' } }),
    restore: target => target.view === 'record' ? authorMaintenanceSeed(target.id) : undefined,
    project(ctx, state, slots) {
      const ctrl = controller();
      const { scope, tool } = state as MaintenanceState;
      const entries = (ctrl.host.packs.getPackCatalog?.().entries ?? []).filter(entry => entry.editingMode === 'editing');
      const e = ctx.escapeHtml;
      const options = entries.map(entry => {
        const id = entry.packRecordId ?? entry.id;
        return '<option value="' + e(id) + '"' + (id === tool.recordId ? ' selected' : '') + '>'
          + e(entry.name + ' · v' + entry.version) + '</option>';
      }).join('');
      const content = '<section class="editor-author-property"><label>编辑中的数据包 <select data-author-maintenance-pack>'
        + '<option value=""' + (scope ? ' disabled' : '') + '>选择数据包</option>' + options + '</select></label>'
        + '<div class="editor-author-actions"><button type="button" class="mini-action" data-author-maintenance-files>打开工作文件</button>'
        + '<button type="button" class="mini-action" data-author-maintenance-directories>在左侧找故事目录</button></div>'
        + '<p class="editor-author-hint">目录移动请从故事目录打开；先看新位置，再确认。以下检查只读，确认的更改也不会自动应用到游戏。</p>'
        + '<p role="status" data-author-maintenance-status></p><div data-author-maintenance-review></div></section>';
      return {
        status: '', canDuplicate: false, viewOverride: 'browse',
        columns: slots && !slots.includes('center') ? [] : [createEditorWorkspaceColumn(ctx, {
          slot: 'center', key: 'author-maintenance', bindingKey: 'author-maintenance:' + (scope ?? 'home'),
          title: name, workspaceOwner: 'editor-workbench', hostId: 'author-maintenance', themeScope: 'center.editor', content,
          bind(root, signal) {
            let active: { key: string; host: HTMLElement; current: () => boolean; dispose: () => void } | undefined;
            const dispose = () => { active?.dispose(); active = undefined; };
            const read = () => ({
              select: root.querySelector<HTMLSelectElement>('[data-author-maintenance-pack]')!,
              host: root.querySelector<HTMLElement>('[data-author-maintenance-review]')!,
              files: root.querySelector<HTMLButtonElement>('[data-author-maintenance-files]')!,
              status: root.querySelector<HTMLElement>('[data-author-maintenance-status]')!,
            });
            const sync = () => {
              if (signal.aborted || !root.isConnected || ctrl.browseInstances.active?.state !== state) return;
              const { select, host, files, status } = read();
              const id = tool.recordId;
              select.value = id;
              const runtime = ctrl.workbenchContentRuntime;
              const configured = ctrl.packConfiguration.read();
              const available = select.value === id && Boolean(id);
              files.disabled = !available || !runtime;
              const key = JSON.stringify([id, configured?.revision]);
              if (active?.key === key && active.host === host && active.current() && host.childNodes.length) return;
              dispose();
              host.replaceChildren();
              status.textContent = select.options.length < 2 ? '没有可整理的编辑版数据包。'
                : !id ? '先选一个数据包。'
                : !available ? '此前选择的数据包已不可用，请另选。'
                : !runtime?.openWorkingContentQuery || !configured ? '当前会话还不能检查工作文件。' : '';
              if (!available || !runtime?.openWorkingContentQuery || !configured) return;
              const onView = ctrl.captureActiveWorkbenchView();
              const current = () => !signal.aborted && root.isConnected && tool.recordId === id
                && onView() && ctrl.packConfiguration.read()?.revision === configured.revision;
              if (!current()) return;
              active = { key, host, current, dispose: mountAuthorDiagnosticReview(ctrl, runtime, id,
                { enabledIds: configured.draftEnabledIds, order: configured.draftOrder }, host, current) };
            };
            root.addEventListener('change', event => {
              if (event.target !== read().select) return;
              const select = read().select;
              if (scope) {
                // A record tab's address and reuse key must still describe the displayed report.
                const requested = select.value;
                select.value = scope;
                if (requested && requested !== scope) ctrl.openAuthorMaintenance(requested);
                return;
              }
              tool.recordId = select.value;
              sync();
            }, { signal });
            root.addEventListener('click', event => {
              if (!(event.target instanceof Element) || !root.contains(event.target)) return;
              if (event.target.closest('[data-author-maintenance-directories]')) {
                ctrl.setActiveEditorExplorer('story');
              } else if (event.target.closest('[data-author-maintenance-files]')) {
                const runtime = ctrl.workbenchContentRuntime;
                const id = tool.recordId;
                const onView = ctrl.captureActiveWorkbenchView();
                if (runtime && id) openPackWorkingFiles(ctrl, runtime, id, undefined,
                  () => !signal.aborted && tool.recordId === id && onView());
              }
            }, { signal });
            signal.addEventListener('abort', dispose, { once: true });
            queueMicrotask(sync);
            return { afterContentUpdate: () => queueMicrotask(sync), dispose };
          },
        })],
      };
    },
  };
}
