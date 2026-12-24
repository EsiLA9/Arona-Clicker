import type { ProjectRead } from '../datapack/project-contract';

export interface AuthoringProjectSource {
  readonly recordId: string;
  readonly revision: number;
  readonly label: string;
  readonly project: ProjectRead;
}
