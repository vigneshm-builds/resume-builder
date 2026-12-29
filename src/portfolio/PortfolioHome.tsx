import { useEffect, useMemo, useRef, useState } from 'react';
import { clean, type Resume } from '../data/model';
import { SAMPLES } from '../data/samples';
import { keepStorage, store } from '../data/store';
import { useUpdateHold } from '../ui/fields';
import { Icon } from '../ui/icons';
import { Room, Steps, useLook } from '../ui/Room';
import { SavedPortfolios } from '../ui/SavedPortfolios';
import { pdfProblem } from '../ui/Upload';
import { DesignChooser } from './DesignChooser';
import { DESIGNS, designById, swatch } from './designs';
import { LivePreview, type Size } from './LivePreview';
import { fromResume, newPortfolio, type Portfolio } from './model';
import { greeting, portfolios } from './store';
import './portfolio.css';

type Pick = { design: string; colours: string };
const inDesign = (pick: Pick): Portfolio => ({ ...newPortfolio(), ...pick });
export async function makePortfolio(from?: Resume, pick: Pick = { design: DESIGNS[0].id, colours: DESIGNS[0].colours[0].id }, ready?: Portfolio) {
  const p = ready ?? (from ? fromResume(from, inDesign(pick)) : inDesign(pick));
  keepStorage();
  await portfolios.save(p);
  location.hash = `#/portfolio/${p.id}`;
}
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const student = Object.values(SAMPLES)[0];

/** Where the words come from. It opens once a design is chosen. */
function Fill({ pick, resumes, onClose }: { pick: Pick; resumes: Resume[]; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), pdf = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { if (!box.current?.open) box.current?.showModal(); }, []);
  useUpdateHold(busy ? 'Finish reading your PDF before you try the update again.' : undefined);
  const readPdf = async (file: File) => {
    setBusy(true); setError('');
    try {
      if (file.size > 10_000_000) { setError('This file is larger than 10 MB. A resume PDF is usually under 1 MB.'); return; }
      const [buffer, { openPdf }, { fromPdf }] = await Promise.all([file.arrayBuffer(), import('../pdf/open'), import('./fromPage')]), got = await openPdf(new Uint8Array(buffer));
      if (got.kind === 'ours') store.save(got.resume); else greeting.text = 'Filled from your PDF. Read through the page once, because a PDF does not say which words are which.';
      await makePortfolio(undefined, pick, got.kind === 'ours' ? fromResume(got.resume, inDesign(pick)) : fromPdf(got.page, inDesign(pick)));
    } catch (e) { setError(pdfProblem(e)?.replace('edited here', 'read here') ?? 'This PDF could not be read. You can start with nothing and type in the page instead.'); }
    finally { setBusy(false); if (pdf.current) pdf.current.value = ''; }
  };
  return (
    <dialog ref={box} className="fill" aria-labelledby="fill-h" onClose={onClose} onCancel={e => { if (e.target !== e.currentTarget || busy) { e.stopPropagation(); if (busy) e.preventDefault(); } }}>
      <header><h2 id="fill-h">Fill {designById(pick.design).name} from</h2><button type="button" className="tool" aria-label="Close" disabled={busy} onClick={() => box.current?.close()}><Icon name="close" /></button></header>
      <ul className="sources">
        {resumes.map(r => <li key={r.id}><button type="button" onClick={() => void makePortfolio(r, pick)}><b>{clean(r.basics.name)}</b><span>Your resume, edited {day(r.updatedAt)}</span></button></li>)}
        <li><button type="button" disabled={busy} onClick={() => pdf.current?.click()}><b>{busy ? 'Reading your PDF…' : 'A resume PDF'}</b><span>One page, from Word, Overleaf or Google Docs</span></button></li>
        <li><button type="button" onClick={() => void makePortfolio(student, pick)}><b>A made-up student</b><span>Try the editor first</span></button></li>
        <li><button type="button" onClick={() => void makePortfolio(undefined, pick)}><b>Nothing yet</b><span>Type everything in the page</span></button></li>
      </ul>
      <input ref={pdf} type="file" accept="application/pdf,.pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) void readPdf(f); }} />
      <p className="error" role="alert">{error}</p>
    </dialog>
  );
}

export function PortfolioHome({ look: asked }: { look?: string }) {
  const [resumes] = useState(() => store.list().filter(r => clean(r.basics.name))), [size, setSize] = useState<Size>(() => (innerWidth < 640 ? 'phone' : 'computer')), [filling, setFilling] = useState(false);
  const { look, close } = useLook('#/portfolio/look'), known = DESIGNS.some(d => d.id === asked), design = designById(known ? asked! : DESIGNS[0].id);
  const [tint, setTint] = useState(''), colours = design.colours.find(c => c.id === tint) ?? design.colours[0], [mine, setMine] = useState(resumes.length > 0);
  const p = useMemo(() => fromResume(mine && resumes[0] ? resumes[0] : student, inDesign({ design: design.id, colours: colours.id })), [mine, resumes, design, colours]);
  useEffect(() => { document.title = 'Make a portfolio | Resume Builder'; }, []);
  return (
    <>
      <Room here="portfolio" kind="portfolio" open={known} name={`${design.name} design`} onClose={close}
        rack={<>
          <div className="rack-head"><h1>Turn your resume into a website</h1>
            <p className="sub">Pick a design to see it working. Then change any words and download it for free.</p></div>
          <SavedPortfolios />
          <DesignChooser selected={design.id} onSelect={d => look(d.id)} always />
          <p className="rack-other">Have a website already? <a href="#/code">Change the words in it</a></p>
        </>}
        stand={<>
          <div className="stand-bar">
            <div className="stand-name"><h2>{design.name}</h2><p>{design.about}</p></div>
            <Steps ids={DESIGNS.map(d => d.id)} at={design.id} what="design" onStep={id => look(id, true)} />
            <button type="button" className="btn primary" onClick={() => setFilling(true)}>Use this design</button>
          </div>
          <LivePreview p={p} size={size} name={design.name} />
          <div className="stand-tools">
            <div className="modes" role="group" aria-label="Screen size"><button type="button" aria-pressed={size === 'computer'} onClick={() => setSize('computer')}>Computer</button><button type="button" aria-pressed={size === 'phone'} onClick={() => setSize('phone')}>Phone</button></div>
            <div className="dots" role="radiogroup" aria-label="Colours">{design.colours.map(c => <label key={c.id} title={c.name}><input type="radio" className="sr" name="look-colours" aria-label={c.name} checked={c.id === colours.id} onChange={() => setTint(c.id)} /><span aria-hidden="true">{swatch(c).slice(0, 4).map((v, i) => <i key={i} style={{ background: v }} />)}</span></label>)}</div>
            {resumes.length > 0 && <label className="tick"><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} />Show my details</label>}
          </div>
        </>} />
      {filling && <Fill pick={{ design: design.id, colours: colours.id }} resumes={resumes} onClose={() => setFilling(false)} />}
    </>
  );
}
