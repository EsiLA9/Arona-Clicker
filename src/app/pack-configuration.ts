import type { PackCatalogReadModel } from '../arona-clicker/contracts';
import type { PackConfigurationSession } from '../arona-clicker/services/runtime/pack-configuration-session';

export function connectPackConfiguration(session: PackConfigurationSession, host: Partial<PackCatalogReadModel>): (() => void) | undefined {
  const synchronize = () => {
    const entries = host.getPackCatalog?.().entries;
    if (entries) session.synchronize(entries, host.getPackConfiguration?.());
  };
  synchronize();
  return host.subscribePackLibrary?.(synchronize);
}
