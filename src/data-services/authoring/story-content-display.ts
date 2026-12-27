import type { StoryNodeDocument, StoryContent, StoryPresentation, StoryTalkletNode, StoryClickNode } from '../contracts/story-node';
import type { EngineTalklet } from '../../engine/contracts/talklet';

import type { StoryNodePerformance } from '../../engine/contracts/chat-presentation';

/** Keep the playback output and snapshot format independent of authoring fields. */
export function storyNodeDisplay(node: StoryTalkletNode | StoryClickNode): StoryNodePerformance | undefined {
  const template = node.type === 'talklet' ? node.appearance?.template ?? node.performance?.template : undefined;
  const style = node.appearance?.style ?? node.performance?.style;
  const layout = node.performance?.layout;
  return template === undefined && style === undefined && layout === undefined ? undefined
    : { ...(template === undefined ? {} : { template }), ...(style === undefined ? {} : { style }), ...(layout === undefined ? {} : { layout }) };
}

/** The same identity and presentation mapping serves playback, overlays and editor previews. */
export function projectStoryContent(content: StoryContent, presentation?: StoryPresentation,
  document?: Pick<StoryNodeDocument, 'id' | 'cast'>): EngineTalklet {
  // Capture the declaring scope before a transfer. History never consults the active Story.
  const key = content.kind === 'talk' ? content.speaker : undefined;
  const member = key && document?.cast && Object.prototype.hasOwnProperty.call(document.cast, key) ? document.cast[key] : undefined;
  const source = member ? (member.concealed ? undefined : member.source) : key;
  const name = content.kind === 'talk' && content.displayName?.trim() || member?.name;
  return {
    ...content,
    ...(member ? { speaker: document!.id + '#' + key } : {}),
    ...(member && source ? { characterId: source } : {}),
    ...(name ? { displayName: name } : {}),
    ...(member?.avatar ? { avatar: member.avatar } : {}),
    ...(source === 'base:npc:teacher' ? { side: 'right' as const } : {}),
    ...(presentation?.side===undefined?{}:{side:presentation.side}),
    ...(presentation?.align===undefined?{}:{align:presentation.align}),
    ...(presentation?.avatar===undefined?{}:{avatar:presentation.avatar}),
    ...(presentation?.avatarMode==='hide'?{noAvatar:true}:{}),
    ...(presentation?.avatarMode==='show'?{showAvatar:true}:{}),
  };
}
