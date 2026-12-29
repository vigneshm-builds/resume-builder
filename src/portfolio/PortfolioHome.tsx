import { useEffect, useRef, useState } from 'react';
import { clean, type Resume } from '../data/model';
import { SAMPLES } from '../data/samples';
import { keepStorage, store } from '../data/store';
import { pdfProblem } from '../ui/Upload';
import { Icon } from '../ui/icons';
import { DesignChooser } from './DesignChooser';
import { DESIGNS, designById, licencePage } from './designs';
import { fromResume, newPortfolio, type Portfolio } from './model';
import { greeting, portfolios } from './store';
import './portfolio.css';

const inDesign = (id: string): Portfolio => ({ ...newPortfolio(), design: designById(id).id, colours: designById(id).colours[0].id });
export async function makePortfolio(from?: Resume, design = DESIGNS[0].id, ready?: Portfolio) {
  const p = ready ?? (from ? fromResume(from, inDesign(design)) : inDesign(design));
  keepStorage();
  await portfolios.save(p);
  location.hash = `#/portfolio/${p.id}`;
}
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function PortfolioHome() {
  const [list, setList] = useState<Portfolio[]>([]), [asking, setAsking] = useState(''), [resumes] = useState(() => store.list().filter(r => clean(r.basics.name)));
  const [selected, setSelected] = useState<string>(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pdf = useRef<HTMLInputElement>(null), fill = useRef<HTMLHeadingElement>(null);
  const design = selected ?? DESIGNS[0].id;
  const readPdf = async (file: File) => {
    setBusy(true); setError('');
    try {
      if (file.size > 10_000_000) { setError('This file is larger than 10 MB. A resume PDF is usually under 1 MB.'); return; }
      const [buffer, { openPdf }, { fromPdf }] = await Promise.all([file.arrayBuffer(), import('../pdf/open'), import('./fromPage')]), got = await openPdf(new Uint8Array(buffer));
      if (got.kind === 'ours') store.save(got.resume); else greeting.text = 'Filled from your PDF. Read through the page once, because a PDF does not say which words are which.';
      await makePortfolio(undefined, design, got.kind === 'ours' ? fromResume(got.resume, inDesign(design)) : fromPdf(got.page, inDesign(design)));
    } catch (e) { setError(pdfProblem(e)?.replace('edited here', 'read here') ?? 'This PDF could not be read. You can start with nothing and type in the page instead.'); }
    finally { setBusy(false); if (pdf.current) pdf.current.value = ''; }
  };
  const refresh = () => { void portfolios.list().then(setList); };
  useEffect(() => { document.title = 'Make a portfolio | Resume Builder'; refresh(); }, []);
  return (
    <div className="folio-home portfolio-home-layout">
      <div className="portfolio-home-scroll">
      <header className="top wrap"><a className="brand" href="#/">Resume Builder</a><a href="#/code">Edit a portfolio you already have</a></header>
      <main className="wrap">
        <h1>Turn your resume into a portfolio website</h1>
        <p className="sub">Pick a 3D or classic design, change any words, then download the finished website. It is free, and nothing leaves this device.</p>
        <section aria-labelledby="look-h"><h2 id="look-h">Choose a design</h2>
          <DesignChooser selected={selected} onSelect={next => setSelected(next.id)} pageSize={12} />
          <p className="hint"><a href={licencePage} target="_blank" rel="noreferrer">Portfolio design licences</a></p>
        </section>
        <section aria-labelledby="fill-h"><h2 ref={fill} tabIndex={-1} id="fill-h">Fill {designById(design).name} from</h2>
          <ul className="sources">
            {resumes.map(r => <li key={r.id}><button type="button" onClick={() => void makePortfolio(r, design)}><b>{clean(r.basics.name)}</b><span>Your resume, edited {day(r.updatedAt)}</span></button></li>)}
            <li><button type="button" disabled={busy} onClick={() => pdf.current?.click()}><b>{busy ? 'Reading your PDF…' : 'A resume PDF'}</b><span>One page, from Word, Overleaf or Google Docs</span></button></li>
            <li><button type="button" onClick={() => void makePortfolio(Object.values(SAMPLES)[0], design)}><b>A made-up student</b><span>See how it looks first</span></button></li>
            <li><button type="button" onClick={() => void makePortfolio(undefined, design)}><b>Nothing yet</b><span>Type everything in the page</span></button></li>
          </ul>
          <input ref={pdf} type="file" accept="application/pdf,.pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void readPdf(f); }} />
          <p className="error" role="alert">{error}</p>
          {!resumes.length && <p className="hint">No resume yet? <a href="#/">Make one here first</a> and the portfolio fills itself.</p>}
        </section>
        {list.length > 0 && <section className="saved" aria-labelledby="mine-h"><h2 id="mine-h">Your portfolios</h2>
          <ul>{list.map(p => (
            <li key={p.id}><a href={`#/portfolio/${p.id}`}><span><b>{p.name || 'Unnamed portfolio'}</b><small>{designById(p.design).name}, edited {day(p.updatedAt)}</small></span></a>
              {asking === p.id
                ? <div className="actions"><button type="button" className="btn danger" onClick={() => { void portfolios.remove(p.id).then(refresh); }}>Delete for good</button><button type="button" className="btn" onClick={() => setAsking('')}>Keep it</button></div>
                : <div className="actions"><button type="button" className="tool" onClick={() => setAsking(p.id)} aria-label={`Delete the portfolio of ${p.name || 'no name'}`} title="Delete"><Icon name="trash" /></button></div>}</li>
          ))}</ul></section>}
      </main>
      </div>
      {selected && <footer className="use-design">
        <div className="wrap">
          <p>{designById(selected).name}</p>
          <button type="button" className="btn primary" onClick={() => {
            fill.current?.focus({ preventScroll: true });
            fill.current?.scrollIntoView({ block: 'start' });
          }}>Use this design</button>
        </div>
      </footer>}
    </div>
  );
}
