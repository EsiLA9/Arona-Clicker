import type { AuthorFile } from './pack-file-storage';

export interface WorkingFile {
  readonly path: string;
  readonly content: string | Uint8Array;
  readonly blob?: Blob;
  readonly kind?: AuthorFile['kind'];
}

export interface PackWorkingCopy {
  readonly originalId: string;
  readonly recordId: string;
  readonly source: 'zip' | 'generated';
  readonly sourceVersion?: string;
  readonly entityFileMod?: string;
  readonly baseline: readonly WorkingFile[];
  readonly changes: Readonly<Record<string, string>>;
  readonly revision: number;
  readonly fieldInputs?: readonly WorkingFieldInput[];
}

export interface WorkingFieldInput {
  readonly path: string;
  readonly table: string;
  readonly id: string;
  readonly field: string;
  readonly baseRevision: number;
  readonly original: string | undefined;
  readonly raw: string;
}

export type WorkingTextChange = { readonly path: string; readonly text: string | null; readonly create?: true };
/** New authored image bytes enter the same atomic revision as their declaration.
 * A working-file command may create but never overwrite an existing asset. */
export type WorkingAssetCreate = { readonly path:string; readonly blob:Blob; readonly create:true };
export type WorkingFileChange = WorkingTextChange | WorkingAssetCreate;

export interface WorkingCopyStore {
  loadWorkingCopies(): Promise<readonly PackWorkingCopy[]>;
  saveWorkingCopy(copy: PackWorkingCopy, expectedRevision: number | null): Promise<void>;
}


/** Only a current working session may supply the immutable per-file version proof. */
export interface WorkingFileVectorReader {
  workingFileVector(copy: PackWorkingCopy): {
    readonly recordId: string;
    readonly recordEpoch: string;
    readonly files: readonly { readonly path: string; readonly fileRevision: string }[];
  } | undefined;
}
