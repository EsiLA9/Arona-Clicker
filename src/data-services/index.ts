export {
  loadDatapackFromZip,
  loadDatapackFromZipBuffer,
  loadDatapackFromZipFile,
  ZipLoadError,
} from './datapack/zip-loader';
export {
  ArchiveWriteError,
  ZipArchiveWriter,
  jsonArchiveEntry,
  normalizeArchivePath,
  serializeArchiveJson,
  validateArchivePlan,
  writeZipArchive,
} from './archive/archive-writer';
export type { ArchiveEntry, ArchiveEntryContent, ArchivePlan, ArchiveWriter } from './archive/archive-writer';
export { FolderPackSource, ZipPackSource } from './datapack/source';
export type { Datapack } from './contracts/datapack';
export type { AreaMapId, AreaMapNodeId, AreaMapDef, AreaMapNodeDef, AreaMapNodeAction, AreaMapEdgeDef } from './contracts/area-map';
export type {
  GameplayEncounterEnemyDef,
  GameplayEncounterItemActionDef,
  GameplayEncounterCompletionDef,
  GameplayEncounterDef,
  GameplayEncounterParticipantDef,
  GameplayEncounterActionCandidateDef,
  GameplayMapActionDef,
  GameplayMapActionResourceCostDef,
  GameplayMapActionTargetDef,
  GameplayMapDef,
  GameplayMapEdgeDef,
  GameplayMapInitialActorResourceDef,
  GameplayMapInitialPartyHpDef,
  GameplayMapInitialTeamResourceDef,
  GameplayMapNodeDef,
} from './contracts/gameplay-map';
export type { TagRef } from '../engine/core/tag';
export { isTagRef, parseTagRef, tagRef } from '../engine/core/tag';
export type { CharacterData } from './contracts/character-data';
export type { PicDef, PicId, PicKind, PicRefParts } from './contracts/pic';
export { parsePicId, isPicRef, buildPicId, isDirectUrl, isZipPicSrc, zipPathOf } from './contracts/pic';
export type { CharacterVariantDef } from './contracts/character-variant';
export type {
  EntityPresentationDef,
  EntityPresentationEntityType,
  EntityPresentationKey,
  EntityPresentationOption,
  EntityPresentationOverride,
  EntityPresentationValue,
} from './contracts/entity-presentation';
export type { CultivateCurveDef } from './contracts/cultivate-curve';
export type { AffectionConfigDef } from './contracts/affection-config';
export { effectiveDefMetadata, MISSING_DEF_TIME } from './contracts/common';
export type { DefMetadata, EffectiveDefMetadata, ResourceDisplayDef, TagDef, ResourceAmount } from './contracts/common';
export type { CostItem, PaymentOptionDef } from './contracts/cost';
export type { EntryEffectDef, InitDef, InitPurchaseError, InitPurchaseResult, AreaDef, SpotDef, SpotFunctionalityDef, LevelUpgradeDef } from './contracts/world';
export type { ShopDef, ShopSectionDef, ShopEntryDef, ShopOffer, ShopPrice, ShopCost, ShopStock, ShopPurchasePolicy, ShopPurchaseScope, ShopPurchaseRecord, ShopId } from './contracts/shop';
export type { PackEntry, PackSource } from './datapack/source';
export {
  createDefinitionDelta,
  createDraftLayer,
  createSourceLayer,
  definitionKeyId,
  deleteLocalDefinition,
  removeOverride,
  resolveDefinition,
  resumeDefinition,
  setDefinitionRecord,
  suspendDefinition,
} from './definition/definition-resolution';
export {
  resolveDefinitionReference,
  resolveOptional,
  resolveRequired,
} from './definition/definition-reference-resolution';
export { collectDefinitionDiagnostics } from './definition/definition-diagnostics';
export type {
  DefinitionChange,
  DefinitionDelta,
  DefinitionKey,
  DefinitionRecord,
  DefinitionRef,
  DefinitionResolution,
  DefinitionResolutionStatus,
  DefinitionSourceLayer,
  DefinitionSourceRef,
  DefinitionTable,
  DefinitionTombstone,
} from './definition/definition-types';
export type {
  DefinitionPolicyResolution,
  DefinitionReferenceResolution,
  ReferencePolicy,
  SymbolicReferenceResolution,
} from './definition/definition-reference-resolution';
export type {
  DefinitionReferenceDiagnosticInput,
  DefinitionDiagnostic,
  DefinitionDiagnosticCode,
} from './definition/definition-diagnostics';
export { parsePackManifest, ManifestError } from './datapack/manifest';
export type { PackManifest } from './datapack/manifest';
export { parseFragment, mergeFragments, FragmentParseError } from './datapack/fragment-parser';
export type { DatapackFragment, DatapackListField } from './datapack/fragment-parser';
export { DATAPACK_LIST_FIELDS } from './datapack/fragment-parser';
export { parsePack, parsePackFromZipBuffer, parsePackFromZipFile, PackParseError } from './datapack/pack-parser';
export type { ParsedPack } from './datapack/pack-parser';
export { PackManager, PackManagerError } from './datapack/pack-manager';
export { datapackPaneKey, packSlotKind, storedPackIdentity, toDatapackRecord, projectDatapackPanes } from './datapack/pack-manager';
export type {
  StoredPack,
  DatapackRecord,
  DatapackIdentity,
  DatapackPane,
  DatapackSelection,
  DatapackSlotKind,
  DatapackSelectionSlot,
  RuntimeApplyPlan,
  RuntimeApplyPlanEntry,
  PackManagerSnapshot,
  PackApplyTarget,
  PackDependencyStatus,
  PackDependencyHint,
  PackSourceKind,
  PackConflictCode,
} from './datapack/pack-manager';
export { PackManagerRepository, PackManagerCopyService, PackManagerExportService } from './datapack/datapack-services';
export type { DatapackRepository, DatapackCopyService, DatapackImportService, DatapackExportService, PackageInspection, PackageDiagnostic } from './datapack/datapack-services';
export { JsonPackSnapshotStore, IndexedDbPackSnapshotStore } from './datapack/pack-storage';
export type { PackSnapshotStore, AsyncPackSnapshotStore, PackageDirectorySnapshot } from './datapack/pack-storage';
export type { AuthorDirectoryChange, AuthorFile, AuthorFileCommit, AuthorPackRevision, AuthorPackRoot,
  AuthorRecoveryInput, AuthorVersion } from './datapack/pack-file-storage';
export { SaveSystem } from './persistence/storage';
export { LocalStorageAdapter } from './persistence/storage-adapter';
export type { StorageAdapter } from './persistence/storage-adapter';
export { ImageStore } from './assets/image-store';
export type { ResolvedImageEntry } from './assets/image-store';
export { resolvePicSrc, resolveDefSrc } from './assets/pic-resolver';
export type { PicDefinitionMap } from './assets/pic-resolver';
export { PicService } from './assets/pic-service';
export { Registry, RegistryError } from './registry/registry';
export { createRuntimeContentBrowser, filterRuntimeContentDefinitions } from './registry/runtime-content-browser';
export type { RuntimeContentBrowserQueryPort, RuntimeContentBrowserView, RuntimeContentDefinitionDetail, RuntimeContentDefinitionSummary, RuntimeContentKindDescriptor, RuntimeContentLoadedMod, RuntimeContentReferenceDiagnostic, RuntimeDefinitionRef } from './contracts/runtime-content-browser';
export type { RegistrySpotMutation, RegistrySpotMutationReceipt } from './registry/registry';
export type { RegistryAreaMapMutation, RegistryAreaMapMutationBatchReceipt, RegistryAreaMapMutationReceipt, RegistryAreaMutation, RegistryAreaMutationReceipt, RegistryInitMutation, RegistryInitMutationReceipt } from './registry/registry';
export {
  applyAuthoringMutation,
  authoringDefId,
  authoringEntityId,
  buildAuthoringDef,
  cloneAuthoringDef,
  encodedAuthoringFieldValue,
  getContentPolicy,
  getFieldMaterialization,
  getWritableField,
  inputFieldPath,
  isAbsentAuthoringValue,
  isContentAuthorable,
  isNumericAuthoringKind,
  listContentPolicies,
  policyFieldConsumers,
  validateAuthoringFieldValue,
  validateAuthoringInput,
} from './authoring/content-policy';
export { CONTENT_POLICIES, SPOT_CONTENT_POLICY } from './authoring/content-policies';
export { createAuthoringProjectIndex } from './authoring/authoring-project-index';
export type { AuthoringDeclaration, AuthoringProjectIndex, AuthoringProjectSource } from './authoring/authoring-project-index';
export type {
  AuthoringMutationReceipt,
  AuthoringMutationRequest,
  AuthoringProblem,
  AuthoringProblemCode,
  ContentApplyStrategy,
  ContentAuthoringPolicy,
  ContentKey,
  ContentStatePolicy,
  FieldConsumer,
  FieldInvalidation,
  FieldMaterialization,
  PaymentCostDraft,
  PaymentOptionDraft,
  WritableFieldDef,
  WritableFieldKind,
} from './authoring/content-policy-types';
export { validateDatapack } from './registry/registry-validate';
