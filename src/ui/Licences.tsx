import { useEffect } from 'react';
import { TEMPLATES } from '../engine/templates';
import { DESIGNS, licencePage } from '../portfolio/designs';
import { Foot, Top } from './Top';

/** Everything borrowed, and who made it */
export function Licences() {
  useEffect(() => { document.title = 'Licences and credits | Resume Builder'; }, []);
  return (
    <div className="room-page">
      <Top here="licences" />
      <main className="wrap licences">
        <h1>Licences and credits</h1>
        <p className="sub">Parts of this app come from people who share their work for free. Each website you download carries the licences it needs.</p>
        <section><h2>Resume templates</h2>
          <p>These are our own versions of open-source resumes.</p>
          <ul>{TEMPLATES.filter(t => t.credit).map(t => <li key={t.id}><b>{t.name}</b><span>{t.credit}</span></li>)}</ul></section>
        <section><h2>Portfolio designs</h2>
          <p><a href={licencePage} target="_blank" rel="noreferrer">Read the full licence of each design</a></p>
          <ul>{DESIGNS.filter(d => d.upstream).map(d => <li key={d.id}><b>{d.name}</b><span>{d.upstream!.author}</span></li>)}</ul></section>
        <section><h2>Fonts and icons</h2>
          <p>Computer Modern, Source Sans, Source Serif, Carlito, Tinos, Arimo, Libre Franklin, Onest and the other resume fonts are under the <a href="./fonts/LICENSES.txt">Open Font License</a>. Contact icons are by Font Awesome (CC BY 4.0). The students in our samples are made up.</p></section>
      </main>
      <Foot />
    </div>
  );
}
