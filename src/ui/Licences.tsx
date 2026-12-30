import { useEffect, useState } from 'react';
import { TEMPLATES } from '../engine/templates';
import { DESIGNS, licencePage } from '../portfolio/designs';
import { Foot, Top } from './Top';

/** Everything borrowed, and who made it */
export function Licences() {
  useEffect(() => { document.title = 'Licences and credits | Resume Builder'; }, []);
  const [search, setSearch] = useState(''), [notices, setNotices] = useState<Record<string, string[]>>({});
  useEffect(() => {
    // Read the same complete notices as the standalone credits page, including local fonts.
    const controller = new AbortController();
    void fetch(licencePage, { signal: controller.signal }).then(response => response.text()).then(text => {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      setNotices(Object.fromEntries([...doc.querySelectorAll('section[id]')].map(section =>
        [section.id, [...section.querySelectorAll('h3, pre')].map(node => node.textContent ?? '')])));
    }).catch(() => { /* Keep the source link available if the notices aren't cached. */ });
    return () => controller.abort();
  }, []);
  const matches = (...words: string[]) => words.join(' ').toLowerCase().includes(search.trim().toLowerCase());
  const templates = TEMPLATES.filter(t => t.credit && matches(t.name, t.credit));
  const designs = DESIGNS.filter(d => d.upstream && matches(d.name, d.upstream.author, ...(notices[d.id] ?? [])));
  const fonts = matches('Fonts and icons Computer Modern Source Sans Source Serif Carlito Tinos Arimo Libre Franklin Onest Open Font License Font Awesome CC BY 4.0');
  return (
    <div className="room-page">
      <Top here="licences" />
      <main className="wrap licences">
        <h1>Licences and credits</h1>
        <p className="sub">Parts of this app come from people who share their work for free. Each website you download carries the licences it needs.</p>
        <input type="search" aria-label="Search licences and credits" placeholder="Search by name, author or licence" value={search} onChange={e => setSearch(e.target.value)} />
        {!templates.length && !designs.length && !fonts && <p role="status">No licences or credits match.</p>}
        {templates.length > 0 && <section><h2>Resume templates</h2>
          <p>These are our own versions of open-source resumes.</p>
          <ul>{templates.map(t => <li key={t.id}><details><summary>{t.name}</summary><span>{t.credit}</span></details></li>)}</ul></section>}
        {designs.length > 0 && <section><h2>Portfolio designs</h2>
          <p><a href={licencePage} target="_blank" rel="noreferrer">Read the full licence of each design</a></p>
          <ul>{designs.map(d => <li key={d.id}><details><summary>{d.name}</summary>
            <p>{d.upstream!.author} · <a href={licencePage + '#' + d.id}>Full licence and source</a></p>
            {notices[d.id]?.map((text, i) => <pre key={i}>{text}</pre>)}
          </details></li>)}</ul></section>}
        {fonts && <section><details><summary>Fonts and icons</summary>
          <p>Computer Modern, Source Sans, Source Serif, Carlito, Tinos, Arimo, Libre Franklin, Onest and the other resume fonts are under the <a href="./fonts/LICENSES.txt">Open Font License</a>. Contact icons are by Font Awesome (CC BY 4.0). The students in our samples are made up.</p></details></section>}
      </main>
      <Foot />
    </div>
  );
}
