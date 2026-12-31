import { useEffect, useMemo, useRef, useState } from 'react';
import { clean } from '../data/model';
import { SAMPLES } from '../data/samples';
import { keepStorage, store } from '../data/store';
import { Field, useUpdateHold } from '../ui/fields';
import { Room, Steps, useLook } from '../ui/Room';
import { SavedPortfolios } from '../ui/SavedPortfolios';
import { pdfProblem } from '../ui/Upload';
import { DesignChooser } from './DesignChooser';
import { rack } from './designRack';
import { DESIGNS, designById, swatch } from './designs';
import { LivePreview, type Size } from './LivePreview';
import { courseFromDegrees, jobSuggestions } from './jobTitles';
import { fromResume, type Portfolio } from './model';
import { canUseWebsiteWords, existingWebsite, forDesign, fromSavedPdf, fromSavedResume, fromUploadedResume, nameNeeded } from './resumeSource';
import { greeting, portfolios } from './store';
import './portfolio.css';

const student = { ...fromResume(Object.values(SAMPLES)[0]), resume: '' };
const readError = (e: unknown) => pdfProblem(e)?.replace('edited here', 'read here')
  ?? 'This PDF could not be read. Try a one-page PDF with selectable text.';

export function PortfolioHome({ look: asked, resumeId = '', pdfId = '', sourceMode = '' }: { look?: string; resumeId?: string; pdfId?: string; sourceMode?: string }) {
  const [resumes] = useState(store.list);
  const [saved, setSaved] = useState<Portfolio[]>([]);
  const [checking, setChecking] = useState(true);
  const [size, setSize] = useState<Size>(() => innerWidth < 640 ? 'phone' : 'computer');
  const [source, setSource] = useState<Portfolio | null>(student);
  const [uploaded, setUploaded] = useState<Portfolio | null>(null);
  const [selected, setSelected] = useState('');
  const [chooseResume, setChooseResume] = useState(false);
  const [uploading, setUploading] = useState(false), [loadingPdf, setLoadingPdf] = useState(!!pdfId);
  const busy = uploading || loadingPdf;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const [another, setAnother] = useState(false);
  const [role, setRole] = useState('');
  const roleQuestion = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null), opening = useRef(false);
  const { look, close } = useLook('#/portfolio/look');
  const known = DESIGNS.some(d => d.id === asked), design = designById(known ? asked! : DESIGNS[0].id);
  const [tint, setTint] = useState(''), colours = design.colours.find(c => c.id === tint) ?? design.colours[0];
  const p = useMemo(() => forDesign(source, design.id, colours.id), [source, design, colours]);
  const existing = source && existingWebsite(source, saved);
  const invalid = unavailable || (!!source && !source.pdfSource && !canUseWebsiteWords(source));
  const course = (source?.resume && store.get(source.resume)?.branch) || courseFromDegrees(source?.education.map(e => e.title) ?? []);
  const suggestions = jobSuggestions(course);

  useUpdateHold(busy || saving ? 'Finish opening your resume or website, then try the update again.' : sourceMode === 'upload' && uploaded ? 'Finish making your website before updating, or upload the PDF again after the update.' : undefined);
  useEffect(() => {
    document.title = 'Make a portfolio | Resume Builder';
    let live = true;
    void portfolios.list().then(list => { if (live) { setSaved(list); setChecking(false); } });
    return () => { live = false; };
  }, []);

  function choose(next: Portfolio | null, id = '') {
    setSource(next);
    setUnavailable(false);
    setSelected(id);
    setAnother(false);
    setError(next && !next.pdfSource && !canUseWebsiteWords(next) ? nameNeeded : '');
  }

  useEffect(() => {
    setLoadingPdf(!!pdfId);
    if (pdfId) {
      let live = true;
      void fromSavedPdf(pdfId).then(next => { if (live) choose(next); }, () => { if (live) { setUnavailable(true); setError('This PDF could not be opened. Choose another resume or upload the PDF again.'); } })
        .finally(() => { if (live) setLoadingPdf(false); });
      return () => { live = false; };
    }
    if (resumeId) {
      const resume = store.get(resumeId);
      if (resume) choose(fromSavedResume(resume), resumeId);
      else { setUnavailable(true); setError('This resume is no longer saved on this device. Choose another resume.'); }
      return;
    }
    if (sourceMode === 'upload') {
      if (uploaded) choose(uploaded);
      else { setUnavailable(true); setError('Upload your PDF again to bring its words into this preview.'); }
    } else choose(sourceMode === 'empty' ? null : student);
  }, [resumeId, pdfId, sourceMode, uploaded]);

  function selectSource(query?: string) {
    const path = location.hash.split('?')[0];
    const next = query ? path + '?' + query : path;
    if (next !== location.hash) location.replace(next);
  }

  async function upload(file: File) {
    setUploading(true);
    setError('');
    try {
      if (file.size > 10_000_000) { setError('This file is larger than 10 MB. Upload a smaller resume PDF.'); return; }
      setUploaded(await fromUploadedResume(await file.arrayBuffer()));
      selectSource('source=upload');
      setChooseResume(false);
    } catch (e) { setError(readError(e)); }
    finally { setUploading(false); if (input.current) input.current.value = ''; }
  }

  function selectResume(id: string) {
    const resume = store.get(id);
    if (resume) selectSource('resume=' + encodeURIComponent(id));
    else setError('This resume is no longer saved on this device. Choose another resume.');
  }

  async function startDesign(chosenRole?: string) {
    if (opening.current || busy || invalid || checking) return;
    if (chosenRole === undefined && source && source !== student && !p.role.trim()) {
      setRole('');
      roleQuestion.current?.showModal();
      return;
    }
    roleQuestion.current?.close();
    opening.current = true;
    setSaving(true);
    try {
      const already = source && existingWebsite(source, await portfolios.list());
      if (already && !another) { setSaved(list => [already, ...list.filter(item => item.id !== already.id)]); return; }
      if (p.pdfSource) greeting.text = 'Filled from your PDF. Read through the page once to check that the words are in the right places.';
      keepStorage();
      await portfolios.save(chosenRole === undefined ? p : { ...p, role: chosenRole.trim() });
      location.hash = `#/portfolio/${p.id}`;
    } finally { opening.current = false; setSaving(false); }
  }

  const previousWebsite = existing && !another && <div className="website-existing">
    <p>You already made a website from this resume.</p>
    <div className="actions"><a className="btn" href={`#/portfolio/${existing.id}`}>Open it</a><button type="button" className="btn" onClick={() => setAnother(true)}>Make another</button></div>
  </div>;

  return (
    <Room here="portfolio" kind="portfolio" open={known} name={`${design.name} design`} onClose={close}
      rack={<>
        <div className="rack-head"><h1>Turn your resume into a website</h1></div>
        <section className="website-source" aria-label="Choose words for your website">
          <div className="actions">
            <button type="button" className="btn primary" disabled={busy || saving} aria-expanded={resumes.length > 1 ? chooseResume : undefined} onClick={() => {
              if (resumes.length === 1) selectResume(resumes[0].id);
              else if (resumes.length > 1) setChooseResume(open => !open);
              else setError('Make a resume first or upload a resume PDF.');
            }}>Use my resume</button>
            <button type="button" className="btn" disabled={busy || saving} onClick={() => input.current?.click()}>{busy ? 'Reading your PDF…' : 'Upload a resume PDF'}</button>
          </div>
          {chooseResume && <label className="field"><span className="label">Which resume?</span>
            <select value={selected} onChange={e => { if (e.target.value) selectResume(e.target.value); }}>
              <option value="" disabled>Choose a saved resume</option>
              {resumes.map(r => <option key={r.id} value={r.id}>{clean(r.basics.name) || 'Unnamed resume'} ({new Date(r.updatedAt).toLocaleDateString()})</option>)}
            </select>
          </label>}
          <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
          <div className="actions source-examples">
            <button type="button" className="link" aria-pressed={source === student} disabled={busy || saving} onClick={() => { selectSource(); setChooseResume(false); }}>Use a made-up student</button>
            <button type="button" className="link" aria-pressed={source === null} disabled={busy || saving} onClick={() => { selectSource('source=empty'); setChooseResume(false); }}>Start empty</button>
          </div>
          {error && <p className="error" role="alert">{error} {invalid && selected && <a href={`#/edit/${selected}/2/name`}>Edit my resume</a>}</p>}
          {!error && source !== student && <p className="hint" role="status">{source?.name ? <>Previewing with <b>{source.name}</b>’s words.</> : source ? 'Previewing with the words from your PDF.' : 'Previewing an empty website.'}</p>}
          {previousWebsite}
        </section>
        <DesignChooser words={source !== student && !invalid ? source ?? forDesign(null, design.id, colours.id) : undefined} selected={design.id} onSelect={d => look(d.id)} always />
        <SavedPortfolios />
        <p className="rack-other">Have a website already? <a href="#/code">Change the words in it</a></p>
      </>}
      stand={<>
        <div className="stand-bar">
          <div className="stand-name"><h2>{design.name}</h2><p>{design.about}</p></div>
          <Steps ids={rack.map(d => d.id)} at={design.id} what="design" onStep={id => look(id, true)} />
          <button type="button" className="btn primary" disabled={checking || busy || saving || invalid || !!(existing && !another)} onClick={() => void startDesign()}>{saving ? 'Opening…' : 'Use this design'}</button>
        </div>
        <LivePreview p={p} size={size} name={design.name} />
        <dialog className="role-question" ref={roleQuestion} aria-labelledby="portfolio-role-question">
          <form onSubmit={e => { e.preventDefault(); void startDesign(role); }}>
            <h2 id="portfolio-role-question">Which job do you want?</h2>
            <Field label="Job title (optional)" value={role} onChange={value => setRole(value.slice(0, 72))} />
            {suggestions && <div className="actions" aria-label="Suggestions for your course">{suggestions.map(title => <button key={title} className="chip" type="button" aria-pressed={role === title} onClick={() => setRole(title)}>{title}</button>)}</div>}
            <div className="actions"><button className="btn primary" type="submit" disabled={!role.trim()}>Continue</button><button className="btn" type="button" onClick={() => void startDesign('')}>Skip</button></div>
          </form>
        </dialog>
        <div className="stand-tools">
          <div className="modes" role="group" aria-label="Screen size"><button type="button" aria-pressed={size === 'computer'} onClick={() => setSize('computer')}>Computer</button><button type="button" aria-pressed={size === 'phone'} onClick={() => setSize('phone')}>Phone</button></div>
          <div className="dots" role="radiogroup" aria-label="Colours">{design.colours.map(c => <label key={c.id} title={c.name}><input type="radio" className="sr" name="look-colours" aria-label={c.name} checked={c.id === colours.id} onChange={() => setTint(c.id)} /><span aria-hidden="true">{swatch(c).slice(0, 4).map((v, i) => <i key={i} style={{ background: v }} />)}</span></label>)}</div>
          {previousWebsite && <div className="stand-source-note">{previousWebsite}</div>}
          {invalid && <p className="stand-source-note error">{error || nameNeeded}</p>}
        </div>
      </>} />
  );
}
