import { defaultDatapack, DEFAULT_INIT_ID } from '../arona-clicker/content/default-datapack';
import { AronaClickerRuntime, type AronaClickerRuntimeOptions } from '../arona-clicker/runtime/runtime';
import { createProductPackageLibrary } from '../arona-clicker/content/package-library';
import { PackConfigurationSession } from '../arona-clicker/services/runtime/pack-configuration-session';
import { connectPackConfiguration } from './pack-configuration';
import type { Datapack } from '../data-services/contracts/datapack';

export function createAppRuntimeWithLibrary(options: AronaClickerRuntimeOptions = {}, localBase?: Datapack) {
  const library = options.packageLibrary ?? createProductPackageLibrary(options.packStore, error => {
    game.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`,
      { source: 'datapack', level: 'error' });
  },localBase);
  const game = createAppRuntime({ ...options, packageLibrary: library });
  const configuration = new PackConfigurationSession();
  try {
    connectPackConfiguration(configuration, game);
  } catch (error) {
    game.dispose();
    throw error;
  }
  return { library, configuration, game };
}

export function createAppRuntime(options: AronaClickerRuntimeOptions = {}): AronaClickerRuntime {
  return new AronaClickerRuntime(options);
}

export function loadDefaultDatapack(runtime: AronaClickerRuntime): void {
  // base 已由 AronaClickerRuntime 作为内置数据包登记进 PackManager；
  // 产品启动统一从启用集应用，确保包库、Registry 与运行时来源一致。
  if (!runtime.restoreAppliedWorkspace()) runtime.applyEnabledPacks();
}

export { defaultDatapack, DEFAULT_INIT_ID };
