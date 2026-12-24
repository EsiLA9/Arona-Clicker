import type { DevelopmentCommands } from '../contracts/runtime/development-commands';
import type { VariantTrainingPort } from '../contracts/character/variant-training';

interface GrantCatalog {
  readonly loadedModNames: ReadonlySet<string>;
  readonly resourceDefinitions: ReadonlyMap<string, {readonly label: string}>;
  readonly characterVariants: ReadonlyMap<string, {readonly id: string; readonly displayName?: string; readonly name: string}>;
  readonly spots: ReadonlyMap<string, {readonly name: string}>;
  resourceDefinitionOwnerOf(id: string): string | undefined;
  characterVariantOwnerOf(id: string): string | undefined;
  spotOwnerOf(id: string): string | undefined;
}
interface DevelopmentOwnerPorts {
  assertOwner(): void;
  busy(): boolean;
  quarantined(): boolean;
  currentAreaContext: DevelopmentCommands['currentAreaContext'];
  hasCharacter: DevelopmentCommands['hasCharacter'];
  spotLevel: DevelopmentCommands['spotLevel'];
  catalog(): GrantCatalog;
  grantResource: DevelopmentCommands['grantResource'];
  raiseSpotLevel: DevelopmentCommands['raiseSpotLevel'];
  grantCharacter: DevelopmentCommands['grantCharacter'];
  readonly training: VariantTrainingPort;
}

/** Do not hand the playground StateMutationService or a reference to the game. */
export function bindDevelopmentCommands(ports: DevelopmentOwnerPorts): DevelopmentCommands {
  const run = <T>(work: () => T): T => {
    ports.assertOwner();
    if (ports.busy()) throw new Error('游戏操作正在提交。');
    if (ports.quarantined()) throw new Error('当前游戏有未决操作，请先恢复。');
    return work();
  };
  const training = ports.training;
  return Object.freeze<DevelopmentCommands>({
    currentAreaContext: ports.currentAreaContext,
    hasCharacter: ports.hasCharacter,
    spotLevel: ports.spotLevel,
    findGrantTarget: (modId, typeId, itemId) => {
      const registry = ports.catalog();
      if (!registry.loadedModNames.has(modId)) return { error: `未加载 Datapack「${modId}」。` };
      const matches = (key: string, expectedType: 'resource' | 'spot') => {
        const [mod, kind, item, extra] = key.split(':');
        return Boolean(mod) && kind === expectedType && item === itemId && extra === undefined;
      };
      switch (typeId) {
        case 'resource':
          for (const [id, resource] of registry.resourceDefinitions) {
            if (matches(id, 'resource') && registry.resourceDefinitionOwnerOf(id) === modId) return { kind: 'resource', id, label: resource.label };
          }
          return { error: `Datapack「${modId}」中找不到资源定义「${itemId}」。` };
        case 'chara': {
          const variant = registry.characterVariants.get(itemId);
          return !variant || registry.characterVariantOwnerOf(itemId) !== modId
            ? { error: `Datapack「${modId}」中找不到角色定义「${itemId}」。` }
            : { kind: 'character', id: variant.id, label: variant.displayName || variant.name };
        }
        case 'spot':
          for (const [id, spot] of registry.spots) {
            if (matches(id, 'spot') && registry.spotOwnerOf(id) === modId) return { kind: 'spot', id, label: spot.name };
          }
          return { error: `Datapack「${modId}」中找不到 Spot 定义「${itemId}」。` };
        case 'area':
          return { error: '本地试玩台当前不支持 Area 投送。' };
        default:
          return { error: `不支持目标类别「${typeId}」；首期支持 resource、chara、spot。` };
      }
    },
    grantResource: (id, amount) => run(() => {
      if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('投送数量必须是非负安全整数。');
      return ports.grantResource(id, amount);
    }),
    raiseSpotLevel: id => run(() => ports.raiseSpotLevel(id)),
    grantCharacter: id => run(() => ports.grantCharacter(id)),
    variantTraining: Object.freeze({
      getView: () => training.getView(),
      preview: (...args: Parameters<typeof training.preview>) => run(() => training.preview(...args)),
      start: (...args: Parameters<typeof training.start>) => run(() => training.start(...args)),
      commitRound: (...args: Parameters<typeof training.commitRound>) => run(() => training.commitRound(...args)),
      save: () => run(() => training.save()),
      load: (...args: Parameters<typeof training.load>) => run(() => training.load(...args)),
    }),
  });
}
