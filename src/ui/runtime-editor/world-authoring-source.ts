import type { ProjectRead } from '../../data-services/datapack/project-source';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { AreaDef, InitDef, SpotDef } from '../../data-services/contracts/world';
import type { WorldCatalog } from './world-browser-provider';

export interface WorldAuthoringSource {
  packRecordId: string;
  sourceKey: string;
  label: string;
  project: ProjectRead;
  catalog: WorldCatalog;
  authoringIndex?: AuthoringProjectIndex;
  diagnostics: readonly { path: string; message: string }[];
  authoringDiagnostics?: readonly string[];
}

export function worldCatalogFromProject(project: ProjectRead): WorldCatalog {
  const inits = new Map<string, InitDef>();
  const areas = new Map<string, AreaDef>();
  const spots = new Map<string, SpotDef>();
  for (const row of project.definitions) {
    const value = row.value && typeof row.value === 'object' && !Array.isArray(row.value)
      ? row.value as Record<string, unknown> : undefined;
    if (!value || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string') continue;
    const displayable = { ...value, description: typeof value.description === 'string' ? value.description : '' };
    if (row.table === 'inits' && Array.isArray(value.defaultAreas) && value.defaultAreas.every(id => typeof id === 'string')) {
      inits.set(value.id, displayable as unknown as InitDef);
    } else if (row.table === 'areas' && typeof value.initId === 'string' && Array.isArray(value.defaultSpots)
      && value.defaultSpots.every(id => typeof id === 'string')) {
      areas.set(value.id, displayable as unknown as AreaDef);
    } else if (row.table === 'spots' && typeof value.areaId === 'string') {
      spots.set(value.id, displayable as unknown as SpotDef);
    }
  }
  return { inits, areas, spots };
}
