import type { StoryCastMember } from '../../data-services/contracts/story-node';
import type { StoryDraftDocument, StoryDraftNode } from './model';

export function dialogue(node: StoryDraftNode) {
  if (node?.type === 'talklet') return node.content?.kind === 'talk' ? node.content : undefined;
  if (node?.type !== 'operation' || node.action?.kind !== 'overlay') return;
  const command = node.action.command;
  if (command?.command === 'show' && command.content?.kind === 'message' && command.content.content?.kind === 'talk')
    return command.content.content;
}

export function castUsages(document: StoryDraftDocument, key: string) {
  return document.nodes.filter(node => dialogue(node)?.speaker === key).map(node => node.id);
}

/** Work on a detached document. The caller commits declaration and exact uses together. */
export function changeCast(document: StoryDraftDocument, original: string, key: string, member?: StoryCastMember) {
  const cast = {...document.cast};
  if (original && !Object.prototype.hasOwnProperty.call(cast, original)) throw new Error('本篇角色已变化。');
  if (member && (!/^[a-z][a-z0-9_-]*$/.test(key) || (key !== original && Object.prototype.hasOwnProperty.call(cast,key))))
    throw new Error('请使用未占用的小写 ID，以字母开头，可包含数字、下划线和连字符。');
  if (member && (!member.source || member.concealed) && !member.name?.trim()) throw new Error('请填写角色名称。');
  const nodes = structuredClone(document.nodes);
  if (original && (!member || original !== key)) {
    for (const node of nodes) {
      const content = dialogue(node);
      if (content?.speaker !== original) continue;
      if (!member) throw new Error('请先更改引用该角色的节点。');
      Object.assign(content, {speaker:key});
    }
    delete cast[original];
  }
  if (member) cast[key] = member;
  return {...document, cast, nodes};
}
