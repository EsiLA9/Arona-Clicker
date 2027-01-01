import type { PaintColor, Role } from '../../engine/contracts/theme-palette';

/** Only the existing gameplay components are author-selectable. Preview-only
 * roaming/confrontation kinds are deliberately not part of the author schema. */
export interface PlaySlots {
  hud?: { kind: 'gameHud' };
  'left.hero'?: { kind: 'areaHero' };
  'left.body'?: { kind: 'areaNavigation' };
  'center.header'?: { kind: 'areaTitle'; title?: string } | { kind: 'hidden' };
  'center.body'?: { kind: 'chat' };
  'center.action'?: { kind: 'storyClick' };
  'right.body'?: { kind: 'facilities' };
}

export type PlayArt = 'none' | { picId: string; focus?: [number, number] };
export interface PlayPresentationFields {
  /** @ref themes */
  themeId?: string;
  /** @ref colorGroups */
  colorId?: string;
  roles?: Partial<Record<Role, PaintColor>>;
  art?: { areaHero?: PlayArt; areaInnerHero?: PlayArt };
  slots?: PlaySlots;
}
export interface PlayPresentation extends PlayPresentationFields {
  /** @ref views */
  viewId?: string;
}
export interface PlayViewDef extends PlayPresentationFields {
  id: string;
  name: string;
}
