import type { StoryDirectoryReference } from '../../data-services/authoring/story-directory-references';

/** The placement caller retains its source; collapse repeated references only within that source. */
export function createDirectoryReferenceProjection(defaultSource:string) {
    const refs = new Map<string, StoryDirectoryReference & { source?: string; sourceLabel?: string }>();
    const add = (rows: readonly StoryDirectoryReference[], source?: string, sourceLabel?: string) => {
      for (const row of rows) {
        const key = JSON.stringify([row.kind, row.id, source ?? defaultSource]);
        if (!refs.has(key)) refs.set(key, { ...row, source, sourceLabel });
      }
    };
  return {add,values:()=>[...refs.values()]};
}
