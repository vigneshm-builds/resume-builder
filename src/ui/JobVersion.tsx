import { useState, type ReactNode } from 'react';
import { jobVersion, relevance, selection, type Choices, type Selection } from '../data/jobVersion';
import type { Resume } from '../data/model';
import { store } from '../data/store';
import { Field, useUpdateHold } from './fields';
import { Icon } from './icons';

export function JobVersion({ resume }: { resume: Resume }) {
  const [name, setName] = useState('');
  const [advert, setAdvert] = useState('');
  const [choices, setChoices] = useState<Choices>({});
  const [error, setError] = useState(false);
  useUpdateHold(name || advert ? 'Save your job version or clear the job details first.' : undefined);

  function list(key: string, labels: string[], child?: (i: number) => ReactNode, evidence = labels) {
    const current = choices[key] ?? selection(labels.length);
    const { order, hidden } = current;
    const change = (patch: Partial<Selection>) => setChoices({ ...choices, [key]: { ...current, ...patch } });
    const rank = evidence.map(text => relevance(text, advert));
    const suggested = [...order].sort((a, b) => rank[b] - rank[a]);
    return <>
      {suggested.some((i, pos) => order[pos] !== i) &&
        <button type="button" className="link" onClick={() => change({ order: suggested })}>Put matches first</button>}
      <ul className="job-items">{order.map((i, pos) => <li key={i}>
        <div>
          <label className="tick"><input type="checkbox" checked={!hidden.includes(i)}
            onChange={e => change({ hidden: e.target.checked ? hidden.filter(j => j !== i) : [...hidden, i] })} />
            {labels[i] || 'Untitled entry'}
          </label>
          {pos > 0 && <button type="button" className="tool" aria-label={'Move up ' + labels[i]} onClick={() => {
            const next = [...order];
            [next[pos], next[pos - 1]] = [next[pos - 1], next[pos]];
            change({ order: next });
          }}><Icon name="up" /></button>}
        </div>
        {!hidden.includes(i) && child?.(i)}
      </li>)}</ul>
    </>;
  }
  const create = () => {
    if (!store.flush(resume.id)) { setError(true); return; }
    const copy = jobVersion(resume, name, advert, choices);
    if (!store.save(copy)) { setError(true); return; }
    location.hash = '#/edit/' + copy.id + '/8';
  };
  return <>
    <p>Choose what to include in a new copy. Your original stays as it is.</p>
    <Field label="Job name" value={name} onChange={setName} />
    <Field area rows={4} label="Job advert" value={advert} onChange={setAdvert} hint="Saved with this copy and in backups. Left out of the PDF." />
    {(['projects', 'experience'] as const).map(field => {
      const rows = resume[field];
      if (!rows.length || (field === 'experience' && resume.hasInternship === false)) return null;
      return <details key={field} name="version-section">
        <summary>{field === 'projects' ? 'Projects' : 'Jobs and internships'}</summary>
        {list(field, rows.map(w => w.title || w.org), i => list(field + rows[i].id, rows[i].bullets),
          rows.map(w => [w.title, w.org, w.tools, ...w.bullets].join(' ')))}
      </details>;
    })}
    {!!resume.skills.length && <details name="version-section">
      <summary>Skills</summary>
      {list('skills', resume.skills.map(g => g.label), i => list('skills' + resume.skills[i].id, resume.skills[i].items),
        resume.skills.map(g => g.items.join(' ')))}
    </details>}
    <button type="button" className="btn primary" onClick={create} disabled={!name.trim() || !advert.trim()}>Save job version</button>
    {error && <p role="alert">Could not save. Check the space on this device.</p>}
  </>;
}
