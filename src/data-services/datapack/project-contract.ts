import type { Datapack } from '../contracts/datapack';
import type { PackManifest } from './manifest';
import type { SourceCounts } from './source-snapshot';

export interface SourcePoint {
  packageRef?: string;
  path: string;
  documentPointer?: string;
}

export interface ProjectDiagnostic extends SourcePoint {
  code?: string;
  stage?: 'decode' | 'collect' | 'analyze';
  severity?: 'error';
  blocks?: 'package';
  related?: SourcePoint[];
  params?: Record<string, string>;
  revision?: string | number;
  message: string;
}

export function formatProjectDiagnostic(issue: ProjectDiagnostic): string {
  const field = issue.documentPointer ? '#' + issue.documentPointer : '';
  const rule = issue.code ? ' [' + issue.code + ']' : '';
  return issue.path + field + rule + '：' + issue.message;
}

export interface SourceFile {
  path: string;
  writable: false;
  role: 'manifest' | 'definition' | 'layout' | 'asset' | 'other';
  bytes?: Uint8Array;
  raw?: Record<string, unknown>;
}

export interface DefinitionRecord {
  occurrenceId: string;
  key?: string;
  table: string;
  value: unknown;
  source: SourcePoint;
  ordinal: number;
}

export interface ProjectLayout {
  standalone?: true;
  definitionFiles?: string[];
  order?: Record<string, ProjectOrderPosition[]>;
}

export interface ProjectOrderPosition {
  path: string;
  index: number;
  key?: string;
  fingerprint?: string;
}

export interface ProjectReadBase {
  counts?: Readonly<SourceCounts>;
  project: string;
  packageRef: string;
  files: SourceFile[];
  definitions: DefinitionRecord[];
  diagnostics: ProjectDiagnostic[];
  manifest?: PackManifest;
}

export type ProjectRead = ProjectReadBase & (
  | { status: 'complete'; datapack: Datapack }
  | { status: 'incomplete' }
);
