import { defaultDatapack } from '../arona-clicker/content';
import { AronaClickerRuntime, type AronaClickerRuntimeOptions } from '../arona-clicker/runtime/runtime';
import type { OperationContentResolver } from '../arona-clicker/contracts/operation/operation-content-resolver';
import { createRegistryOperationContentResolver } from '../arona-clicker/services/operation/registry-operation-content-resolver';
import { createProductPackageLibrary } from '../arona-clicker/content/package-library';
import { PackConfigurationSession } from '../arona-clicker/services/runtime/pack-configuration-session';
import { connectPackConfiguration } from './pack-configuration';

export const DEFAULT_INIT_ID = 'base:init:schale_office';

export function createAppRuntimeWithLibrary(options: AronaClickerRuntimeOptions = {}) {
  const library = options.packageLibrary ?? createProductPackageLibrary(options.packStore, error => {
    game.devLog.record(`包库快照保存失败：${error instanceof Error ? error.message : String(error)}`,
      { source: 'datapack', level: 'error' });
  });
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
  let runtime: AronaClickerRuntime | null = null;
  let registryResolver: OperationContentResolver | null = null;
  const operationContentResolver: OperationContentResolver = {
    listEventIds() {
      if (runtime) registryResolver ??= createRegistryOperationContentResolver(runtime.registry);
      const ids = [
        ...(options.operationContentResolver?.listEventIds?.() ?? []),
        ...(registryResolver?.listEventIds?.() ?? []),
      ];
      return [...new Set(ids)];
    },
    resolve(eventId) {
      const customContent = options.operationContentResolver?.resolve(eventId);
      if (customContent) return customContent;
      if (runtime) {
        registryResolver ??= createRegistryOperationContentResolver(runtime.registry);
        const registryContent = registryResolver.resolve(eventId);
        if (registryContent) return registryContent;
      }
      return null;
    },
  };
  runtime = new AronaClickerRuntime({ ...options, operationContentResolver });
  return runtime;
}

export function loadDefaultDatapack(runtime: AronaClickerRuntime): void {
  // base 已由 AronaClickerRuntime 作为内置数据包登记进 PackManager；
  // 产品启动统一从启用集应用，确保包库、Registry 与运行时来源一致。
  if (!runtime.restoreAppliedWorkspace()) runtime.applyEnabledPacks();
}

export { defaultDatapack };
