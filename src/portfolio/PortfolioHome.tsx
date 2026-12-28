import { useEffect, useState } from 'react';
import { clean, type Resume } from '../data/model';
import { SAMPLES } from '../data/samples';
import { keepStorage, store } from '../data/store';
import { Icon } from '../ui/icons';
import { designById } from './designs';
import { fromResume, newPortfolio, type Portfolio } from './model';
import { portfolios } from './store';
import './portfolio.css';

export async function makePortfolio(from?: Resume) {
  const p = from ? fromResume(from) : newPortfolio();
  keepStorage();
  await portfolios.save(p);
  location.hash = `#/portfolio/${p.id}`;
}
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function PortfolioHome() {
  const [list, setList] = useState<Portfolio[]>([]), [asking, setAsking] = useState(''), [resumes] = useState(() => store.list().filter(r => clean(r.basics.name)));
  const refresh = () => { void portfolios.list().then(setList); };
  useEffect(() => { document.title = 'Make a 3D portfolio | Resume Builder'; refresh(); }, []);
  return (
    <div className="folio-home">
      <header className="top wrap"><a className="brand" href="#/">Resume Builder</a></header>
      <main className="wrap">
        <h1>Turn your resume into a 3D website</h1>
        <p className="sub">Your projects, skills and marks become a world people scroll through. Change any words, then download the finished website. It is free, and nothing leaves this device.</p>
        <section aria-labelledby="fill-h"><h2 id="fill-h">Fill it from</h2>
          <ul className="sources">
            {resumes.map(r => <li key={r.id}><button type="button" onClick={() => void makePortfolio(r)}><b>{clean(r.basics.name)}</b><span>Your resume, edited {day(r.updatedAt)}</span></button></li>)}
            <li><button type="button" onClick={() => void makePortfolio(Object.values(SAMPLES)[0])}><b>A made-up student</b><span>See how it looks first</span></button></li>
            <li><button type="button" onClick={() => void makePortfolio()}><b>Nothing yet</b><span>Type everything in the page</span></button></li>
          </ul>
          {!resumes.length && <p className="hint">Made your resume here already? It appears in this list. If not, <a href="#/">make your resume first</a> and the portfolio fills itself.</p>}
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
  );
}
