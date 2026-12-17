import { Resource } from '../types/ids';
import type { ResourceDefinition } from '../../data-services/contracts/common';

export const baseResourceDefinitions: ResourceDefinition[] = [
  { resourceId: Resource.Credit, wallet: 'InitRun', label: '信用点', order: 0 },
  { resourceId: Resource.Pyroxene, wallet: 'Global', label: '青辉石', detailLabel: '青辉石', showWhen: 'hasAmount', order: 10 },
];
