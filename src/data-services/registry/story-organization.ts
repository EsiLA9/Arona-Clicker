import type { CharacterVariantDef } from '../contracts/character-variant';
import type { OrganizedStoryDirectory, StoryDirectoryPosition } from '../contracts/story-organization';

type Registered = { readonly modName: string; readonly definition: OrganizedStoryDirectory };
type Variant = Pick<CharacterVariantDef, 'displayName' | 'avatar'> & { readonly modName: string };
type Catalog = {
  readonly initOwners: ReadonlyMap<string, string>;
  readonly variants: ReadonlyMap<string, Variant>;
  readonly pictureOwners: ReadonlyMap<string, string>;
  readonly themeOwners: ReadonlyMap<string, string>;
  /** The existing resolved manifest dependency relation, not a new capability. */
  canReference(from: string, to: string): boolean;
};
type Resolved = {
  readonly record: Registered;
  readonly depth: number;
  readonly variantId?: string;
};
type Request = {
  readonly entryId: string;
  readonly modName: string;
  readonly initId: string;
  readonly activation: { readonly kind: 'affection'; readonly variantId: string }
    | { readonly kind: 'active' | 'random' };
  readonly directoryId?: string;
};

function reject(id: string, field: string, reason: string): never {
  throw new Error(id + '#/' + field + ': ' + reason);
}

function checkRef(catalog: Catalog, owner: string, target: string | undefined, id: string, field: string) {
  if (!target || (owner !== target && !catalog.canReference(owner, target))) reject(id, field, '引用不存在或缺少数据包依赖');
}

const directoryKeys = new Set(['id', 'initId', 'name', 'description', 'coverPicId', 'themeDesignId',
  'order', 'public', 'acceptExternalEntries', 'type', 'role', 'parent']);

function checkDefinition(record: Registered, catalog: Catalog) {
  const { definition: d, modName } = record;
  const idParts = typeof d.id === 'string' ? d.id.split(':') : [];
  if (idParts.length !== 3 || idParts[0] !== modName || idParts[1] !== 'story-directory' || !/^[a-z0-9_-]+$/.test(idParts[2]!))
    reject(String(d.id), 'id', '目录须使用本 Mod 的稳定 story-directory ID');
  for (const k of Object.keys(d)) if (!directoryKeys.has(k)) reject(d.id, k, '不支持的目录字段');
  checkRef(catalog, modName, catalog.initOwners.get(d.initId), d.id, 'initId');
  if (typeof d.name !== 'string' || !d.name.trim()) reject(d.id, 'name', '名称必填');
  if (d.order !== undefined && !Number.isFinite(d.order)) reject(d.id, 'order', '排列值须为有限数字');
  if (d.description !== undefined && typeof d.description !== 'string') reject(d.id, 'description', '简介须为文本');
  for (const k of ['public', 'acceptExternalEntries'] as const) {
    if (d[k] !== undefined && typeof d[k] !== 'boolean') reject(d.id, k, '须为布尔值');
  }
  if (d.coverPicId !== undefined) checkRef(catalog, modName, catalog.pictureOwners.get(d.coverPicId), d.id, 'coverPicId');
  if (d.themeDesignId !== undefined) checkRef(catalog, modName, catalog.themeOwners.get(d.themeDesignId), d.id, 'themeDesignId');
  const parent = d.parent;
  if (!parent || typeof parent !== 'object') reject(d.id, 'parent', '父级必填');
  const fields = Object.keys(parent);
  if (parent.kind === 'root' ? fields.length !== 1
    : parent.kind === 'directory' ? fields.length !== 2 || typeof parent.directoryId !== 'string'
    : parent.kind === 'variant' ? fields.length !== 2 || typeof parent.variantId !== 'string'
    : true) reject(d.id, 'parent', '父级引用无效');
}

/** Resolve declarations after all are collected. IDs, not presentation paths, own ancestry.
 * Independent rule implementation; the current registry is not switched until 1041 permits the coordinated contract adoption. */
export function buildStoryOrganization(records: readonly Registered[], catalog: Catalog) {
  const byId = new Map<string, Registered>();
  for (const record of records) {
    checkDefinition(record, catalog);
    if (byId.has(record.definition.id)) reject(record.definition.id, 'id', '重复目录 ID');
    byId.set(record.definition.id, record);
  }
  const resolved = new Map<string, Resolved>();
  const visiting = new Set<string>();
  function resolve(id: string): Resolved {
    const known = resolved.get(id);
    if (known) return known;
    if (visiting.has(id)) reject(id, 'parent', '目录循环');
    const record = byId.get(id);
    if (!record) reject(id, 'parent', '父目录不存在');
    visiting.add(id);
    const d = record.definition;
    let depth = 1, variantId: string | undefined;
    if (d.type === 'Main' && d.role === 'part' && d.parent.kind === 'root') {
      // A part hangs directly below this Init's Main root.
    } else if ((d.type === 'Main' && d.role === 'chapter' || d.type === 'Affection' && d.role === 'folder')
      && d.parent.kind === 'directory') {
      const parent = resolve(d.parent.directoryId);
      const p = parent.record.definition;
      if (parent.record.modName !== record.modName || p.initId !== d.initId || p.type !== d.type
        || d.type === 'Main' && p.role !== 'part' || d.type === 'Affection' && p.role !== 'folder')
        reject(id, 'parent', '父级跨 Init、Mod、类型或不符合合法层级');
      depth = parent.depth + 1;
      variantId = parent.variantId;
    } else if (d.type === 'Affection' && d.role === 'folder' && d.parent.kind === 'variant') {
      variantId = d.parent.variantId;
      checkRef(catalog, record.modName, catalog.variants.get(variantId)?.modName, id, 'parent/variantId');
      depth = 2; // root -> Variant -> author subfolder
    } else reject(id, 'role', '类型、层级与父级不匹配');
    const result = { record, depth, ...(variantId === undefined ? {} : { variantId }) };
    visiting.delete(id);
    resolved.set(id, result);
    return result;
  }
  for (const id of byId.keys()) resolve(id);

  const ordered = [...resolved.values()].sort((a,b)=>
    (a.record.definition.order ?? 0) - (b.record.definition.order ?? 0)
    || (a.record.definition.id < b.record.definition.id ? -1 : 1));

  /** Catalog of choices for Navi or import validation; there is no second rule in the UI. */
  function legalPositions(request: Omit<Request,'directoryId'>): readonly StoryDirectoryPosition[] {
    const { entryId, modName, initId, activation } = request;
    checkRef(catalog, modName, catalog.initOwners.get(initId), entryId, 'initId');
    const direct: StoryDirectoryPosition[] = [];
    let variantId: string | undefined;
    if (activation.kind === 'affection') {
      variantId = activation.variantId;
      checkRef(catalog, modName, catalog.variants.get(variantId)?.modName, entryId, 'activation/variantId');
      direct.push({kind:'variant',initId,type:'Affection',variantId});
    } else if (activation.kind !== 'active') {
      reject(entryId, 'activation', '本轮尚未裁定随机入口的合法组织类型');
    }
    return [...direct, ...ordered.flatMap(({record,variantId: directoryVariant})=>{
      const d = record.definition;
      if (d.initId !== initId || record.modName !== modName
          && (!d.acceptExternalEntries || !catalog.canReference(modName,record.modName))
        || (activation.kind === 'affection' ? d.type !== 'Affection' || directoryVariant !== variantId
          : d.type !== 'Main' || d.role !== 'chapter')) return [];
      return [{kind:'directory' as const,initId,type:d.type,directoryId:d.id}];
    })];
  }

  function selectPosition(request: Request): StoryDirectoryPosition {
    const options = legalPositions(request);
    if (request.directoryId !== undefined) {
      const chosen = options.find(option=>option.kind==='directory'&&option.directoryId===request.directoryId);
      return chosen ?? reject(request.entryId,'directoryId','目录不存在或不接纳该方式、角色、Init 或其他 Mod 入口');
    }
    // Affection has an explicitly determined default (direct), even when optional folders exist.
    if (options[0]?.kind === 'variant' || options.length === 1) return options[0]!;
    return reject(request.entryId,'directoryId',options.length ? '请选择一个合法目录' : '没有合法目录');
  }

  return {
    directories: (initId: string, type: OrganizedStoryDirectory['type'], variantId?: string) => ordered.filter(d=>
      d.record.definition.initId === initId && d.record.definition.type === type
      && (variantId === undefined || d.variantId === variantId)),
    legalPositions,
    selectPosition,
    variantDisplay(variantId: string, override: { name?: string; avatar?: string } = {}) {
      const variant = catalog.variants.get(variantId);
      if (!variant) reject(variantId, 'variantId', '角色变体不存在');
      return { name: override.name ?? variant.displayName, avatar: override.avatar ?? variant.avatar };
    },
  };
}
