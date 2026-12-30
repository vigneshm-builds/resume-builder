import { useEffect, useRef, useState } from 'react';
import { store } from '../data/store';
import type { Portfolio } from './model';

export function websiteAddress(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) return '';
    return url.href;
  } catch { return ''; }
}

export function contactDetails(p: Portfolio) {
  return [
    /^[^\s@<>"']+@[^\s@<>"']+$/.test(p.email) && p.email,
    p.phone, p.linkedin, p.github, p.site,
  ].filter(Boolean).join(' · ');
}

export function Publish({ site, close }: { site: Portfolio; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [method, setMethod] = useState('Netlify Drop'), [value, setValue] = useState(''), [message, setMessage] = useState('');
  const [resumes] = useState(() => store.list());
  const [id, setId] = useState(resumes.find(r => r.id === site.resume)?.id ?? (resumes.length === 1 ? resumes[0].id : ''));
  const target = resumes.find(r => r.id === id);
  const url = websiteAddress(value), contacts = contactDetails(site);
  useEffect(() => { dialog.current?.showModal(); }, []);
  function add() {
    const latest = store.get(id);
    if (!url || !target || !latest) return;
    if (latest.basics.site !== target.basics.site) {
      setMessage('This address changed in another tab. Check your resume before replacing it.');
      return;
    }
    const saved = store.save({ ...latest, basics: { ...latest.basics, site: url }, updatedAt: Date.now() });
    setMessage(saved ? 'Website saved. Download a new PDF to include the link.' : 'Kept in this tab only. Free up space to save the change.');
  }
  return <dialog className="update-dialog publish" ref={dialog} aria-labelledby="publish-heading" onClose={close}>
    <h2 id="publish-heading">Put your website online</h2>
    <p><strong>Anyone can see a published site.</strong> We uploaded nothing. {contacts ? 'Your contact details on this site include ' + contacts + '.' : 'There are no contact links.'} Check your words and pictures too.</p>
    <p>Unzip the download. On a phone, open Downloads in Files and tap the ZIP or choose Extract. Find the folder with <b>index.html</b>.</p>
    {['Netlify Drop', 'GitHub Pages'].map(name => <section key={name}>
      <button type="button" className="link" aria-expanded={method === name} onClick={() => setMethod(method === name ? '' : name)}>{name}</button>
      {method === name && (name === 'Netlify Drop' ? <ol>
        <li>Open <a href="https://app.netlify.com/drop" target="_blank" rel="noreferrer">Netlify Drop</a>. Sign in to manage the site later.</li>
        <li>Drag that folder into the upload area. On a phone, tap the upload area and choose the folder. If you can only pick individual files, use a computer.</li>
        <li>Open the address Netlify gives you. Check the site, then copy the address.</li>
      </ol> : <ol>
        <li>Sign in to GitHub. <a href="https://github.com/new" target="_blank" rel="noreferrer">Create a public repository</a> for your files. Give it a name and turn on Add README.</li>
        <li>Choose <b>Add file → Upload files</b>. Drag everything inside the folder, including subfolders. Keep index.html at the top. Choose <b>Commit changes</b> to save.</li>
        <li>On a phone, use the browser’s desktop view. If you cannot select whole folders, finish on a computer.</li>
        <li>Open <b>Settings → Pages</b>. Choose <b>Deploy from a branch</b>, then <b>main</b>, <b>/(root)</b> and <b>Save</b>. Wait a few minutes, then copy the live address from Pages.</li>
      </ol>)}
    </section>)}
    <label className="field">Published website address<input value={value} type="url" inputMode="url" autoCapitalize="none" placeholder="https://…" onChange={e => { setValue(e.target.value); setMessage(''); }} /></label>
    {value && !url && <p role="alert">Paste the full address starting with https://</p>}
    {url && (resumes.length ? <>
      <label className="field">Which resume?<select value={id} onChange={e => { setId(e.target.value); setMessage(''); }}>
        <option value="">Choose a resume</option>
        {resumes.map((r, n) => <option key={r.id} value={r.id}>{n + 1}. {r.basics.name || 'Unnamed resume'} · {new Date(r.updatedAt).toLocaleDateString()}</option>)}
      </select></label>
      {target && <p>{target.basics.site ? 'Replace ' + target.basics.site + ' with this address?' : 'Add this address to your resume?'}</p>}
    </> : <p>Copy this address into Website when you make a resume. An uploaded PDF stays unchanged.</p>)}
    {message && <p role="status">{message}</p>}
    <div className="actions">
      {url && target && !message && <button type="button" className="btn primary" onClick={add}>{target.basics.site ? 'Replace address' : 'Add to resume'}</button>}
      <button type="button" className="btn" onClick={() => dialog.current?.close()}>Close</button>
    </div>
  </dialog>;
}
