import type { PicId } from './pic';

/** The finite Gameplay-B route declaration. Every key except Character IDs is local to this route. */
export type TripUnitKind = 'student' | 'enemy' | 'openable' | 'information' | 'doubt' | 'exercise';
export type TripEffectKind = '伤害' | '护盾' | '治疗量' | '调查力' | '观察力' | '说服力';
export type TripBuffKind = 'shield' | 'weakness';
export type TripFinish = '击杀' | '击退' | '恢复满' | '打开' | '查明' | '释疑';
export type TripCardRow = 'any' | 'front' | 'back';
export type TripSkin = 'standard' | 'debate' | 'baseball';
export type TripOutcome = 'success' | 'timeout' | 'failure';

export type TripGoal =
  | { readonly kind: 'targets'; readonly targets: readonly string[]; readonly any?: boolean; readonly limit: number; readonly timeout: 'timeout' | 'failure'; readonly defeat?: 'timeout' }
  | { readonly kind: 'rest'; readonly limit: number }
  | { readonly kind: 'end' };

export interface TripUnitDef {
  readonly kind: TripUnitKind;
  readonly hp: number;
  readonly sCost?: number;
  readonly capacity?: number;
  readonly regen?: number;
  readonly defense?: number;
  readonly speed?: number;
  readonly meter?: string;
  readonly energy?: string;
  readonly finish?: TripFinish;
  readonly receives?: readonly TripEffectKind[];
  readonly trait?: { readonly name: string; readonly when: 'enter' | 'hit'; readonly buff: TripBuffKind; readonly amount: number };
}

export type TripActionDef = { readonly target: 'self' | 'selected' } & (
  | { readonly type: 'damage'; readonly amount: number; readonly pierce?: number }
  | { readonly type: 'reduce'; readonly amount: number; readonly effect: '调查力' | '说服力' }
  | { readonly type: 'recover'; readonly resource: 'hp' | 'sCost'; readonly amount: number }
  | { readonly type: 'applyBuff'; readonly buff: TripBuffKind; readonly amount: number }
  | { readonly type: 'controlAction' }
);

export interface TripTargetDef {
  readonly kind: 'owner' | 'self' | 'otherActor' | 'otherCard';
  readonly side?: 'ally' | 'opponent' | 'any';
  readonly kinds?: readonly TripUnitKind[];
  readonly retarget: boolean;
}

export type TripCardArtType = 'default';
export interface TripCardArt {
  /** @label 卡牌图背景 */
  readonly type: TripCardArtType;
  /** @label 卡牌中心图 */
  readonly centerPicId?: PicId;
}

export interface TripCardDef {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly kind: 'normal' | 'skill' | 'intent';
  readonly themes?: readonly string[];
  /** @label 卡牌图 */
  readonly art?: TripCardArt;
  /** Omitted means usable in either row. Only student cards use this restriction. */
  readonly row?:TripCardRow;
  readonly target: TripTargetDef;
  readonly cost: number;
  readonly gain?: number;
  readonly effect?: TripEffectKind;
  readonly actions: readonly TripActionDef[];
  /** Six attribute weights; optionally scale one non-energy numeric action by grade F…SSS. */
  readonly rank?: {
    readonly weights: readonly number[];
    readonly scale?: {readonly actionIndex:number; readonly amounts:readonly number[]};
  };
  readonly priority?: number;
  readonly speed?: number;
  /** Each declared source grants this same local card; no duplicate cards are created. */
  readonly innate?: boolean;
  readonly characterIds?: readonly string[];
  readonly gearIds?: readonly string[];
  readonly skillIds?: readonly string[];
}

export interface TripItemDef { readonly id:string; readonly name:string; readonly description:string; readonly iconPicId?:PicId }
export interface TripItemStack { readonly id:string; readonly count:number }

export interface TripSceneUnitDef {
  readonly id:string;
  readonly name:string;
  readonly description:string;
  /** @label 场景头像 */
  readonly portraitPicId?:PicId;
  readonly unit?:TripUnitDef;
  readonly cardIds?:readonly string[];
  readonly finds?:readonly TripItemStack[];
  readonly complete?:string;
}
export interface TripSceneDef {
  readonly id:string;
  readonly name:string;
  readonly objective:string;
  /** A display vocabulary, not a second set of rules or a different scene identity. */
  readonly skin?:TripSkin;
  readonly line:string;
  readonly themes:readonly string[];
  readonly units:readonly TripSceneUnitDef[];
  readonly goal:TripGoal;
  readonly success?:string;
  readonly timeout?:string;
  readonly failure?:string;
  readonly finds?:readonly TripItemStack[];
  readonly exercise?: boolean;
  readonly entryBenefit?:{readonly after:string;readonly target:string;readonly reduce:number;readonly text:string};
  /** Omit for the next authored scene. Explicit exits may only lead forwards. */
  readonly exits?:readonly {readonly sceneId:string;readonly note:string}[];
  readonly successBranch?:{readonly target:string;readonly text:string};
}
export interface TripLocationDef {
  readonly id:string;
  readonly name:string;
  readonly scenes:readonly TripSceneDef[];
}
export interface FieldTripDef {
  readonly locations:readonly TripLocationDef[];
  readonly cards:readonly TripCardDef[];
  readonly items?:readonly TripItemDef[];
  readonly party:{
    readonly unit:TripUnitDef;
    readonly cardIds:readonly string[];
    /** Optional route-local six dimension basis; never writes the player's persistent attributes. */
    readonly stats?:readonly number[];
  };
}

/** The authored maps declaration for sequential Gameplay B. */
export interface FieldTripMapDef {
  readonly id:string;
  readonly name:string;
  readonly resumeVersion:number;
  readonly entryInfo?:{readonly description?:string;readonly tips?:readonly string[];readonly coverPicId?:PicId};
  readonly fieldTrip:FieldTripDef;
}
