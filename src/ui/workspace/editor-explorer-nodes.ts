import type { PicDef } from '../../data-services/contracts/pic';
import type { EditorResourceRef } from './editor-resource-request';
import type { EditorEntryIconType } from '../components/shared/editor-entity-icon';

export interface EditorExplorerNodePresentation {
  readonly kind?: string;
  readonly entryType?: EditorEntryIconType;
  readonly auxiliaryLabel?: string;
  readonly auxiliaryTone?: string;
  readonly tooltip?: string;
  readonly entityAddress?: string;
  readonly setting?: { record: string; key: string };
  readonly sender?: { id: string; avatar: string };
  readonly picturePreview?: {
    readonly key: string;
    readonly url?: string;
    readonly unavailable?: boolean;
    readonly tintable?: boolean;
    readonly definition?: PicDef;
  };
  readonly markers?: readonly string[];
}

export interface EditorExplorerNodeAction {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly disabledReason?: string;
  readonly resource?: EditorResourceRef;
  readonly sourceKey?: string;
  readonly run?: (root: HTMLElement) => void;
}

/** A position is scoped to its view. A resource can appear at several positions. */
export interface EditorExplorerNode {
  readonly placementKey: string;
  readonly parentKey?: string;
  readonly folder?: { readonly mount?: 'on-expand'; readonly iconKind?: string };
  readonly resource?: EditorResourceRef;
  readonly resourceActionLabel?: string;
  readonly openDisabledReason?: string;
  readonly sourceKey?: string;
  readonly label: string;
  readonly searchableText: readonly string[];
  readonly filterValues?: Readonly<Record<string, string | readonly string[]>>;
  readonly presentation?: EditorExplorerNodePresentation;
  readonly actions?: readonly EditorExplorerNodeAction[];
  readonly select?: (root: HTMLElement) => void;
  readonly selectDisabledReason?: string;
}

interface ExplorerPlacement {
  readonly key: string;
  readonly parentKey?: string;
  readonly folder: boolean;
}

interface ExplorerStructure {
  readonly placements: readonly ExplorerPlacement[];
  readonly childKeys: ReadonlyMap<string | undefined, readonly string[]>;
}

export interface EditorExplorerIndex {
  readonly byKey: ReadonlyMap<string, EditorExplorerNode>;
  children(parentKey?: string): readonly EditorExplorerNode[];
  candidates(resourceKey: string, sourceKey?: string): readonly EditorExplorerNode[];
}

function buildExplorerStructure(nodes: readonly EditorExplorerNode[]): ExplorerStructure {
  const placements = nodes.map(node => ({ key: node.placementKey, parentKey: node.parentKey, folder: Boolean(node.folder) }));
  const byKey = new Map<string, ExplorerPlacement>();
  const childKeys = new Map<string | undefined, string[]>();
  for (const row of placements) {
    if (byKey.has(row.key)) throw new Error("Duplicate Explorer placement: " + row.key);
    byKey.set(row.key, row);
    const siblings = childKeys.get(row.parentKey) ?? [];
    siblings.push(row.key);
    childKeys.set(row.parentKey, siblings);
  }

  const validated = new Set<string>();
  for (const row of placements) {
    if (validated.has(row.key)) continue;
    const trail = new Set<string>();
    let current: ExplorerPlacement | undefined = row;
    while (current && !validated.has(current.key)) {
      if (trail.has(current.key)) throw new Error("Cyclic Explorer placement: " + current.key);
      trail.add(current.key);
      if (current.parentKey === undefined) break;
      const parent: ExplorerPlacement | undefined = byKey.get(current.parentKey);
      if (!parent?.folder) throw new Error("Invalid Explorer parent: " + current.parentKey + " for placement: " + current.key);
      current = parent;
    }
    for (const key of trail) validated.add(key);
  }
  return { placements, childKeys };
}

const noExplorerNodes: readonly EditorExplorerNode[] = [];

function bindExplorerPayload(structure: ExplorerStructure, nodes: readonly EditorExplorerNode[]): EditorExplorerIndex {
  const byKey = new Map<string, EditorExplorerNode>();
  for (const node of nodes) byKey.set(node.placementKey, node);
  const childNodes = new Map<string | undefined, readonly EditorExplorerNode[]>();
  let byResource: Map<string, EditorExplorerNode[]> | undefined;
  return {
    byKey,
    children: parentKey => {
      const keys = structure.childKeys.get(parentKey);
      if (!keys) return noExplorerNodes;
      let children = childNodes.get(parentKey);
      if (!children) {
        children = keys.map(key => byKey.get(key)!);
        childNodes.set(parentKey, children);
      }
      return children;
    },
    candidates: (resourceKey, sourceKey) => {
      if (!byResource) {
        byResource = new Map();
        for (const node of nodes) if (node.resource) {
          const positions = byResource.get(node.resource.resourceKey) ?? [];
          positions.push(node);
          byResource.set(node.resource.resourceKey, positions);
        }
      }
      const candidates = byResource.get(resourceKey) ?? [];
      return sourceKey === undefined ? candidates : candidates.filter(node => node.sourceKey === sourceKey);
    },
  };
}

export function indexEditorExplorer(nodes: readonly EditorExplorerNode[]): EditorExplorerIndex {
  return bindExplorerPayload(buildExplorerStructure(nodes), nodes);
}

/** The mounted view owns this cache. A supplied snapshot is immutable while retained. */
export class EditorExplorerStructureCache {
  private current?: { nodes: readonly EditorExplorerNode[]; structure: ExplorerStructure; index: EditorExplorerIndex };
  private builds = 0;
  private checkedPlacements = 0;

  get structureBuilds(): number { return this.builds; }
  get topologyChecks(): number { return this.checkedPlacements; }

  resolve(nodes: readonly EditorExplorerNode[]): EditorExplorerIndex {
    if (this.current?.nodes === nodes) return this.current.index;
    let structure = this.current?.structure;
    const sameTopology = structure?.placements.length === nodes.length && nodes.every((node, offset) => {
      this.checkedPlacements++;
      const row = structure!.placements[offset]!;
      return node.placementKey === row.key && node.parentKey === row.parentKey && Boolean(node.folder) === row.folder;
    });
    if (!structure || !sameTopology) {
      structure = buildExplorerStructure(nodes);
      this.builds++;
    }
    const index = bindExplorerPayload(structure, nodes);
    this.current = { nodes, structure, index };
    return index;
  }

  clear(): void { this.current = undefined; }
}

export function chooseEditorExplorerPosition(candidates: readonly EditorExplorerNode[], preferredKey?: string): EditorExplorerNode | undefined {
  return candidates.find(node => node.placementKey === preferredKey) ?? candidates[0];
}
