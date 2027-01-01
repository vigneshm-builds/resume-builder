import { useEffect, useState } from 'react';
import { ACTIONS, draftBullets, emptyAnswers, RESULTS } from '../data/bullets';
import { clean, uid, type Resume } from '../data/model';
import { store } from '../data/store';
import { TEMPLATES, templateById } from '../engine/templates';
import { Field, focusHeading } from './fields';
import { Backup } from './Backup';
import { Offline } from './Offline';
import { Hero } from './Hero';
import { Upload } from './Upload';
import { Icon } from './icons';
import { Later, SamplePicture } from './SamplePicture';
import { DesignPreview } from '../portfolio/DesignPreview';
import { DESIGNS, designById } from '../portfolio/designs';
import { websiteRoom } from '../portfolio/resumeSource';
import { files, type SavedFile } from '../data/files';
import { portfolios } from '../portfolio/store';
import type { Portfolio } from '../portfolio/model';
import { start } from './start';
import { Foot, Top } from './Top';

/** A few very different ones. The rest are a click away. */
const SHELF = ['jake', 'modern', 'awesome', 'ivy', 'deedy', 'banner', 'timeline', 'lime'], SCREENS = ['skyline', 'bento', 'orange'];

function Try() {
  const [a, setA] = useState({ ...emptyAnswers(), action: 'Designed', what: 'go-kart chassis', tools: 'SolidWorks, ANSYS', result: 'reduced', detail: 'the weight by 12%' });
  const lines = draftBullets(a)[0], result = RESULTS.find(r => r.id === a.result)!;
  return (
    <div className="try">
      <div className="try-form">
        <div className="pair verb">
          <label className="field"><span className="label">I</span><select value={a.action} onChange={e => setA({ ...a, action: e.target.value })}>{ACTIONS.map(([v]) => <option key={v}>{v}</option>)}</select></label>
          <Field label="What?" value={a.what} onChange={what => setA({ ...a, what })} />
        </div>
        <Field label="What did you use?" value={a.tools} onChange={tools => setA({ ...a, tools })} />
        <div className="pair">
          <label className="field"><span className="label">Result</span><select value={a.result} onChange={e => setA({ ...a, result: e.target.value })}>{RESULTS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
          <Field label={`${result.past}…`} value={a.detail} onChange={detail => setA({ ...a, detail })} placeholder={result.example} />
        </div>
      </div>
      <p className="try-line" aria-live="polite">{lines ? <mark>{lines[0]}</mark> : 'Fill in “What?” to see the line.'}</p>
    </div>
  );
}

function Saved() {
  const [list, setList] = useState(store.list), [pdfs, setPdfs] = useState<SavedFile[]>([]), [sites, setSites] = useState<Portfolio[]>([]);
  const [all, showAll] = useState(false), [menu, setMenu] = useState(''), [asking, ask] = useState(false);
  const refresh = () => {
    setList(store.list());
    void files.list().then(setPdfs);
    void portfolios.list().then(setSites);
  };
  useEffect(() => {
    refresh();
    // An editor may still be finishing its last save as Home opens.
    const timer = setTimeout(refresh, 400);
    return () => clearTimeout(timer);
  }, []);
  const work = [
    ...list.map(r => ({ type: 'Resume', job: r.job?.name, name: clean(r.basics.name) || 'Unnamed resume', updatedAt: r.updatedAt,
      href: '#/edit/' + r.id + (clean(r.basics.name) ? '/8' : '/1'), site: websiteRoom('resume', r.id),
      copy: () => { store.save({ ...r, id: uid(), updatedAt: Date.now() }); setMenu(''); refresh(); }, remove: () => store.remove(r.id) })),
    ...pdfs.map(f => ({ type: 'PDF', name: f.name, updatedAt: f.updatedAt, href: '#/file/' + f.id,
      site: websiteRoom('pdf', f.id), copy: null, remove: () => files.remove(f.id) })),
    ...sites.map(p => ({ type: 'Portfolio', name: p.name || 'Unnamed portfolio', updatedAt: p.updatedAt,
      href: '#/portfolio/' + p.id, site: '', copy: null, remove: () => portfolios.remove(p.id) })),
  ].sort((a, b) => b.updatedAt - a.updatedAt);
  // Backup keeps its place when the first work arrives, so its window stays open to say what was added.
  return <section className={work.length ? 'saved' : 'fact backup-empty'} aria-label={work.length ? undefined : 'Saved work'} aria-labelledby={work.length ? 'saved-h' : undefined}>
    {!work.length ? <span>Free. Saved on this device.</span> : <>
    <div className="saved-head"><h2 id="saved-h">Your work</h2>
      {work.length > 3 && <button type="button" className="link" aria-expanded={all} onClick={() => showAll(!all)}>{all ? 'Show less' : 'Show all ' + work.length}</button>}
    </div>
    <ul>{work.slice(0, all ? work.length : 3).map(w => (
      <li key={w.href}>
        <a href={w.href}><b>{w.name}</b><small>{'job' in w && w.job ? w.job : w.type} · {new Date(w.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></a>
        {w.site && <a className="link" href={w.site} aria-label={'Make a website from ' + w.name}>Make a website</a>}
        <button className="tool" type="button" aria-label={'Actions for ' + w.name} aria-expanded={menu === w.href} onClick={() => { ask(false); setMenu(menu === w.href ? '' : w.href); }}>•••</button>
        {menu === w.href && <div className="actions">{asking ? <>
          <button type="button" className="btn danger" onClick={async () => { await w.remove(); setMenu(''); refresh(); }}>Delete for good</button>
          <button type="button" className="btn" onClick={() => ask(false)}>Keep it</button>
        </> : <>
          {w.copy && <button type="button" className="tool" onClick={w.copy} aria-label={'Make a copy of ' + w.name}><Icon name="copy" /></button>}
          <button type="button" className="tool" onClick={() => ask(true)} aria-label={'Delete ' + w.name}><Icon name="trash" /></button>
        </>}</div>}
      </li>
    ))}</ul>
    </>}
    <Backup key="backup" empty={!work.length} refresh={refresh} />
  </section>;
}

interface InstallEvent extends Event { prompt(): Promise<void> }
export function Home() {
  const [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const heading = document.querySelector<HTMLElement>('.hero h1');
    if (location.hash === '#/' && heading) {
      heading.tabIndex = -1;
      focusHeading(heading);
    }
    document.title = 'Free one-page resume builder for students';
    const on = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    addEventListener('beforeinstallprompt', on);
    return () => removeEventListener('beforeinstallprompt', on);
  }, []);
  return (
    <div className="home">
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <Hero>
        <Top />
        <main id="main" tabIndex={-1} className="hero wrap">
          <h1>Everything lines up around you</h1>
          <p>Answer short questions about your marks, projects and internships. The app writes the lines and balances them on a one-page resume.</p>
          <div className="actions"><button type="button" className="btn primary big" onClick={() => start()}>Make my resume</button><Upload /></div>
          <Saved />
        </main>
      </Hero>

      <section className="shelf-section" aria-labelledby="templates-h">
        <div className="wrap shelf-head"><h2 id="templates-h">{TEMPLATES.length} templates made for freshers</h2>
          <div><p className="sub">No photo and no skill bars. Pick one now, or switch later without typing anything again.</p><a className="btn primary" href="#/templates">See all {TEMPLATES.length} templates</a></div></div>
        <ul className="shelf">{SHELF.map(id => { const t = templateById(id); return <li key={id}><a href={`#/templates/${id}`} aria-label={`Look at ${t.name}`}><Later><SamplePicture template={id} /></Later></a><p>{t.name}</p></li>; })}</ul>
      </section>

      <section className="sites" aria-labelledby="sites-h">
        <div className="wrap"><div className="sites-words"><h2 id="sites-h">Your resume can be a website too</h2>
          <p className="sub">Choose from {DESIGNS.length} designs, 3D or classic. Click any words to change them, then download the whole website and put it online for free.</p>
          <div className="actions"><a className="btn primary big" href="#/portfolio">See the designs</a><a className="btn big" href="#/code">Edit a website I have</a></div></div>
          <ul className="screens">{SCREENS.map(id => { const d = designById(id); return <li key={id}><a href={`#/portfolio/look/${id}`} aria-label={`Look at ${d.name}`}><DesignPreview design={d} /></a></li>; })}</ul></div>
      </section>

      <section id="how" className="write">
        <div className="wrap write-in">
          <div><h2>You answer, it writes the bullet</h2><p className="sub">Change any answer and watch the line. Nothing is made up: leave the result empty and it is left out.</p></div>
          <details className="home-expand"><summary>Try the bullet writer</summary><Try /></details>
        </div>
      </section>

      <section id="questions" className="faq wrap">
        <Offline />
        <details className="home-expand"><summary>Common questions</summary><div>
          <details><summary>Will it pass the ATS?</summary><p>An ATS is the software companies use to read and sort resumes. These PDFs use real text in a simple reading order, which that software can read. No builder can promise you a shortlist, because every company uses its own rules.</p></details>
          <details><summary>Can I edit a resume I already have?</summary><p>Yes. Upload a one-page, one-column PDF from Overleaf, Word or Google Docs. You change the words and the design stays the same. For up to four pages or two readable columns, use the words in a new resume. Scans and photos do not work.</p></details>
          <details><summary>Where is my resume saved?</summary><p>Only in this browser, on this device. There is no account and no server holding your details. Clearing your browsing data deletes saved work. Save a backup first.</p></details>
          <details><summary>Does it work without internet?</summary><p>After the first visit you can make a PDF with Overleaf Classic offline. Open other tools and designs online once, or save everything here.</p></details>
          <details><summary>I am not from computer science. Is it for me?</summary><p>Yes. The questions are the same for every branch, and the skill suggestions and examples change to match yours.</p></details>
          <details><summary>What if my details do not fit one page?</summary><p>The app tightens the spacing first, then makes the text slightly smaller, but never too small to read. If it is still too long, it tells you what to cut.</p></details>
        </div></details>
      </section>

      <section className="close">
        <Later><img src="./rings-flat.webp" width="1200" height="1200" alt="" /></Later>
        <div className="wrap"><h2>Start with your name and course</h2><p>Add your marks, projects and skills after that. Everything you type is saved on this device as you go.</p>
          <button type="button" className="btn light big" onClick={() => start()}>Make my resume</button></div>
      </section>
      <Foot>{install && <button type="button" className="btn" onClick={() => { void install.prompt(); setInstall(null); }}>Install the app</button>}</Foot>
    </div>
  );
}
