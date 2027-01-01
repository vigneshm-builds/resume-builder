import { branchById } from '../data/branches';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fitAdvice, missingBasics } from '../data/advice';
import { clean, type Resume } from '../data/model';
import { FontLoadError } from '../engine/fonts';
import { keepStorage, store } from '../data/store';
import type { SaveStatus } from '../data/storage';
import { Icon } from './icons';
import { Pages, useLayout } from './PagePreview';
import type { AdvertDraft, FixAction } from './ScoreView';
import { JobVersion } from './JobVersion';
import { ScorePanel } from './ScorePanel';
import { FinishFields, STEPS, type Update } from './steps';
import { websiteRoom } from '../portfolio/resumeSource';
import { StorageWarning } from './StorageWarning';
import { SaveMessage } from './SaveMessage';

const fileName = (r: Resume) => `${clean(r.basics.name).replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'My'}_Resume.pdf`;

const finishParts = new Map<string, 'version' | 'template' | 'score' | 'notes' | ''>();

export function Editor({ initial, step: requested, ask }: { initial: Resume; step: number; ask: string }) {
  const step = Math.min(Math.max(requested, 0), STEPS.length - 1);
  const [r, setR] = useState(initial), [saveStatus, setSaveStatus] = useState<SaveStatus>(() => store.failure(initial.id) ?? 'saved'), [busy, setBusy] = useState(false), [message, setMessage] = useState<{ bad?: boolean; text: string } | null>(null);
  const { layout, preview, fonts, failed, retry, updating, loading } = useLayout(r), dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), first = useRef(true), latest = useRef(r);
  const [downloadFontFailed, setDownloadFontFailed] = useState(false);
  const [part, setPart] = useState(() => finishParts.get(initial.id) ?? '');
  const last = step === STEPS.length - 1, S = STEPS[step];
  // Decided when the step opens, not on every answer, or the screen would change while typing
  const begin = useMemo(() => S.start?.(latest.current), [step, ask]);
  const asks = S.asks(r), q = Math.max(0, asks.findIndex(x => x.id === (ask || begin))), A = asks[q];

  const draft = useRef<AdvertDraft>({ description: initial.job?.advert ?? '', checked: '', hidden: [] }).current;
  const pending = useRef<(() => void) | null>(null);
  const [undo, setUndo] = useState<{ name: string; before: Resume } | null>(null);
  function stage(next: Resume) {
    latest.current = next;
    store.stage(next);
    setSaveStatus(store.failure(next.id) ?? 'saving');
    setR(next);
  }
  const set: Update = (p, deleted) => {
    setMessage(null);
    setUndo(deleted ? { name: deleted, before: latest.current } : null);
    stage({ ...latest.current, ...p, updatedAt: Date.now() });
  };
  const flush = (id = initial.id) => {
    setSaveStatus(store.flush(id) ? 'saved' : store.failure(id) ?? 'blocked');
  };
  // Save shortly after typing stops, and at once when the page is closed or hidden
  useEffect(() => {
    if (!store.unsaved(r.id) || r === initial) return;
    const t = setTimeout(flush, 250);
    return () => clearTimeout(t);
  }, [r, initial]);
  // The page shows with small fonts first. Get the full ones once it is drawn, before the student may go offline.
  const ready = !!layout;
  useEffect(() => {
    if (!fonts || !layout) return;
    let stop = false;
    const used = layout.pages.flatMap(p => p.ops.flatMap(o => o.t === 'text' ? [o.file] : []));
    const t = setTimeout(() => void fonts.prepare(used, () => stop).catch(() => { /* Download asks again. */ }), 600);
    return () => { stop = true; clearTimeout(t); };
  }, [fonts, ready]);
  useEffect(() => {
    const save = () => flush(initial.id);
    const other = (e: StorageEvent) => {
      if (e.key === store.key(initial.id) && !store.unsaved(initial.id)) {
        const n = store.parse(e.newValue);
        if (n) { latest.current = n; setR(n); }
      }
    };
    addEventListener('pagehide', save); document.addEventListener('visibilitychange', save); addEventListener('storage', other);
    return () => { store.flush(initial.id); removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', save); removeEventListener('storage', other); };
  }, [initial]);
  useEffect(() => {
    document.title = `${S.name} | Resume Builder`;
    if (first.current) { first.current = false; heading.current?.focus({ preventScroll: true }); return; }
    setUndo(null);
    if (pending.current) { pending.current(); pending.current = null; }
    else heading.current?.focus({ preventScroll: true });
  }, [S, A.id]);

  const go = (n: number, to = '') => { location.hash = `#/edit/${r.id}/${n + 1}${to ? `/${to}` : ''}`; };
  const fix: FixAction = (input, target) => {
    function open(step: number, question = '', selector = 'input,textarea,button', index = 0) {
      pending.current = () => {
        const body = document.querySelector('.step-body');
        const field = body?.querySelectorAll<HTMLElement>(selector)[index] ?? body?.querySelector<HTMLElement>('input,textarea,button');
        field?.focus();
      };
      go(step, question);
    }
    if (typeof target !== 'string') {
      const to = input.destinations?.get(target);
      if (to) {
        const field = to.section === 'projects' ? 'projects' : 'experience';
        const lines = r[field].find(item => item.id === to.id)?.bullets ?? [];
        const index = lines.flatMap((line, i) => clean(line) ? [i] : [])[to.index];
        return open(field === 'projects' ? 5 : 4, to.id + '-b', '.lines textarea', index);
      }
      if (target.kind === 'bullet') {
        const text = target.text;
        const awards = /achievement|award/i.test(target.location);
        const lines = awards ? r.achievements : r.positions;
        return open(6, awards ? 'wins' : 'roles', '.lines textarea', lines.findIndex(t => clean(t) === text));
      }
      target = 'notes';
    }
    if (target === 'notes' || target === 'template') {
      const panel = target;
      finishParts.set(r.id, panel);
      setPart(panel);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('#finish-' + panel + ' :is(textarea,button,input)')?.focus());
      return;
    }
    if (target === 'name') return open(1, 'name');
    if (target === 'email' || target === 'phone') return open(1, 'reach', target === 'email' ? 'input[type=email]' : 'input[type=tel]');
    if (target === 'school' || target === 'degree') return open(2, input.periods?.find(p => p.group === 'education')?.id ?? r.education[0]?.id, 'input', target === 'school' ? 1 : 0);
    if (target.startsWith('date:')) {
      const id = target.slice(5);
      if (r.education.some(e => e.id === id)) return open(2, id, 'select');
      return open(r.projects.some(w => w.id === id) ? 5 : 4, id + '-a', 'select[aria-label^="Started"]');
    }
    if (target.startsWith('skill')) {
      const word = target.slice(6);
      const label = r.skills.find(g => g.items.includes(word))?.label ?? Object.entries(branchById(r.branch).skills).find(([, words]) => words.includes(word))?.[0];
      return open(3, label?.replace(/\W/g, ''), 'input');
    }
    const item = input.periods?.find(p => p.group !== 'education');
    if (item) return open(item.group === 'projects' ? 5 : 4, item.id + '-b', '.actions button');
    open(5, 'all', '.btn');
  };
  // Going back into a step opens its last question, not its first
  const onward = () => (A.next ? go(step, A.next) : asks[q + 1] ? go(step, asks[q + 1].id) : go(step + 1));
  const backward = () => (A.back ? go(step, A.back) : A.id !== begin && asks[q - 1] ? go(step, asks[q - 1].id) : go(step - 1, STEPS[step - 1].asks(r).at(-1)!.id));
  const more = !!(A.next || asks[q + 1]), canBack = step > 0 || q > 0;
  const make = async (share: boolean) => {
    if (!layout || !fonts || updating || busy) return;
    setBusy(true); setMessage(null); setDownloadFontFailed(false);
    try {
      const { makePdf } = await import('../engine/pdf');
      const bytes = await makePdf(r, layout, fonts), file = new File([bytes as BlobPart], fileName(r), { type: 'application/pdf' });
      keepStorage();
      if (share) { await navigator.share({ files: [file] }); return; }
      const url = URL.createObjectURL(file), a = document.createElement('a');
      a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage({ text: `Downloaded ${file.name}` });
    } catch (e) {
      if (e instanceof FontLoadError) setDownloadFontFailed(true);
      else if ((e as Error).name !== 'AbortError') setMessage({ bad: true, text: 'The PDF could not be made. If you see “Save and update”, choose it before downloading again.' });
    } finally { setBusy(false); }
  };
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });
  const advice = layout && fitAdvice(r, layout), todo = missingBasics(r), started = !!clean(r.basics.name) || step > 1;

  const fit = advice && layout && (
    <div className={`fit ${layout.state}`}>
      <p><Icon name={layout.state === 'full' ? 'check' : layout.state === 'over' ? 'alert' : 'page'} />{advice.title}</p>
      {advice.tips.length > 0 && <ul>{advice.tips.map(t => <li key={t}>{t}</li>)}</ul>}
      {layout.missing.length > 0 && <p className="hint">These characters cannot be printed and were left out: {layout.missing.slice(0, 12).join(' ')}</p>}
    </div>
  );
  const fontProblem = (again: () => void) => <div className="font-problem"><p role="alert">Connect to load this template’s fonts{r.template !== 'classic' ? ', or use Overleaf Classic offline.' : '.'}</p>{r.template !== 'classic' && <button type="button" className="btn" onClick={() => set({ template: 'classic', templateChosen: true })}>Use Overleaf Classic</button>}<button type="button" className="btn" onClick={again}>Try again</button></div>;
  const drawn = preview?.layout, drawnResume = preview?.resume ?? r;
  const pages = <>{failed && fontProblem(retry)}{(drawn || !failed) && <Pages result={drawn ?? null} resume={drawnResume} mark />}</>;

  return (
    <div className="editor">
      <header className="bar">
        <a className="tool" href="#/" aria-label="All resumes"><Icon name="back" /></a>
        <p className="bar-name">{clean(r.basics.name) || 'New resume'}</p>
        <SaveMessage status={saveStatus} />
        <button type="button" className="btn see" onClick={() => dialog.current?.showModal()}><Icon name="page" /><span className="see-small">See page</span><span className="see-wide">Enlarge page</span></button>
      </header>
      {(saveStatus === 'full' || saveStatus === 'blocked') && <StorageWarning failure={saveStatus} retry={() => flush()} />}

      <nav className="steps" aria-label="Steps">
        <ol>{STEPS.map((s, i) => (
          <li key={s.name}><a href={`#/edit/${r.id}/${i + 1}`} aria-current={i === step ? 'step' : undefined} className={s.done(r) ? 'done' : ''}>
            <span className="dot">{s.done(r) ? <Icon name="check" /> : i + 1}</span>{' '}<span className="step-name">{s.name}{s.done(r) && <span className="sr">, filled in</span>}</span>
          </a></li>
        ))}</ol>
      </nav>

      <main className={last ? 'work work-finish' : 'work'} data-scroll-place="work">
        <p className="sr" role="status">{loading ? 'Loading the page' : layout?.state === 'over' ? 'Your resume is too long for one page.' : ''}</p>
        <div className="turn" key={S.name + A.id} onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !e.target.form && !last) { e.preventDefault(); onward(); } }}>
          {asks.length > 1 && <p className="where">{S.name}, {q + 1} of {asks.length}</p>}
          <h1 ref={heading} tabIndex={-1}>{last && r.job ? r.job.name : A.title}</h1>
          {A.help && <p className="lead">{A.help}</p>}
          {!last && <div className="step-body">{A.body({ r, set, go: id => go(step, id) })}</div>}
        </div>
        {last && <div className="finish-actions">
          <div className="actions">
            <a className="btn" tabIndex={0} href={websiteRoom('resume', r.id)} onClick={() => flush()}>Make a website</a>
            {canShare && <button type="button" className="btn" disabled={!layout || updating || busy} onClick={() => make(true)}><Icon name="share" />Share</button>}
          </div>
          {message && <p className={message.bad ? 'error' : 'ok'} role={message.bad ? 'alert' : 'status'}>{message.text}</p>}
          {failed ? fontProblem(retry) : downloadFontFailed && fontProblem(() => void make(false))}
          {loading && <p className="hint" aria-hidden="true">Loading the page…</p>}
        </div>}
        {last && layout?.state === 'over' && <div className="finish-over">{fit}</div>}
        {last && todo.length > 0 && <div className="todo todo-finish"><p>Before you send it</p><ul>{todo.map(t => <li key={t.text}><button type="button" className="link" onClick={() => go(t.step)} aria-label={t.text}>{t.text.replace(/^Add your /, 'Add ').replace('phone number', 'phone')}</button></li>)}</ul></div>}
        {last && <section className="finish" aria-label="Finish options">
          <div className="finish-options">
            {([['template', 'Template'], ['score', 'Resume Strength and job match'], ['notes', 'Notes and section order'], ['version', 'Make a version for a job']] as const).map(([id, label]) => (
              <section key={id} className="finish-part">
                <h2><button type="button" aria-expanded={part === id} aria-controls={`finish-${id}`} onClick={() => {
                  const next = part === id ? '' : id;
                  finishParts.set(r.id, next); setPart(next);
                }}>{label}<span aria-hidden="true">{part === id ? '−' : '+'}</span></button></h2>
                <div id={`finish-${id}`} className="finish-content" hidden={part !== id}>
                  {id === 'version' ? <JobVersion resume={r} /> : id === 'score' ? <ScorePanel draft={draft} onFix={fix} resume={r} layout={layout} /> : <FinishFields r={r} set={set} part={id} />}
                  {id === 'notes' && <>
                    {layout?.state !== 'over' && <div className="fit-inline">{fit}</div>}
                    <p className="hint">Your resume is saved only in this browser. Clearing your browsing data deletes it, so keep the PDF.</p>
                  </>}
                </div>
              </section>
            ))}
          </div>
        </section>}
      </main>
      <div className="foot">
        {canBack && <button type="button" className="btn" onClick={backward}><Icon name="back" />Back</button>}
        {last && <button type="button" className="btn primary" disabled={!layout || updating || busy} onClick={() => make(false)}><Icon name="download" />{busy ? 'Making your PDF…' : layout?.state === 'over' ? `Download PDF (${layout.pages.length} pages)` : 'Download PDF'}</button>}
        {!last && <button type="button" className="btn primary" onClick={onward}>{A.nextLabel ?? (more ? 'Next' : `Next: ${STEPS[step + 1].name}`)}<Icon name="next" /></button>}
      </div>

      <div className="undo-area">{undo && <p className="undo"><span role="status">Deleted {undo.name}</span><button type="button" onClick={() => { stage({ ...undo.before, updatedAt: Date.now() }); setUndo(null); }}>Undo</button></p>}</div>

      <aside className="desk" aria-label="Your page">
        {started && fit}
        <div className="sheet">{failed && !last && fontProblem(retry)}{(drawn || !failed) && <Pages result={drawn ? { ...drawn, pages: drawn.pages.slice(0, 1) } : null} resume={drawnResume} mark />}</div>
      </aside>

      <dialog ref={dialog} className="overlay" aria-label="Your page" onClick={e => e.target === dialog.current && dialog.current.close()}>
        <div className="overlay-head"><button type="button" className="btn" onClick={() => dialog.current?.close()}><Icon name="close" />Close</button></div>
        {started && fit}
        <div className="sheet">{pages}</div>
      </dialog>
    </div>
  );
}
