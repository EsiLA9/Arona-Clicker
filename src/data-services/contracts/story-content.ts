/** 可作为 Story 正文的有限呈现内容。 */
export type StoryContent = StoryTalkContent | StoryNarrationContent;

/** 角色对话正文；图片仅属于 talk。 */
export interface StoryTalkContent {
  /** 内容类型，固定为角色对话。 */ readonly kind: 'talk';
  /** 正文文字。 */ readonly text: string;
  /** 默认发出方角色；名称与头像来自该角色。@ref characters */ readonly characterId?: string;
  /** 旧内容的发出方名称；没有角色引用时保留旧头像匹配方式。 */ readonly speaker?: string;
  /** 临时显示名；只覆盖名称，不改变角色头像。 */ readonly displayName?: string;
  /** 可选对话图片。 */ readonly image?: string;
}

/** 旁白正文。 */
export interface StoryNarrationContent {
  /** 内容类型，固定为旁白。 */ readonly kind: 'narration';
  /** 旁白文字。 */ readonly text: string;
}

/** 正文的左右侧、对齐和头像意图。 */
export interface StoryPresentation {
  /** 气泡所在侧。 */ readonly side?: 'left' | 'right';
  /** 正文对齐方式。 */ readonly align?: 'center' | 'left' | 'right';
  /** 可选头像资源标识。 */ readonly avatar?: string;
  /** 头像显示策略。 */ readonly avatarMode?: 'auto' | 'hide' | 'show';
}
