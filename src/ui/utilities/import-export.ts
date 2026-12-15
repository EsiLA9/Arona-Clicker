import type { Datapack } from '../../data-services/contracts/datapack';
// ============================================================
// ui/import-export.ts — 数据包导入 / 日志导出
// 疏散自 controller.ts：把两个自包含的 IO 操作收拢到这里。
// ============================================================

import { parsePackFromZipFile } from '../../data-services/datapack/pack-parser';
import type { PreparedPackImport } from '../../data-services/datapack/pack-authoring-source';
import { prepareLibraryImport, type PreparedEditableArchive } from '../../data-services/datapack/pack-editable-archive';
import type { PackManifest } from '../../data-services/datapack/manifest';
import type { GameReadModel } from '../../arona-clicker/contracts/index';
import type { } from '../../engine/types/index';
import type { SaveData } from '../../arona-clicker/contracts/runtime/save-data';
import type { DevLog } from '../../engine/core/dev-log';
import type { ResolvedImageEntry } from '../../data-services/assets/image-store';
import type { ToastService } from '../components/shared/toast';
import type { ModalManager } from '../interaction/modal';

/** controller 暴露给 IO 服务的回调（避免反向依赖 controller）。 */
export interface ImportExportHost {
  game: ImportExportGame;
  modal: ModalManager;
  toast: ToastService;
  /** 会话重置为默认页面（新游戏/读档后调用）。 */
  resetSessionPanel(): void;
  /** 会话开始标记（导入成功后置 true）。 */
  setStarted(): void;
  /** 清除待重启标记（导入成功后清 false）。 */
  clearPendingRestart(): void;
  /** 导入加入包库成功后回调（用于把工作区定位到新包）。 */
  onPackImported?(packId: string): void;
  /** 全量重建 UI。 */
  render(): void;
}

interface ImportExportGame extends GameReadModel {
  readonly devLog: Pick<DevLog, 'record' | 'export'>;
  registerParsedPack?(parsed: {
    manifest: PackManifest;
    datapack: Datapack;
    images: ResolvedImageEntry[];
    jsonFileCount: number;
    ignoredCount: number;
  }): void;
  registerZipSource?(source: PreparedPackImport): Promise<string>;
  registerEditableArchive?(source: PreparedEditableArchive, version: string): Promise<string>;
}

/** 数据包导入 / 日志导出服务。 */
export class ImportExportService {
  constructor(private readonly host: ImportExportHost) {}

  /**
   * 登记 ZIP 来源；是否应用由数据包工作区显式决定。
   */
  importDatapack(options: { appearance?: 'editor'; onImported?: (packId: string) => void } = {}): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip,application/zip,application/x-zip-compressed';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const { game, toast } = this.host;
      const loading = toast.showProgress(`正在读取数据包 · ${file.name}`);
      try {
        const source = game.registerZipSource ? await prepareLibraryImport(file, loading.update) : undefined;
        if (source?.kind === 'editable') {
          if (!game.registerEditableArchive) throw new Error('当前环境不能导入可编辑归档。');
          let importing = false;
          const dialog = this.host.modal.open({
            title: '导入可编辑归档', appearance: options.appearance,
            body: '<label>目标版本 <input data-editing-import-version></label><p role="status" data-editing-import-status></p>',
            footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="confirm-editing-import">导入</button>',
            onAction: async action => {
              if (action !== 'confirm-editing-import' || importing) return;
              importing = true;
              try {
                const id = await game.registerEditableArchive!(source.prepared, dialog.querySelector<HTMLInputElement>('[data-editing-import-version]')!.value.trim());
                (options.onImported ?? this.host.onPackImported)?.(id);
                if (dialog.isConnected) this.host.modal.close();
                this.host.render();
              } catch (error) {
                dialog.querySelector('[data-editing-import-status]')!.textContent = error instanceof Error ? error.message : String(error);
              } finally { importing = false; }
            },
          });
          dialog.querySelector<HTMLInputElement>('[data-editing-import-version]')!.value = source.prepared.manifest.version;
          loading.finish('已读取可编辑归档。', 'success');
          return;
        }
        const prepared = source?.prepared;
        const { manifest, datapack, jsonFileCount, ignoredCount, images } = prepared?.parsed
          ?? await parsePackFromZipFile(file, loading.update);
        if ((prepared && game.registerZipSource) || (game.registerParsedPack && game.applyEnabledPacks)) {
          const escape = (value: string): string => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
          let importing = false;
          const dialog = this.host.modal.open({
            title: '导入数据包预览',
            appearance: options.appearance,
            body: `
              <p><strong>${escape(manifest.name)}</strong> <span class="muted">v${escape(manifest.version)}</span></p>
              <dl class="pack-detail-list">
                <div><dt>命名空间</dt><dd>${escape(manifest.modName)}</dd></div>
                <div><dt>JSON 文件</dt><dd>${jsonFileCount}</dd></div>
                <div><dt>图片资源</dt><dd>${images.length}</dd></div>
                ${ignoredCount > 0 ? `<div><dt>${prepared ? '其他源文件' : '忽略文件'}</dt><dd>${ignoredCount}</dd></div>` : ''}
              </dl>
              <p class="muted">确认后会加入包库，但不会立即改变当前运行内容；是否启用由“数据包”工作区中的启用集草案决定。</p>`,
            footer: '<button class="modal-close">取消</button><button class="primary-button" data-modal-action="confirm-import">加入包库</button>',
            onAction: async action => {
              if (action !== 'confirm-import' || importing) return;
              importing = true;
              let id: string;
              try {
                if (prepared && game.registerZipSource) id = await game.registerZipSource(prepared);
                else {
                  game.registerParsedPack!({ manifest, datapack, images, jsonFileCount, ignoredCount });
                  id = `${manifest.modName}@${manifest.version}`;
                }
              } catch (error) {
                toast.show(escape(error instanceof Error ? error.message : String(error)), 'error');
                importing = false;
                return;
              }
              (options.onImported ?? this.host.onPackImported)?.(id);
              game.devLog.record(`已加入数据包库：${manifest.name} v${manifest.version}（尚未启用）`, { source: 'datapack', level: 'success' });
              toast.show(`已加入包库 <b>${escape(manifest.name)}</b> v${escape(manifest.version)}<br><small>当前运行内容未改变，可在数据包工作区中决定是否启用</small>`, 'success');
              if (dialog.isConnected) this.host.modal.close();
              this.host.render();
            },
          });
          loading.finish('数据包读取完成，等待确认导入。', 'success');
          return;
        }
        throw new Error('当前会话没有可写入的数据包目录。');
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        game.devLog.record(`导入数据包失败：${message}`, { source: 'datapack', level: 'error' });
        loading.finish(`导入失败：${message}`, 'error');
      } finally {
        input.remove();
      }
    });
    input.click();
  }

  /** 导出开发日志：devLog 全量 + 运行上下文，下载为 JSON 文件。 */
  exportLog(): void {
    const { game } = this.host;
    const payload = game.devLog.export({
      frame: game.state.totalFrames,
      activeInit: game.state.activeInit,
      resources: { ...game.state.resources },
      saveVersion: '1.0.0',
    });
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    a.download = `aronaclicker-log-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    game.devLog.record(`已导出日志（${game.getDevLogs().length} 条）`, { source: 'dev', level: 'info' });
    this.host.render();
  }
}
