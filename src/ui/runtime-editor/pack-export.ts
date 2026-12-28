import { planEntityFragments } from '../../data-services/datapack/entity-file-layout';
import { DATAPACK_LIST_FIELDS } from '../../data-services/datapack/fragment-parser';
import { generateAuthorFiles } from '../../data-services/datapack/pack-authoring-source';
import { declarationOrder } from '../../data-services/datapack/declarations';
import { ENTITY_TYPES, parseEntityId } from '../../engine/core/entity-id';
import { parseTagRef } from '../../engine/core/tag';
import {
  buildAuthoringDef,
  getContentPolicy,
  validateAuthoringInput,
  type AuthoringValidationContext,
} from '../../data-services/authoring/content-policy';
import { validateDatapack } from '../../data-services/registry/registry-validate';
import {
  jsonArchiveEntry,
  type ArchivePlan,
  type ArchiveWriter,
  ZipArchiveWriter,
} from '../../data-services/archive/archive-writer';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { AreaDef, InitDef, SpotDef } from '../../data-services/contracts/world';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import type { EnhancementDef } from '../../data-services/contracts/enhancement';
import type { PackManifest } from '../../data-services/datapack/manifest';
import {
  runtimeEditorDefinitionSuspensions,
  runtimeEditorDefinitions,
  type RuntimeDatapackEditorState,
  type RuntimeEditorContentKind,
  type RuntimeEditorDefinitionDraft,
  type RuntimeEditorSpotDraft,
} from './state';

const EXPORTABLE_CONTENT_KINDS: readonly RuntimeEditorContentKind[] = ['inits', 'areas', 'areaMaps', 'spots', 'enhancements'];

export interface RuntimeEditorPackExportContext extends AuthoringValidationContext {
  readonly initIds?: ReadonlySet<string>;
  readonly areaIds?: ReadonlySet<string>;
  /** 编辑态数据包的原始完整内容；编辑器只覆盖可编辑四类，其余表原样保留。 */
  readonly sourceDatapack?: Datapack;
  readonly sourceImages?: readonly {path:string;url:string}[];
  /** 重导出时保留原包的显示颜色。 */
  readonly sourceManifest?: Pick<PackManifest, 'color'>;
}

export interface RuntimeEditorPackExportDiagnostic {
  readonly code: string;
  readonly path: string;
  readonly message: string;
}

export interface RuntimeEditorPackArchive {
  readonly plan: ArchivePlan;
  readonly manifest: PackManifest;
  readonly datapack: Datapack;
  readonly images: readonly {path:string;url:string}[];
  readonly filename: string;
  readonly counts: Readonly<Record<string, number>>;
}

export type RuntimeEditorPackExportResult =
  | { readonly ok: true; readonly archive: RuntimeEditorPackArchive }
  | { readonly ok: false; readonly diagnostics: readonly RuntimeEditorPackExportDiagnostic[] };

export function compileRuntimeEditorPack(
  editor: RuntimeDatapackEditorState,
  context: RuntimeEditorPackExportContext = {},
): RuntimeEditorPackExportResult {
  const diagnostics: RuntimeEditorPackExportDiagnostic[] = [];
  if (!/^[a-z0-9-]+$/.test(editor.modName)) {
    diagnostics.push({ code: 'invalid-mod-name', path: 'modName', message: 'modName 只能包含小写字母、数字和连字符。' });
  }
  if (!editor.displayName.trim()) {
    diagnostics.push({ code: 'invalid-field', path: 'displayName', message: 'Mod 显示名称不能为空。' });
  }
  if (!editor.version.trim()) {
    diagnostics.push({ code: 'invalid-field', path: 'version', message: 'Mod 版本不能为空。' });
  }
  if (diagnostics.length > 0) return { ok: false, diagnostics };

  const compiled: Record<RuntimeEditorContentKind, unknown[]> = {
    inits: [],
    areas: [],
    areaMaps: [],
    spots: [],
    enhancements: [],
  };
  for (const kind of EXPORTABLE_CONTENT_KINDS) {
    const policy = getContentPolicy(kind);
    if (!policy) continue;
    const suspended = new Set(runtimeEditorDefinitionSuspensions(editor, kind));
    for (const definition of runtimeEditorDefinitions(editor, kind)) {
      if (suspended.has(definition.idName)) continue;
      const path = kind + '.' + definition.idName;
      if (kind === 'spots') {
        const spot = definition as RuntimeEditorSpotDraft;
        if (spot.unsupportedFunctionalityIds?.length) {
          diagnostics.push({
            code: 'unsupported-round-trip',
            path: path + '.functionalities',
            message: 'Spot 含无法无损导出的资源功能：' + spot.unsupportedFunctionalityIds.join('、'),
          });
          continue;
        }
        if (spot.unsupportedPaymentOptionPaths?.length) {
          diagnostics.push({
            code: 'unsupported-round-trip',
            path: path + '.purchaseOptions',
            message: 'Spot 含无法无损导出的支付方案：' + spot.unsupportedPaymentOptionPaths.join('、'),
          });
          continue;
        }
      }
      const input = authoringInput(policy, definition);
      const problem = validateAuthoringInput(policy, input, context);
      if (problem) {
        diagnostics.push({ code: problem.code, path: problem.path ?? path, message: problem.message });
        continue;
      }
      try {
        compiled[kind].push(buildAuthoringDef(policy, editor.modName, input));
      } catch (error) {
        diagnostics.push({
          code: 'invalid-content',
          path,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }
  if (diagnostics.length > 0) return { ok: false, diagnostics };

  const datapack: Datapack = {
    ...(context.sourceDatapack ? structuredClone(context.sourceDatapack) : {}),
    modName: editor.modName,
    name: editor.displayName,
    version: editor.version,
    inits: compiled.inits as InitDef[],
    areas: compiled.areas as AreaDef[],
    areaMaps: compiled.areaMaps as AreaMapDef[],
    spots: compiled.spots as SpotDef[],
    enhancements: compiled.enhancements as EnhancementDef[],
    activeStories: context.sourceDatapack?.activeStories ? structuredClone(context.sourceDatapack.activeStories) : [],
    passiveStories: context.sourceDatapack?.passiveStories ? structuredClone(context.sourceDatapack.passiveStories) : [],
    stories: context.sourceDatapack?.stories ? structuredClone(context.sourceDatapack.stories) : [],
    items: context.sourceDatapack?.items ? structuredClone(context.sourceDatapack.items) : [],
    funcletDefs: context.sourceDatapack?.funcletDefs ? structuredClone(context.sourceDatapack.funcletDefs) : [],
    characters: context.sourceDatapack?.characters ? structuredClone(context.sourceDatapack.characters) : [],
  };
  try {
    validateDatapack(datapack, {
      initIds: context.initIds,
      areaIds: context.areaIds,
    });
  } catch (error) {
    diagnostics.push({
      code: 'invalid-pack',
      path: 'datapack',
      message: error instanceof Error ? error.message : String(error),
    });
  }
  if (diagnostics.length > 0) return { ok: false, diagnostics };

  const dependencies = [...collectDependencyModNames(datapack)]
    .filter(modName => modName !== editor.modName)
    .sort((left, right) => left.localeCompare(right, 'en'));
  const manifest: PackManifest = {
    modName: editor.modName,
    name: editor.displayName,
    version: editor.version,
    ...(editor.author.trim() ? { author: editor.author.trim() } : {}),
    ...(context.sourceManifest?.color ? { color: context.sourceManifest.color } : {}),
    dependencies,
  };
  let planEntries;
  try { planEntries = planEntityFragments(datapack).map(({path,value})=>jsonArchiveEntry(path,value)); }
  catch(error) { return {ok:false,diagnostics:[{code:'invalid-pack',path:'datapack',message:String(error)}]}; }

  manifest.formatVersion = 2;
  manifest.definitions = planEntries.map(entry => entry.path);
  manifest.order = declarationOrder(datapack);
  planEntries.unshift(jsonArchiveEntry('datapack.json', manifest));

  const counts: Record<string, number> = {};
  for (const field of DATAPACK_LIST_FIELDS) {
    const value = datapack[field];
    if (Array.isArray(value) && value.length > 0) counts[field] = value.length;
  }

  return {
    ok: true,
    archive: {
      plan: { entries: planEntries },
      manifest,
      datapack,
      images: context.sourceImages ?? [],
      filename: safeFilePart(editor.modName) + '-' + safeFilePart(editor.version) + '.zip',
      counts,
    },
  };
}

export async function writeRuntimeEditorPack(
  archive: RuntimeEditorPackArchive,
  writer: ArchiveWriter = new ZipArchiveWriter(),
): Promise<Uint8Array> {
  const {manifest,datapack,images}=archive;
  const files=await generateAuthorFiles({id:manifest.modName+'@'+manifest.version,manifest,datapack,images,sourceKind:'bundle',importedAt:0});
  return writer.write({entries:await Promise.all(files.map(async file=>({path:file.path,content:new Uint8Array(await file.bytes.arrayBuffer())})))});
}

function authoringInput(policy: NonNullable<ReturnType<typeof getContentPolicy>>, definition: RuntimeEditorDefinitionDraft): Record<string, unknown> {
  const raw = definition as unknown as Record<string, unknown>;
  const input: Record<string, unknown> = {};
  for (const field of policy.fields) {
    if (raw[field.key] !== undefined) input[field.key] = raw[field.key];
  }
  for (const extension of policy.extensions ?? []) {
    if (raw[extension.inputKey] !== undefined) input[extension.inputKey] = raw[extension.inputKey];
  }
  return input;
}

function collectDependencyModNames(value: unknown): Set<string> {
  const dependencies = new Set<string>();
  const visit = (current: unknown): void => {
    if (typeof current === 'string') {
      const entity = parseEntityId(current);
      if (entity && ENTITY_TYPES.has(entity.type)) dependencies.add(entity.mod);
      const tag = parseTagRef(current);
      if (tag) dependencies.add(tag.modName);
      return;
    }
    if (Array.isArray(current)) {
      for (const item of current) visit(item);
      return;
    }
    if (current && typeof current === 'object') {
      for (const item of Object.values(current)) visit(item);
    }
  };
  visit(value);
  return dependencies;
}

function safeFilePart(value: string): string {
  return value.trim().replace(/[^a-zA-Z0-9._-]+/g, '-') || 'runtime-mod';
}
