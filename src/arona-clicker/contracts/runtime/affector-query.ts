import type { AffectorBundle } from '../../../engine/types/index';

export interface AffectorQueryPort {
  getMountBundle(instanceId: string): AffectorBundle | undefined;
  getActiveProvidedFunctions?(host:import('../../../engine/contracts/functionality-identity').FunctionalityHost):readonly import('../../../engine/contracts/provided-functionality').ActiveProvidedFunctionality[];
  getActiveInformationCapabilitySources?():ReadonlyMap<string,readonly string[]>;
  /** 当前 Active Affector 授权的图谱及其挂载来源；未实现时视为没有授权。 */
  getActiveGraphCapabilitySources?(): ReadonlyMap<string, readonly {
    nodeId: string;
    instanceId: string;
    label?: string;
    mountEntityId: string;
  }[]>;
  /** @deprecated 使用 getActiveGraphCapabilitySources 保留授权来源。 */
  getActiveGraphCapabilities?(): ReadonlySet<string>;
}
