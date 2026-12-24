import type { StoredPack } from './pack-record';
import type { AuthorFile } from './pack-file-storage';
import type { ProjectRead } from './project-contract';

export interface ContentInput {
  record: StoredPack;
  project?: ProjectRead;
  revision?: number;
  files?: readonly AuthorFile[];
}
