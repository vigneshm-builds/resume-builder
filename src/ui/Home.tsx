import { useEffect, useState } from 'react';
import { ACTIONS, draftBullets, emptyAnswers, RESULTS } from '../data/bullets';
import { clean, uid, type Resume } from '../data/model';
import { store } from '../data/store';
import { TEMPLATES, templateById } from '../engine/templates';
import { Field } from './fields';
import { Hero } from './Hero';
import { SavedFiles, Upload } from './Upload';
import { Icon } from './icons';
import { Later, TemplateThumb } from './PagePreview';
import { DesignPreview } from '../portfolio/DesignPreview';
import { DESIGNS, designById } from '../portfolio/designs';
import { sampleOf } from './samplePage';
import { SavedPortfolios } from './SavedPortfolios';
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

function Saved({ list, refresh }: { list: Resume[]; refresh: () => void }) {
  const [asking, setAsking] = useState('');
  const copy = (r: Resume) => { store.save({ ...r, id: uid(), updatedAt: Date.now() }); refresh(); };
  return (
    <section className="saved" aria-labelledby="saved-h">
      <h2 id="saved-h">Your resumes</h2>
      <ul>
        {list.map(r => (
          <li key={r.id}>
            <a href={`#/edit/${r.id}/${clean(r.basics.name) ? 8 : 1}`}><span className="mini"><TemplateThumb resume={r} template={r.template} /></span>
              <span><b>{clean(r.basics.name) || 'Unnamed resume'}</b><small>{templateById(r.template).name}, edited {new Date(r.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></span></a>
            {asking === r.id
              ? <div className="actions"><button type="button" className="btn danger" onClick={() => { store.remove(r.id); setAsking(''); refresh(); }}>Delete for good</button><button type="button" className="btn" onClick={() => setAsking('')}>Keep it</button></div>
              : <div className="actions"><button type="button" className="tool" onClick={() => copy(r)} aria-label={`Make a copy of ${clean(r.basics.name) || 'this resume'}`} title="Make a copy"><Icon name="copy" /></button><button type="button" className="tool" onClick={() => setAsking(r.id)} aria-label={`Delete ${clean(r.basics.name) || 'this resume'}`} title="Delete"><Icon name="trash" /></button></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

interface InstallEvent extends Event { prompt(): Promise<void> }
export function Home() {
  const [list, setList] = useState(store.list), [install, setInstall] = useState<InstallEvent | null>(null);
  // The editor saves its last words as it closes, just after this page first draws
  useEffect(() => setList(store.list()), []);
  useEffect(() => {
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
          <p className="fact">Free, with no account. Your details stay on this device.</p>
        </main>
      </Hero>
      <nav className="jobs" aria-label="What you can make"><ul className="wrap">
        <li><a href="#/templates"><b>Make a resume</b><span>Answer questions, get one full page</span></a></li>
        <li><a href="#/portfolio"><b>Make a portfolio website</b><span>Your resume, turned into a website</span></a></li>
        <li><a href="#/code"><b>Edit a website you have</b><span>Change its words without reading code</span></a></li>
      </ul></nav>
      <div className="mine wrap">
        {list.length > 0 && <Saved list={list} refresh={() => setList(store.list())} />}
        <SavedFiles />
        <SavedPortfolios />
      </div>

      <section className="shelf-section" aria-labelledby="templates-h">
        <div className="wrap shelf-head"><h2 id="templates-h">{TEMPLATES.length} templates made for freshers</h2>
          <div><p className="sub">No photo and no skill bars. Pick one now, or switch later without typing anything again.</p><a className="btn primary" href="#/templates">See all {TEMPLATES.length} templates</a></div></div>
        <ul className="shelf">{SHELF.map(id => { const t = templateById(id); return <li key={id}><a href={`#/templates/${id}`} aria-label={`Look at ${t.name}`}><Later><TemplateThumb resume={sampleOf(id)} template={id} /></Later></a><p>{t.name}</p></li>; })}</ul>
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
          <Try />
        </div>
      </section>

      <section id="questions" className="faq wrap">
        <h2>Common questions</h2>
        <div>
          <details open><summary>Will it pass the ATS?</summary><p>An ATS is the software companies use to read and sort resumes. These PDFs use real text in a simple reading order, which that software can read. No builder can promise you a shortlist, because every company uses its own rules.</p></details>
          <details><summary>Can I edit a resume I already have?</summary><p>Yes. Upload a one-page, one-column PDF from Overleaf, Word or Google Docs. You change the words and the design stays the same. Scans, photos and two-column pages do not work.</p></details>
          <details><summary>Where is my resume saved?</summary><p>Only in this browser, on this device. There is no account and no server holding your details. Clearing your browsing data deletes saved resumes, so keep your PDF.</p></details>
          <details><summary>Does it work without internet?</summary><p>Yes. After the first visit it opens and makes PDFs offline.</p></details>
          <details><summary>I am not from computer science. Is it for me?</summary><p>Yes. The questions are the same for every branch, and the skill suggestions and examples change to match yours.</p></details>
          <details><summary>What if my details do not fit one page?</summary><p>The app tightens the spacing first, then makes the text slightly smaller, but never too small to read. If it is still too long, it tells you what to cut.</p></details>
        </div>
      </section>

      <section className="close">
        <img src="./rings-flat.webp" width="1200" height="1200" alt="" loading="lazy" />
        <div className="wrap"><h2>Start with your name and course</h2><p>Add your marks, projects and skills after that. Everything you type is saved on this device as you go.</p>
          <button type="button" className="btn light big" onClick={() => start()}>Make my resume</button></div>
      </section>
      <Foot>{install && <button type="button" className="btn" onClick={() => { void install.prompt(); setInstall(null); }}>Install the app</button>}</Foot>
    </div>
  );
}
