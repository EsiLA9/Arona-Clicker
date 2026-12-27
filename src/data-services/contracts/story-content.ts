/** 可作为 Story 正文的有限呈现内容。 */
export type StoryContent = StoryTalkContent | StoryNarrationContent;

/** 角色对话正文；图片仅属于 talk。 */
export interface StoryTalkContent {
  /** 内容类型，固定为角色对话。 */ readonly kind: 'talk';
  /** 正文文字。 */ readonly text: string;
  /** 完整 variant / npc ID 或本篇 cast 键。 */ readonly speaker?: string;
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
