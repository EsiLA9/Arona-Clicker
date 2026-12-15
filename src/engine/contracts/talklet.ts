/** Effect 机制在需要嵌入演出片段时消费的结构；只接受演出服务实际读过的字段。 */
export interface EngineTalklet {
  kind?: 'talk' | 'narration' | 'click';
  text: string;
  speaker?: string;
  characterId?: string;
  displayName?: string;
  avatar?: string;
  image?: string;
  align?: 'left' | 'center' | 'right';
  side?: 'left' | 'right';
  noAvatar?: boolean;
  showAvatar?: boolean;
  kizuna?: {
    storyId: string;
    title?: string;
    buttonText?: string;
    align?: 'left' | 'right';
  };
}
