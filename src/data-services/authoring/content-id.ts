import { declarationKey } from '../datapack/declarations';
import { isListField, isSingletonField, type DatapackListField, type DatapackSingletonField } from '../datapack/fragment-parser';
import type { DefinitionRecord } from '../datapack/project-contract';

export type ContentType = DatapackListField | DatapackSingletonField | 'extras';

/** Logical author identity. A project selection supplies the physical owner independently. */
export interface ContentId {
  readonly mod: string;
  readonly type: ContentType;
  readonly id: string;
}

export function isContentType(value: string): value is ContentType {
  return isListField(value) || isSingletonField(value) || value === 'extras';
}

export function contentIdKey({ mod, type, id }: ContentId): string {
  return JSON.stringify([mod, type, id]);
}

export function contentIdForDeclaration(mod: string | undefined,
  record: Pick<DefinitionRecord, 'table' | 'value' | 'key'>): ContentId | undefined {
  const type = record.table;
  if (!mod || !isContentType(type)) return undefined;
  const id = declarationKey(type, record.value) ?? record.key;
  return id ? { mod, type, id } : undefined;
}
