import { useEffect, useMemo, useState } from 'react';
import { TEMPLATES, templateById } from '../engine/templates';
import { TemplateThumb } from './PagePreview';
import { Later, SamplePicture } from './SamplePicture';
import { Room, Steps, useLook, useRackState } from './Room';
import { store } from '../data/store';
import { sampleOf } from './samplePage';
import { start } from './start';
import { GROUPS, groupOf, type Group } from './templateGroups';

export function TemplateRoom({ look: asked }: { look?: string }) {
  const [group, setGroup] = useRackState<Group | 'all'>('group', 'all'), [single, setSingle] = useRackState('single', false);
  const [search, setSearch] = useRackState('search', ''), [all, setAll] = useRackState('all', false);
  const { look, close } = useLook('#/templates'), known = TEMPLATES.some(t => t.id === asked), t = templateById(known ? asked! : 'modern');
  const [resume] = useState(() => store.list().find(r => r.basics.name.trim() || r.projects.length || r.experience.length));
  const needle = search.trim().toLowerCase();
  const shown = useMemo(() => TEMPLATES.filter(x => (group === 'all' || groupOf(x.id) === group) && !(single && x.columns) && `${x.name} ${x.who}`.toLowerCase().includes(needle)), [group, single, needle]);
  const visible = all || needle || group !== 'all' || single ? shown : shown.slice(0, 8);
  useEffect(() => { document.title = 'Resume templates | Resume Builder'; }, []);
  const ids = (shown.some(x => x.id === t.id) ? shown : TEMPLATES).map(x => x.id);
  return (
    <Room here="templates" kind="templates" open={known} name={`${t.name} template`} onClose={close}
      rack={<>
        <div className="rack-head"><h1>{TEMPLATES.length} resume templates</h1>
          <div className="finder">
            <input type="search" aria-label="Search templates" placeholder="Search by name or job" value={search} onChange={e => setSearch(e.target.value)} />
            <select aria-label="Show templates for" value={group} onChange={e => setGroup(e.target.value as Group | 'all')}>{([['all', 'All categories'], ...Object.entries(GROUPS)] as [Group | 'all', string][]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
            <label className="tick"><input type="checkbox" checked={single} onChange={e => setSingle(e.target.checked)} />One column only, the safest for hiring software</label>
          </div>
          <p className="hint" role="status">{shown.length ? `${shown.length} ${shown.length === 1 ? 'template' : 'templates'}` : 'No template matches. Try another word or choose All.'}</p></div>
        <ul className="sheets">{visible.map(x => (
          <li key={x.id}><button type="button" aria-pressed={x.id === t.id} aria-label={`Look at ${x.name}`} onClick={() => look(x.id)}><Later><SamplePicture template={x.id} /></Later></button><b>{x.name}</b>{x.columns && <small>Two columns</small>}</li>
        ))}</ul>
        {visible.length < shown.length && <button type="button" className="btn show-more" onClick={() => setAll(true)}>Show all {shown.length}</button>}
      </>}
      stand={<>
        <div className="stand-page" key={t.id}><TemplateThumb resume={resume ?? sampleOf(t.id)} template={t.id} /></div>
        <div className="stand-bar">
          <div className="stand-name"><h2>{t.name}</h2><p>{t.who}</p>{t.columns && <p className="risk">Two columns: riskier for ATS</p>}</div>
          <Steps ids={ids} at={t.id} what="template" onStep={id => look(id, true)} />
          <button type="button" className="btn primary" onClick={() => start(t.id)}>{resume ? 'Start a new resume' : 'Use this template'}</button>
        </div>
      </>} />
  );
}
