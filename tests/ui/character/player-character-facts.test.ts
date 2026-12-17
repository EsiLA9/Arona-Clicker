// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { createUIContext } from '../../../src/ui/runtime/context';
import { characterFacts } from '../../../src/ui/presentation/character-facts';
import { renderTalk, resolveStorySpeaker } from '../../../src/ui/components/story/story';
import { renderConversationColumnHeader } from '../../../src/ui/components/character/contacts';
import type { EntityPresentationKey } from '../../../src/data-services/contracts/entity-presentation';

const SECRET = 'locked-player-canary';
function fixture(world: string, overriding = false) {
  const game = new GameInstance();
  const pack = structuredClone(defaultDatapack);
  const variant = pack.characterVariants!.find(v => v.isDefault)!;
  variant.avatar = 'base:variant(pic):known-portrait';
  (pack.pics ??= []).push({id: variant.avatar, src: 'data:image/png;base64,a25vd24=', role: 'avatar'});
  delete variant.colorGroupId;
  variant.displayName = 'Shared public narrator label';
  variant.presentation = {
    default: { name: world, description: 'public description' },
    additions: [
      { id: 'on-stage', label: 'Stage name', override: { name: world + ' on stage' } },
      { id: SECRET + '-id', label: SECRET + '-label', override: { name: SECRET + '-name', description: SECRET + '-description' },
        availableWhen: { target: 'alwaysTrue', key: '', comparator: '==', value: 0 } },
    ],
  };
  if (overriding) {
    const winner = { ...variant, presentation: { ...variant.presentation, default: { name: world + ' effective', description: 'override' } } };
    game.init([pack, { modName: 'player-presentation-overlay', name: 'Player presentation overlay', version: '1.0.0',
      inits: [], areas: [], spots: [], enhancements: [], activeStories: [], passiveStories: [], stories: [], items: [],
      funcletDefs: [], characters: [], characterVariants: [winner] }]);
  } else game.init([pack]);
  game.inits.resumeInit('base:init:schale_office');
  return { game, variant, key: `variant:${variant.id}` as EntityPresentationKey };
}

it('keeps a free Story label separate from explicit effective identity and rejects unowned contacts', () => {
  const { game, variant } = fixture('First World');
  try {
    const ctx = createUIContext(game);
    expect(resolveStorySpeaker(game, { speaker: variant.displayName }).variantId).toBeUndefined();
    expect(resolveStorySpeaker(game, { speaker: variant.id }).variantId).toBe(variant.id);
    expect(renderTalk(ctx, { kind: 'talk', speaker: variant.displayName, text: 'Letter', marks: {} })).not.toContain('data:image/png;base64,a25vd24=');
    expect(renderTalk(ctx, { kind: 'talk', characterId: variant.id, displayName: 'Signed name', text: 'Letter', marks: {} }))
      .toContain('data:image/png;base64,a25vd24=');
    expect(ctx.nameOf('character', variant.proto)).toBe('First World');
    expect(renderConversationColumnHeader(ctx, variant.id)).toBe('');
    expect(characterFacts(game, { kind: 'variant', id: variant.id }, 'scene')?.description).toBeUndefined();
  } finally { game.dispose(); }
});

it('updates both real hosts, withholds locked metadata, and keeps worlds and lifetimes separate', async () => {
  const { game, variant, key } = fixture('First World');
  const other = fixture('Other World', true);
  game.mutations.acquireCharacter(variant.id, 'story');
  other.game.mutations.acquireCharacter(variant.id, 'story');
  const roots = Array.from({length: 3}, () => document.body.appendChild(document.createElement('main')));
  const [left, right, isolated] = [new UIController(game, roots[0]!), new UIController(game, roots[1]!), new UIController(other.game, roots[2]!)];
  try {
    for (const ui of [left, right, isolated]) {
      ui.mount();
      ui.openCharacterWorkspace(variant.id);
      ui.render();
    }
    const name = (ui: UIController) => ui.root.querySelector('.char-panel h3')?.textContent;
    expect([name(left), name(right), name(isolated)]).toEqual(['First World', 'First World', 'Other World effective']);
    for (const ui of [left, right, isolated]) {
      expect(ui.root.querySelector('.entity-presentation-option.locked')?.textContent).toBe('???');
      expect(ui.root.innerHTML).not.toContain(SECRET);
    }
    expect(game.entityPresentation.options(game.state, key).find(option => !option.available)).toEqual({ available: false });
    expect(characterFacts(isolated.game, { kind: 'variant', id: variant.id }, 'owned')?.sourceModName).toBe('player-presentation-overlay');
    expect(characterFacts(left.game, { kind: 'variant', id: variant.id }, 'owned')?.sourceModName).toBe('base');
    const publish = (op: 'setEntityPresentation' | 'clearEntityPresentation') =>
      game.eventBus.publishObservation({ type: 'entityPresentationEffectRequested', effect: { op, target: key,
        value: { optionId: 'on-stage', owner: 'fixture', lifetime: 'manual' } } });
    publish('setEntityPresentation');
    await Promise.resolve();
    expect([name(left), name(right), name(isolated)]).toEqual(['First World on stage', 'First World on stage', 'Other World effective']);
    expect(createUIContext(game).nameOf('character', variant.proto)).toBe('First World on stage');
    left.destroy();
    publish('clearEntityPresentation');
    await Promise.resolve();
    expect([name(right), name(isolated)]).toEqual(['First World', 'Other World effective']);
  } finally {
    for (const ui of [left, right, isolated]) ui.destroy();
    for (const root of roots) root.remove();
    game.dispose();
    other.game.dispose();
  }
});
