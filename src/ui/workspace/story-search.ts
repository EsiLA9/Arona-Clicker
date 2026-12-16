import type { StoryEntryDef } from '../../data-services/contracts/story-entry';
import type { StoryDef } from '../../data-services/contracts/story';
import { collectDefinitionReferences } from '../../data-services/registry/runtime-content-reference-rules';

export interface StorySearchSubject {
  readonly resourceKey: string;
  readonly sourceKey: string;
  readonly id: string;
  readonly kind: 'story' | 'entry';
  readonly label: string;
  readonly metadata?: readonly string[];
  readonly definition?: StoryDef | StoryEntryDef;
}

export interface StorySearchHit {
  readonly key: string;
  readonly kind: 'title' | 'description' | 'node' | 'reference';
  readonly field: string;
  readonly nodeId?: string;
  readonly excerpt: string;
  readonly offset?: number;
}

interface SearchToken { readonly mode: 'text' | 'reference'; readonly query: string }
export function storySearchToken(query: string): SearchToken {
  const text = query.trim();
  const prefix = /^(?:ref:|引用[:：])/iu.exec(text);
  return prefix ? { mode: 'reference', query: text.slice(prefix[0].length).trim() }
    : { mode: 'text', query: text.toLocaleLowerCase() };
}

type Body = { readonly field: string; readonly text?: string; readonly nodeId?: string };

function storyBodies(story: StoryDef): Body[] {
  return story.nodes.flatMap(node => {
    if (!node || typeof node.id !== 'string') return [];
    const nodeId = node.id;
    const part = (field: string, text?: string): Body => ({ nodeId, field, text });
    if (node.type === 'talklet' && node.content) return [
      part('content.text', node.content.text),
      ...(node.content.kind === 'talk' ? [part('content.displayName', node.content.displayName), part('content.speaker', node.content.speaker)] : []),
    ];
    if (node.type !== 'click' || !node.interaction) return [];
    const input = node.interaction;
    switch (input.kind) {
      case 'button': return [part('interaction.text', input.text)];
      case 'choice': return Array.isArray(input.options)
        ? input.options.flatMap(option => option ? [part('interaction.choice:' + option.id, option.text)] : []) : [];
      case 'entryCard': return input.card ? [part('interaction.card.title', input.card.title), part('interaction.card.buttonText', input.card.buttonText)] : [];
      default: return [part('interaction.buttonText', input.buttonText)];
    }
  });
}

/** Semantic matches in the authored display/field order, with node IDs rather than visual indexes. */
export function searchStorySubject(subject: StorySearchSubject, token: SearchToken): readonly StorySearchHit[] {
  if (!token.query) return [];
  const { definition } = subject;
  const story = definition && 'nodes' in definition && Array.isArray(definition.nodes) ? definition as StoryDef : undefined;
  if (token.mode === 'reference') {
    if (!definition) return [];
    const kind = subject.kind === 'story' ? 'stories' : 'storyEntries';
    return collectDefinitionReferences({ definitionKind: kind, fullId: subject.id }, definition, [])
      .filter(ref => ref.confidence === 'declared' && ref.value === token.query)
      .map(ref => {
        const step = /^\$\.nodes\[(\d+)\]/.exec(ref.path);
        const nodeId = step && story?.nodes[Number(step[1])]?.id || undefined;
        return { kind: 'reference', nodeId, field: ref.path,
          key: JSON.stringify(['reference', nodeId, step ? ref.path.slice(step[0].length) : ref.path, ref.value]),
          excerpt: ref.relation + ' · ' + ref.value };
      });
  }
  const titleValues = [subject.label, subject.id, ...(subject.metadata ?? [])];
  const result: StorySearchHit[] = titleValues.some(text => text.toLocaleLowerCase().includes(token.query))
    ? [{ key: 'title', kind: 'title', field: 'title', excerpt: subject.label }] : [];
  const description = story?.publicDescription ?? (definition as StoryEntryDef | undefined)?.publicDescription;
  const bodies: Body[] = [{ field: 'publicDescription', text: description }, ...(story ? storyBodies(story) : [])];
  for (const { field, text, nodeId } of bodies) {
    if (typeof text !== 'string' || !text) continue;
    const haystack = text.toLocaleLowerCase();
    for (let from = 0;;) {
      const offset = haystack.indexOf(token.query, from);
      if (offset < 0) break;
      const start = Math.max(0, offset - 14);
      const end = Math.min(text.length, offset + token.query.length + 20);
      result.push({ key: JSON.stringify([nodeId, field, offset]), nodeId, field, offset,
        kind: nodeId ? 'node' : 'description', excerpt: (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '') });
      from = offset + token.query.length;
    }
  }
  return result;
}

/** One query result per immutable directory projection, shared by every placement of a document. */
export function storySearchResults(subjects: Iterable<StorySearchSubject>, query: string): ReadonlyMap<string, readonly StorySearchHit[]> {
  const token = storySearchToken(query);
  const results = new Map<string, readonly StorySearchHit[]>();
  for (const subject of subjects) if (!results.has(subject.resourceKey)) {
    results.set(subject.resourceKey, searchStorySubject(subject, token));
  }
  return results;
}
