import { useEffect, useMemo, useState } from 'react';
import { TEMPLATES, templateById } from '../engine/templates';
import { Later, TemplateThumb } from './PagePreview';
import { Room, Steps, useLook } from './Room';
import { sampleOf } from './samplePage';
import { start } from './start';
import { GROUPS, groupOf, type Group } from './templateGroups';

export function TemplateRoom({ look: asked }: { look?: string }) {
  const [group, setGroup] = useState<Group | 'all'>('all'), [single, setSingle] = useState(false), [search, setSearch] = useState('');
  const { look, close } = useLook('#/templates'), known = TEMPLATES.some(t => t.id === asked), t = templateById(known ? asked! : TEMPLATES[0].id);
  const needle = search.trim().toLowerCase();
  const shown = useMemo(() => TEMPLATES.filter(x => (group === 'all' || groupOf(x.id) === group) && !(single && x.columns) && `${x.name} ${x.who}`.toLowerCase().includes(needle)), [group, single, needle]);
  useEffect(() => { document.title = 'Resume templates | Resume Builder'; }, []);
  const ids = (shown.some(x => x.id === t.id) ? shown : TEMPLATES).map(x => x.id);
  return (
    <Room here="templates" kind="templates" open={known} name={`${t.name} template`} onClose={close}
      rack={<>
        <div className="rack-head"><h1>{TEMPLATES.length} resume templates</h1>
          <p className="sub">Pick any one to begin. You can switch later without typing anything again.</p>
          <div className="finder">
            <input type="search" aria-label="Search templates" placeholder="Search by name or job" value={search} onChange={e => setSearch(e.target.value)} />
            <div className="chips" role="group" aria-label="Show templates for">{([['all', 'All'], ...Object.entries(GROUPS)] as [Group | 'all', string][]).map(([id, name]) => <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>{name}</button>)}</div>
            <label className="tick"><input type="checkbox" checked={single} onChange={e => setSingle(e.target.checked)} />One column only, the safest for hiring software</label>
          </div>
          <p className="hint" role="status">{shown.length ? `${shown.length} ${shown.length === 1 ? 'template' : 'templates'}` : 'No template matches. Try another word or choose All.'}</p></div>
        <ul className="sheets">{shown.map(x => (
          <li key={x.id}><button type="button" aria-pressed={x.id === t.id} aria-label={`Look at ${x.name}`} onClick={() => look(x.id)}><Later><TemplateThumb resume={sampleOf(x.id)} template={x.id} /></Later></button><b>{x.name}</b>{x.columns && <small>Two columns</small>}</li>
        ))}</ul>
      </>}
      stand={<>
        <div className="stand-page" key={t.id}><TemplateThumb resume={sampleOf(t.id)} template={t.id} /></div>
        <div className="stand-bar">
          <div className="stand-name"><h2>{t.name}</h2><p>{t.who}</p>{t.columns && <p className="risk">Two columns: riskier for ATS</p>}</div>
          <Steps ids={ids} at={t.id} what="template" onStep={id => look(id, true)} />
          <button type="button" className="btn primary" onClick={() => start(t.id)}>Use this template</button>
        </div>
      </>} />
  );
}
