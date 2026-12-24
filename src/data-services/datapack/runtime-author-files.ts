import { isAuthorControl } from './author-organization';
import type { AuthorPackPreview } from './author-pack-preview';

export const isDocumentation = (path: string) => /\.(md|markdown)$/i.test(path);

/** Author-only metadata and notes outside assets are available to the editor. */
export function runtimeAuthorFiles(snapshot: AuthorPackPreview): AuthorPackPreview {
  const files = snapshot.files.filter(file => !isAuthorControl(file.path)
    && !(isDocumentation(file.path) && !file.path.startsWith('assets/')));
  return { ...snapshot, files };
}
