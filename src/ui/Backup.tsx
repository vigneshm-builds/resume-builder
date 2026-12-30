import { useRef, useState } from 'react';
import type { plan } from '../data/backup';
import { useUpdateHold } from './fields';

export function Backup({ empty, refresh }: { empty: boolean; refresh: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null);
  const [review, setReview] = useState<ReturnType<typeof plan>>(), [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(''), [message, setMessage] = useState('');
  useUpdateHold(busy || undefined);
  function begin(label: string) {
    setBusy(label); setMessage(''); setReview(undefined); setFile(undefined);
    dialog.current?.showModal();
  }
  async function prepare(source?: File) {
    begin(source ? 'Checking your backup…' : 'Making your backup…');
    try {
      const { currentWork, pack, unpack, plan } = await import('../data/backup');
      if (source) setReview(plan(await unpack(source), await currentWork()));
      else setFile(await pack(await currentWork()));
    } catch (e) {
      const reason = e instanceof Error ? e.message : '';
      setMessage(reason.startsWith('This backup') ? reason : 'Could not read all the files. Check your browser storage and connection, then try again.');
    } finally { setBusy(''); }
  }
  async function add() {
    if (!review) return;
    setBusy('Adding your work…');
    try {
      await (await import('../data/backup')).restore(review.additions);
      setMessage(`Added ${review.names.length}. ${review.copies ? 'Both versions are saved.' : 'Your other work is unchanged.'}`);
      setReview(undefined);
      refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not add the backup.'); }
    finally { setBusy(''); }
  }
  function download(data: File) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data); a.download = data.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    dialog.current?.close();
  }
  const share = file && navigator.canShare?.({ files: [file] });
  return <>
    <div className="backup-actions">
      {!empty && <button type="button" className="link" onClick={() => void prepare()}>Save a backup</button>}
      <button type="button" className="link" onClick={() => input.current?.click()}>Open a backup</button>
      <input type="file" ref={input} hidden onChange={e => {
        const source = e.target.files?.[0]; e.target.value = '';
        if (source) void prepare(source);
      }} />
    </div>
    <dialog ref={dialog} className="update-dialog backup" aria-labelledby="backup-title"
      onCancel={e => { if (busy) e.preventDefault(); }} onClose={() => { setFile(undefined); setReview(undefined); }}>
      <h2 id="backup-title">{file ? 'Save a backup' : review ? 'Review your backup' : 'Your backup'}</h2>
      <p>This file contains personal details, including resumes, PDFs, edits and pictures. Keep it private. Resume Builder uploads nothing.</p>
      {review && <>
        <p>{review.names.length} to add. {review.skipped} unchanged and skipped. {review.copies > 0 && 'For changed items, both versions will be kept.'}</p>
        <ol>{review.names.map((name, i) => <li key={i}>{name}</li>)}</ol>
      </>}
      <div role="status">{busy || message}</div>
      <div className="actions">
        {file && share && <button type="button" className="btn primary" onClick={() => {
          void navigator.share({ files: [file] }).then(() => dialog.current?.close()).catch(e => {
            if (e.name !== 'AbortError') setMessage('Sharing did not work. Choose Download instead.');
          });
        }}>Share</button>}
        {file && <button type="button" className={share ? 'btn' : 'btn primary'} onClick={() => download(file)}>Download</button>}
        {!!review?.names.length && <button type="button" className="btn primary" disabled={!!busy} onClick={() => void add()}>Add {review.names.length} to Your work</button>}
        <button type="button" className="btn" disabled={!!busy} onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  </>;
}
