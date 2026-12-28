export type StorageFailure = 'full' | 'blocked';
export type SaveStatus = StorageFailure | 'saved' | 'saving';

export function storageFailure(error: unknown): StorageFailure {
  return error instanceof Error && error.name === 'QuotaExceededError' ? 'full' : 'blocked';
}

/** Asks unfinished form rows to put their current text into the draft before a refresh. */
export const SAVE_FORM = 'resume-save-form';
/** Lets an unfinished upload or tool postpone an update without storing its data. */
export const BEFORE_UPDATE = 'resume-before-update';
export type UpdateRequest = CustomEvent<{ reason?: string }>;
