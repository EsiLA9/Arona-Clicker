import type { AronaClickerRuntime } from '../arona-clicker/runtime/runtime';
import { runStartupPhase } from './startup/startup-phase';
import type { StartupLog, StartupServerTiming } from './startup/startup-phase';
import { PlayerStartup, bindPlayerDriver } from './startup/player-startup';
import { describeStartupContent } from './startup/startup-content';

interface StartupShell {
  begin(id: string, label: string, detail?: string): void;
  update(label: string, detail?: string): void;
  complete(id: string): void;
  work(id: string): void;
  warn(message: string, detail?: string): void;
  fail(phase: string, error: unknown): void;
  finish(): void;
}

declare global {
  interface Window {
    __startupShell?: StartupShell;
    __startupLog?: StartupLog;
    __ui?: import('./controller/controller').UIController;
    __devUI?: import('./development/dev-navigation').DevNavigationApi;
  }
}

const localPictureUrls: Readonly<Record<string, string>> = {
  '/src/data/Hoshino.png': new URL('../data/Hoshino.png', import.meta.url).href,
  '/src/data/ba_triangles.svg': new URL('../data/ba_triangles.svg', import.meta.url).href,
  '/src/data/background-triangles.svg': new URL('../data/background-triangles.svg', import.meta.url).href,
};

async function readLocalPicture(path: string): Promise<string> {
  const url = localPictureUrls[path];
  if (!url) throw new Error('未找到可固定的内置图片：' + path);
  const response = await fetch(url,import.meta.env.DEV?{cache:'no-store'}:undefined);
  if (!response.ok) throw new Error('内置图片读取失败：' + path);
  const bytes = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('内置图片编码失败：' + path));
    reader.readAsDataURL(bytes);
  });
}

let activePhase = '加载游戏模块';

function setStartupStatus(id: string, message: string): void {
  activePhase = message;
  window.__startupShell?.begin(id, message);
}

function nextPaint(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

async function runPhase<T>(id: string, message: string, work: () => T | Promise<T>, detail?: string): Promise<T> {
  activePhase = message;
  return runStartupPhase(window.__startupShell, id, message, nextPaint, async () => {
    const startedAt = performance.now();
    try {
      const result = await work();
      const duration = performance.now() - startedAt;
      if (import.meta.env.DEV) console.info(`[StartupTiming] ${id} ${duration.toFixed(1)} ms`);
      return result;
    } catch (error) {
      const duration = performance.now() - startedAt;
      if (import.meta.env.DEV) console.info(`[StartupTiming] ${id} failed after ${duration.toFixed(1)} ms`);
      throw error;
    }
  }, detail);
}

async function boot(): Promise<void> {
  let runtime: AronaClickerRuntime | undefined;
  let mounted: Window['__ui'];
  let closeStore:(()=>Promise<void>)|undefined;
  const skipKey = 'arona:skip-directory-check-on-retry';
  let directoryConflict: ((error: unknown) => boolean) | undefined;
  const gameplayBQuickTestConsoleEnabled = import.meta.env.DEV
    && new URLSearchParams(window.location.search).get('devConsole') === 'gameplay-b';
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('areaMapDemo') === '1') {
    try {
      setStartupStatus('demo', '正在准备地图演示…');
      await nextPaint();
      window.__startupShell?.work('demo');
      const root = document.querySelector<HTMLDivElement>('#app');
      if (!root) throw new Error('UI root is missing');
      const { mountAreaMapDemo } = await import('./development/area-map-demo');
      await mountAreaMapDemo(root);
      await nextPaint();
      document.querySelector('#startup-shell')?.remove();
      window.__startupShell?.finish();
    } catch (error) {
      console.error(error);
      window.__startupShell?.fail(activePhase, error);
      throw error;
    }
    return;
  }

  try {
    const previewName = import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === '1'
      ? await (await import('./development/temporary-preview')).prepareTemporaryPreview() : undefined;
    const [
      runtimeBootstrap,
      dataServices,
      developmentLoader,
    ] = await runPhase('modules', '正在装载游戏模块…', async () => {
      let completed = 0;
      let total = 0;
      const log = window.__startupLog;
      const track = <T>(label: string, loading: Promise<T>): Promise<T> => {
        log?.taskBegin(label);
        return loading.then(module => {
          log?.taskEnd(label);
          completed += 1;
          window.__startupShell?.update(`正在装载游戏模块（${completed}/${total} 项就绪）…`);
          return module;
        }, error => {
          log?.taskEnd(label, error);
          window.__startupShell?.update('游戏模块装载失败', `无法装载：${label}`);
          throw error;
        });
      };
      const loads = [
        track('游戏运行环境与内置内容', import('../app/runtime-bootstrap')),
        track('数据服务', import('../data-services')),
        track('开发包读取器', import('./development/development-datapack-loader')),
        track('游戏服务配置', import('./runtime/service-definitions')),
        track('游戏界面样式', import('./css/game.css')),
      ] as const;
      total = loads.length;
      const hot = import.meta.hot;
      const receiveServerTiming = (sample: StartupServerTiming): void => log?.captureServerTiming(sample);
      if (hot && log) {
        hot.on('ac:startup-timing', receiveServerTiming);
        log.requestServerTiming = () => hot.send('ac:startup-timing');
      }
      try {
        const [bootstrap, services, loader] = await Promise.all(loads);
        return [bootstrap, services, loader] as const;
      } finally {
        if (hot && log) {
          hot.off('ac:startup-timing', receiveServerTiming);
          delete log.requestServerTiming;
        }
      }
    }, '读取游戏运行环境、内置内容、数据服务与各界面样式。');

    const { game, library, configuration } = await runPhase('runtime', '正在创建游戏运行环境…', async () =>
      runtimeBootstrap.createAppRuntimeWithLibrary({refreshLocalBundles:import.meta.env.DEV},
        import.meta.env.DEV ? (await import('../arona-clicker/content/base-datapack-source')).baseDatapackSource : undefined),
      '创建游戏服务与数据包管理器，登记内置 Base 和玩法 B 内容。');
    runtime = game;
    game.retireLegacyAuthoring();
    const contentDetails = (): string => {
      const enabled = new Set(library.configuration().enabledIds);
      return describeStartupContent(library.listPacks().filter(pack => enabled.has(pack.id)).map(pack => pack.datapack));
    };
    if (!gameplayBQuickTestConsoleEnabled) {
      const legacyNames = typeof globalThis.indexedDB?.databases === 'function' ? await globalThis.indexedDB.databases() : [];
      const legacyPresent = legacyNames.some(db => db.name === 'arona-clicker')
        || Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).includes('acprogram_save');
      const packStore = dataServices.IndexedDbPackSnapshotStore.openGameLibrary(previewName);
      if (import.meta.env.DEV && !previewName) {
        if (sessionStorage.getItem(skipKey) === '1') {
          sessionStorage.removeItem(skipKey);
          packStore.allowConcurrentDirectoryWrites();
        } else {
          directoryConflict = dataServices.IndexedDbPackSnapshotStore.isDirectoryConflict;
        }
      }
      closeStore=()=>packStore.close();
      if (!previewName && legacyPresent && !await packStore.openAdoption().readHead() &&
        !window.confirm('检测到旧版数据。新版不会改写或读取原存档，原作者工程与导出的 v2 ZIP 可以另外导入。是否建立独立的新游戏？')) {
        throw new Error('未建立新游戏。旧数据库保留原样。');
      }
      game.attachAdoptionStorage(packStore, readLocalPicture);
      await runPhase('pack-library', '正在恢复本机数据包…', async () => {
        await library.restore(packStore);
        await game.workingCopies.restore(packStore);
        window.__startupShell?.update('本机数据包已恢复', `包库内共有 ${library.listPacks().length} 个包。
${contentDetails()}`);
      }, '读取浏览器中的本机数据包、包顺序与启用选择；不写入旧库。');
    }

    const developmentPacks = await runPhase('development-packs', '正在检查开发数据包…', () =>
      developmentLoader.discoverBundledDevelopmentDatapacks(progress => {
        const details = progress.currentPackage
          ? [
            `当前数据包：${progress.currentPackage}`,
            `${progress.stage === 'reading' ? '正在读取' : '正在解析'}：${progress.currentFile ?? progress.currentPackage}`,
            ...(progress.fileCount === undefined ? [] : [`已读取 ${progress.filesRead ?? 0} 个文件 · 目录内共 ${progress.fileCount} 个文件`]),
          ].join('\n')
          : progress.total === 0 ? '未发现开发数据包，继续使用本机与内置内容。' : `已检查全部 ${progress.total} 个开发数据包。`;
        window.__startupShell?.update(`正在检查开发数据包（${progress.completed}/${progress.total} 个已处理）…`, details);
      }), '扫描开发数据包目录与 ZIP；逐包读取清单、内容及图片文件。');

    await runPhase('development-reconcile', '正在登记开发数据包…', () => {
      library.reconcileDevelopmentPacks(developmentPacks.packs, developmentPacks);
      for (const issue of developmentPacks.issues) {
        const message = `[Development Datapack] ${issue.sourcePath}: ${issue.message}`;
        console.warn(message);
        game.devLog.record(message, { source: 'datapack', level: 'error' });
      }
      if (developmentPacks.issues.length > 0) {
        window.__startupShell?.warn(
          `${developmentPacks.issues.length} 个开发数据包无法读取，游戏将继续启动。`,
          developmentPacks.issues.map(issue => `${issue.sourcePath}: ${issue.message}`).join('\n'),
        );
      }
    }, `可登记 ${developmentPacks.packs.length} 个开发数据包；发现 ${developmentPacks.issues.length} 项读取问题。\n${developmentPacks.packs.map(pack => `${pack.manifest.name} @ ${pack.manifest.version} · ${pack.sourcePath}`).join('\n')}`);

    const root = document.querySelector<HTMLDivElement>('#app');
    if (!root) throw new Error('UI root is missing');

    const bootResult = await runPhase('content-apply', '正在校验并装载游戏内容…', async () => {
      if (gameplayBQuickTestConsoleEnabled) runtimeBootstrap.loadDefaultDatapack(game);
      else {
        await library.persist();
        return game.bootAdoptedSession();
      }
    }, `${contentDetails()}\n正在恢复唯一已采用组合和同版进度。`);

    const [{ UIController }, { loadSurfaceStyles }] = await runPhase('ui-module', '正在装载界面模块…', () =>
      Promise.all([import('./controller/controller'), import('./utilities/surface-styles')]),
      '读取大厅、工作区、内容编辑与交互控制模块。');
    const controller = await runPhase('ui-mount', '正在准备游戏界面…', async () => {
      const instance = new UIController(game, root, loadSurfaceStyles, configuration);
      mounted = instance;
      instance.mount(game.consumeBootPresentation(),bootResult==='new');
      if (bootResult && typeof bootResult === 'object') {
        if(bootResult.kind==='refreshed-local'){
          instance.toast.show(bootResult.preservedProgress
            ? '开发阶段 · 已刷新本地内置数据包，原进度已保留。'
            : '开发阶段 · 已刷新本地内置数据包，旧进度不兼容，已归档并重新开始。','info');
        }else instance.toast.show(bootResult.bundledOnly
          ? '开发阶段 · 旧存档与启用组合不兼容，已用内置包重新开始。旧进度已归档，编辑包仍在包库。'
          : '开发阶段 · 旧存档与当前版本不兼容，已自动重新开始。旧进度已归档，不会继承。', 'info');
      }
      game.startColdDriver();
      await nextPaint();
      return instance;
    }, `已完成游戏内容校验，正在挂载大厅与交互组件。\n${contentDetails()}\n等待首个画面显示后进入游戏。`);

    if (gameplayBQuickTestConsoleEnabled) {
      const { mountGameplayBQuickTestConsole } = await import('./development/gameplay-b-quick-test-console');
      controller.ownBootstrapCleanup(mountGameplayBQuickTestConsole(() => game.openDevelopmentCommands(), () => controller.render()));
      document.body.dataset.gameplayBQuickTest = 'map';
      document.title = `${document.title} · Gameplay B quick test`;
    }

    window.__ui = controller;
    const persist = () => {
      if (!game.running || game.isPackInteractionBlocked()) return;
      void game.persistProgress(controller.collectSavePresentation()).catch(error =>
        game.devLog.record(`自动保存未完成：${error instanceof Error ? error.message : String(error)}`,
          { source: 'save', level: 'error' }));
    };
    controller.ownBootstrapCleanup(bindPlayerDriver(window,document,{
      persist,
      shutdown:()=>{
        try { game.dispose(()=>controller.destroy()); }
        finally {
          if(window.__ui===controller)delete window.__ui;
          void closeStore?.().catch(error=>console.warn('[Startup] 存储关闭失败',error));
        }
      },
    },gameplayBQuickTestConsoleEnabled || !!previewName));
    // Browser author-workbench intent is independent of the game's automatic
    // progress save. The game location is already mounted as its return target.
    let resumeSurface = !gameplayBQuickTestConsoleEnabled;
    if (import.meta.env.DEV) {
      const { createDevNavigation, devNavigationRequestFromHash, devNavigationRequestFromSearch } = await import('./development/dev-navigation');
      const { mountRuntimeFrameInspector } = await import('./development/runtime-frame-inspector');
      const { openExactPackWorkingFile }=await import('./workspace/pack-working-files');
      controller.ownBootstrapCleanup(mountRuntimeFrameInspector({
        startEngineWitness: input => game.startEngineWitness(input),
        stopEngineWitness: handle => game.stopEngineWitness(handle),
        listEngineWitness: handle => game.listEngineWitness(handle),
        pinEngineWitness: (handle, key) => game.pinEngineWitness(handle, key),
        getAppliedContent: () => game.getAppliedContent(),
        currentWitnessDeclaration: (table, key) => game.currentWitnessDeclaration(table, key),
        previewAuthorFilePack: recordId => game.previewAuthorFilePack(recordId),
      }, {document:controller.root.ownerDocument,author:()=>controller.workbenchContentRuntime,
        openExact:(author,copy,path,pointer,current)=>openExactPackWorkingFile(controller.editor.createAuthorFileActions(),author,copy,path,pointer,current)}));
      const devUI = window.__devUI = createDevNavigation(controller.developmentNavigationPort());
      const follow = async (request: unknown) => {
        if (request === undefined) return;
        const result = await devUI.navigate(request);
        if (!result.ok && result.code !== 'superseded') {
          console.warn('[DevNavigation] URL navigation failed:', result.code, result.message);
          controller.toast.show(result.message, 'error');
        }
      };
      const onHash = () => { void follow(devNavigationRequestFromHash(window.location.hash)); };
      window.addEventListener('hashchange', onHash);
      controller.ownBootstrapCleanup(() => {
        window.removeEventListener('hashchange', onHash);
        if (window.__devUI === devUI) delete window.__devUI;
      });
      const request = devNavigationRequestFromHash(window.location.hash) ?? devNavigationRequestFromSearch(window.location.search);
      if (request !== undefined) {
        resumeSurface = false;
        await follow(request);
      }
    }
    if (resumeSurface && controller.editor.shouldResumeStartupSurface()) {
      try {
        await loadSurfaceStyles('story');
        controller.editor.restoreStartupSurface();
      } catch (error) {
        // A missing editor surface must not block the already restored game.
        console.warn('[Startup] 编辑器界面恢复失败，已保留游戏界面。', error);
      }
    }
    await nextPaint();
    document.querySelector('#startup-shell')?.remove();
    window.__startupShell?.finish();
  } catch (error) {
    try {
      if (runtime) runtime.dispose(() => mounted?.destroy());
      else mounted?.destroy();
    } catch (cleanupError) { console.warn('[Startup] 运行与界面资源清理失败', cleanupError); }
    try { await closeStore?.(); } catch (cleanupError) { console.warn('[Startup] 存储关闭失败', cleanupError); }
    if (window.__ui === mounted) delete window.__ui;
    console.error('[Startup] 游戏启动失败：', error);
    window.__startupShell?.fail(activePhase, error);
    const skip = document.querySelector<HTMLButtonElement>('#startup-skip-directory');
    if (skip && directoryConflict?.(error)) {
      skip.hidden = false;
      skip.onclick = () => {
        sessionStorage.setItem(skipKey, '1');
        window.location.reload();
      };
    }
    throw error;
  }
}

const startup=new PlayerStartup();
export function startPlayer():Promise<void>{return startup.start(boot);}
void startPlayer().catch(()=>{});
