import type { StorageFailure } from '../data/storage';

export function StorageWarning({ failure, retry }: { failure: StorageFailure; retry: () => void }) {
  return (
    <div className="banner storage-warning">
      <p role="alert">{failure === 'full' ? 'Browser storage is full.' : 'Browser storage is blocked.'} Your changes are kept in this tab for now. Download your PDF before closing it.</p>
      <button type="button" className="btn light" onClick={retry}>Try saving again</button>
    </div>
  );
}
