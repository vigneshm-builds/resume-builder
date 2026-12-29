import { useEffect, useState } from 'react';
import { designById } from '../portfolio/designs';
import type { Portfolio } from '../portfolio/model';
import { portfolios } from '../portfolio/store';
import { Icon } from './icons';

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function SavedPortfolios() {
  const [list, setList] = useState<Portfolio[]>([]), [asking, setAsking] = useState('');
  const refresh = () => { void portfolios.list().then(setList); };
  useEffect(() => { refresh(); const t = setTimeout(refresh, 400); return () => clearTimeout(t); }, []);
  if (!list.length) return null;
  return (
    <section className="saved" aria-labelledby="mine-h"><h2 id="mine-h">Your portfolios</h2>
      <ul>{list.map(p => (
        <li key={p.id}><a href={`#/portfolio/${p.id}`}><span><b>{p.name || 'Unnamed portfolio'}</b><small>{designById(p.design).name}, edited {day(p.updatedAt)}</small></span></a>
          {asking === p.id
            ? <div className="actions"><button type="button" className="btn danger" onClick={() => { void portfolios.remove(p.id).then(refresh); }}>Delete for good</button><button type="button" className="btn" onClick={() => setAsking('')}>Keep it</button></div>
            : <div className="actions"><button type="button" className="tool" onClick={() => setAsking(p.id)} aria-label={`Delete the portfolio of ${p.name || 'no name'}`} title="Delete"><Icon name="trash" /></button></div>}</li>
      ))}</ul></section>
  );
}
