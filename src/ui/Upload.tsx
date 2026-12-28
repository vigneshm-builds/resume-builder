import { useEffect, useRef, useState } from 'react';
import { files, type SavedFile } from '../data/files';
import { uid } from '../data/model';
import { keepStorage, store } from '../data/store';
import type { CannotEdit, Problem } from '../pdf/read';
import { Icon } from './icons';
import { useUpdateHold } from './fields';

const WHY: Record<Problem, string> = {
  notpdf: 'This file is not a PDF, or it is damaged. In Word or Google Docs, choose “Download as PDF” and upload that file.',
  locked: 'This PDF is locked with a password. Save a copy without the password and upload that.',
  pages: 'Upload a resume that is one page long.',
  scan: 'This PDF is a picture of a page, so its words cannot be edited. Upload the PDF that Overleaf or Word made.',
  columns: 'This resume has two columns. Only one-column resumes can be edited here.',
  unusual: 'This PDF is built in a way that cannot be edited safely. Download it again from Overleaf or Word and upload the new file.',
};

export function pdfProblem(error: unknown) {
  const problem = error as Partial<CannotEdit> | null;
  if (problem?.detail === 'type3-text') return 'The letters in this PDF are stored as pictures. If you use LaTeX, add \\usepackage{lmodern}, then compile again and upload the new PDF.';
  return problem?.why ? WHY[problem.why] : undefined;
}

export function Upload() {
  const input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useUpdateHold(busy ? 'Finish opening your PDF before you try the update again.' : undefined);
  const take = async (file: File) => {
    setBusy(true); setError('');
    try {
      if (file.size > 10_000_000) { setError('This file is larger than 10 MB. A resume PDF is usually under 1 MB.'); return; }
      const [buffer, { openPdf, passOpenedPage }] = await Promise.all([file.arrayBuffer(), import('../pdf/open')]);
      const bytes = new Uint8Array(buffer), got = await openPdf(bytes);
      keepStorage();
      if (got.kind === 'ours') { store.save(got.resume); location.hash = `#/edit/${got.resume.id}/8`; return; }
      const id = uid();
      await files.save({ id, name: file.name.replace(/\.pdf$/i, ''), bytes, edits: { text: {}, gone: [], added: [], links: {}, entries: [] }, updatedAt: Date.now() });
      passOpenedPage(id, got.page);
      location.hash = `#/file/${id}`;
    } catch (e) {
      const problem = e as Partial<CannotEdit> | null;
      setError(problem?.why === 'pages' && problem.pages ? `This PDF has ${problem.pages} pages. ${WHY.pages}` :
        pdfProblem(e) ?? 'The upload tool did not load. Check your internet and try again.');
    } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <>
      <button type="button" className="btn big" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Opening your PDF…' : 'Upload a PDF'}</button>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void take(f); }} />
      <p className="error upload-error" role="alert">{error}</p>
    </>
  );
}

export function SavedFiles() {
  const [list, setList] = useState<SavedFile[]>([]), [asking, setAsking] = useState(''), refresh = () => { void files.list().then(setList); };
  // The editor may still be saving as this page opens
  useEffect(() => { refresh(); const t = setTimeout(refresh, 400); return () => clearTimeout(t); }, []);
  if (!list.length) return null;
  return (
    <section className="saved wrap" aria-labelledby="files-h">
      <h2 id="files-h">Your uploaded PDFs</h2>
      <ul>{list.map(f => (
        <li key={f.id}>
          <a href={`#/file/${f.id}`}><span className="mini file-mini"><Icon name="page" /></span><span><b>{f.name}</b><small>Edited {new Date(f.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></span></a>
          {asking === f.id
            ? <div className="actions"><button type="button" className="btn danger" onClick={() => { void files.remove(f.id).then(refresh); }}>Delete for good</button><button type="button" className="btn" onClick={() => setAsking('')}>Keep it</button></div>
            : <div className="actions"><button type="button" className="tool" onClick={() => setAsking(f.id)} aria-label={`Delete ${f.name}`} title="Delete"><Icon name="trash" /></button></div>}
        </li>
      ))}</ul>
    </section>
  );
}
