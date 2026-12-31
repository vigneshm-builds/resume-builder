import { useState, type ReactNode } from 'react';
import { suggestTemplate } from '../data/advice';
import { BRANCHES, branchById } from '../data/branches';
import { clean, newEducation, newWork, printable, uid, type Resume, type SectionId, type Work } from '../data/model';
import { withArticle } from '../data/bullets';
import { degreeExample, extraKinds, objectiveExample, projectKinds, projectName, roleExample } from '../data/examples';
import { BOARDS, type KindId } from '../data/prompts';
import { buildSections, SECTION_NAMES, sectionOrder } from '../engine/sections';
import { TEMPLATES, templateById } from '../engine/templates';
import { BulletWriter, LineList } from './BulletWriter';
import { GROUPS, groupOf, type Group } from './templateGroups';
import { Choices, DateField, Field, useLeave, useUpdateHold } from './fields';
import { Icon } from './icons';
import { Later, SamplePicture } from './SamplePicture';

/** Pass `deleted` when something is removed, to offer Undo */
export type Update = (p: Partial<Resume>, deleted?: string) => void;
interface StepProps { r: Resume; set: Update; go: (ask: string) => void }
/** One screen: one question. `next` and `back` name another ask in the same step when the order is not simply the next one. */
export interface Ask { id: string; title: string; help?: string; body: (p: StepProps) => ReactNode; next?: string; back?: string; nextLabel?: string }
export interface Step { name: string; asks: (r: Resume) => Ask[]; /** Where the step opens */ start?: (r: Resume) => string; done: (r: Resume) => boolean }

type Row = { id: string };
const patch = <T extends Row>(list: T[], id: string, p: Partial<T>) => list.map(x => (x.id === id ? { ...x, ...p } : x));

function Study({ r, set }: StepProps) {
  const [q, setQ] = useState(''), words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = BRANCHES.filter(b => { const t = `${b.name} ${b.degrees.join(' ')}`.toLowerCase().replace(/\./g, ''); return words.every(w => t.includes(w.replace(/\./g, ''))); });
  const groups = [...new Set(hit.map(b => b.group))];
  const [expanded, expand] = useState<string | null>(null);
  return <>
    <div className="course-search">
      <Field label="Find your course" value={q} onChange={v => { setQ(v); expand(null); }} placeholder="Try B.Com or robotics" />
      {r.branch && <p role="status">Chosen: <b>{branchById(r.branch).name}</b></p>}
    </div>
    {groups.length > 0 && <div>{groups.map(g => {
      const options = hit.filter(b => b.group === g).map(b => ({ value: b.id, label: b.name }));
      const open = expanded === null ? words.length > 0 : expanded === g;
      return <section key={g} className="finish-part">
        <h2><button type="button" aria-expanded={open} onClick={() => expand(open ? '' : g)}>{g} ({options.length})<span aria-hidden="true">{open ? '−' : '+'}</span></button></h2>
        {open && <Choices name="branch" legend={g} quiet columns value={r.branch} onChange={branch => set({ branch })} options={options} />}
      </section>;
    })}</div>}
    {!hit.length && <p className="note" role="status">No course matches “{q}”. <button type="button" className="link" onClick={() => { set({ branch: 'other' }); setQ(''); document.querySelector<HTMLInputElement>('.course-search input')?.focus(); }}>Use general questions</button></p>}
  </>;
}
const Goal = ({ r, set }: StepProps) => <Choices legend="What is this resume for?" quiet value={r.goal} onChange={goal => set({ goal })} options={[
  { value: 'campus', label: 'Campus placements', note: 'Marks go near the top' }, { value: 'online', label: 'Applying to jobs online', note: 'Projects and skills lead' }, { value: 'internship', label: 'Getting an internship', note: 'Room for coursework and learning' },
]} />;

const basics = ({ r, set }: StepProps) => (k: keyof Resume['basics']) => (v: string) => set({ basics: { ...r.basics, [k]: v } });
const badEmail = (e: string) => e.includes('@') && /\.\w{2,}|\s/.test(e) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

function EducationForm({ r, set, id }: StepProps & { id: string }) {
  const e = r.education.find(x => x.id === id)!, on = (p: Partial<typeof e>) => set({ education: patch(r.education, id, p) }), school = /^class x/i.test(e.degree);
  return <>
    <Field label={school ? 'Class and board' : 'Degree and branch'} value={e.degree} onChange={degree => on({ degree })} placeholder={school ? 'Class XII, CBSE' : degreeExample(r.branch)}
      suggest={school ? (e.degree.includes(',') ? [] : BOARDS.map(b => `${e.degree.trim()}, ${b}`)) : e.degree ? [] : branchById(r.branch).degrees} />
    <div className="pair">
      <Field label={school ? 'School' : 'College'} value={e.school} onChange={v => on({ school: v })} />
      <Field label="City" value={e.place} onChange={place => on({ place })} />
    </div>
    <div className="pair">
      {!school && <DateField label="Started" month={false} value={e.start} onChange={start => on({ start })} />}
      <DateField label={school ? 'Finished' : 'Finished, or will finish'} month={false} value={e.end} onChange={end => on({ end })} />
      <Field label="CGPA or percentage" value={e.score} onChange={score => on({ score })} placeholder={school ? '92' : '8.4'} />
    </div>
    {e.bullets && <section aria-label="Education notes"><p className="label">Education notes</p><LineList lines={e.bullets} onChange={bullets => on({ bullets })} /></section>}
  </>;
}
function EducationList({ r, set, go }: StepProps) {
  return <>
    <ul className="cards">{r.education.map((e, i) => <li key={e.id}>
      <button type="button" className="card" onClick={() => go(e.id)}><b>{e.degree || 'College'}</b><span>{[e.school, e.end, e.score].map(clean).filter(Boolean).join(', ') || (printable(r).education.some(x => x.id === e.id) ? 'Add your college and marks' : 'Empty, so it is not printed')}</span></button>
      {i > 0 && <button type="button" className="tool" aria-label={`Move ${e.degree} up`} onClick={() => { const l = [...r.education]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set({ education: l }); }}><Icon name="up" /></button>}
      <button type="button" className="tool" aria-label={`Delete ${e.degree || 'college'}`} onClick={() => set({ education: r.education.filter(x => x.id !== e.id) }, e.degree || 'Education')}><Icon name="trash" /></button>
    </li>)}</ul>
    <button type="button" className="btn" onClick={() => { const e = newEducation(); set({ education: [...r.education, e] }); go(e.id); }}><Icon name="plus" />Add a diploma or another degree</button>
  </>;
}

const skillLabels = (r: Resume) => [...new Set([...Object.keys(branchById(r.branch).skills), ...r.skills.map(g => g.label)])];
function Skills({ r, set, label }: StepProps & { label: string }) {
  const [typed, setTyped] = useState(''), mine = r.skills.find(g => g.label === label)?.items ?? [];
  useUpdateHold(typed.trim() ? 'Add or clear your custom skill, then try the update again.' : undefined);
  const save = (list: string[]) => set({ skills: skillLabels(r).map(l => { const g = r.skills.find(x => x.label === l); return { id: g?.id ?? uid(), label: l, items: l === label ? list : g?.items ?? [] }; }).filter(g => g.items.length) });
  const addTyped = () => { const more = typed.split(',').map(clean).filter(x => x && !mine.some(y => y.toLowerCase() === x.toLowerCase())); if (more.length) save([...mine, ...more]); setTyped(''); };
  return <fieldset className="field">
    <legend className="sr">{label}</legend>
    <div className="chips">{[...new Set([...(branchById(r.branch).skills[label] ?? []), ...mine])].map(s => { const on = mine.includes(s); return <button type="button" key={s} className="chip" aria-pressed={on} onClick={() => save(on ? mine.filter(x => x !== s) : [...mine, s])}>{on && <Icon name="check" />}{s}</button>; })}</div>
    <form className="add" onSubmit={e => { e.preventDefault(); addTyped(); }}>
      <input aria-label={`Add to ${label}`} placeholder="Add your own" value={typed} onChange={e => setTyped(e.target.value)} onBlur={addTyped} /><button type="submit" className="btn">Add</button>
    </form>
    {mine.length > 10 && <p className="hint">{mine.length} chosen. Eight or fewer are easier to read, so keep your strongest.</p>}
  </fieldset>;
}

type WorkField = 'projects' | 'experience';
const workName = (w: Work, noun: string) => clean(w.title) || clean(w.org) || `New ${noun}`;
function WorkDetails({ r, set, field, id }: StepProps & { field: WorkField; id: string }) {
  const w = r[field].find(x => x.id === id)!, on = (p: Partial<Work>) => set({ [field]: patch(r[field], id, p) }), job = field === 'experience', b = branchById(r.branch);
  const picked = [...new Set([...r.skills.flatMap(g => g.items), ...Object.values(b.skills).slice(0, 3).flatMap(x => x.slice(0, 4))])], used = w.tools.split(',').map(x => x.trim()).filter(Boolean);
  return <>
    {job ? <>
      <Field label="Your role" value={w.title} onChange={title => on({ title })} placeholder={`${roleExample(r.branch)} Intern`} suggest={w.title ? [] : b.roles.slice(0, 4).map(x => `${x} Intern`)} />
      <div className="pair"><Field label="Company" value={w.org} onChange={org => on({ org })} /><Field label="City, or Remote" value={w.place} onChange={place => on({ place })} /></div>
    </> : <Field label="Project name" value={w.title} onChange={title => on({ title })} placeholder={projectName(w.kind, r.branch)} />}
    <Field label="What did you use?" value={w.tools} onChange={tools => on({ tools })} hint="Tap or type, with commas between." />
    <div className="chips small">{picked.filter(x => !used.includes(x)).slice(0, 10).map(x => <button type="button" className="chip" key={x} onClick={() => on({ tools: [...used, x].join(', ') })}><Icon name="plus" />{x}</button>)}</div>
    <div className="pair"><DateField label="Started" value={w.start} onChange={start => on({ start })} /><DateField label="Finished" value={w.end} onChange={end => on({ end })} /></div>
    <label className="tick"><input type="checkbox" checked={w.end === 'present'} onChange={e => on({ end: e.target.checked ? 'present' : '' })} />Still going on</label>
    {!job && <Field label="Link (optional)" type="url" value={w.link} onChange={link => on({ link })} placeholder={b.technical ? 'github.com/yourname/project' : 'A link to the report, photos or video'} />}
  </>;
}
function WorkList({ r, set, go, field }: StepProps & { field: WorkField }) {
  const list = r[field], job = field === 'experience', noun = job ? 'internship' : 'project', order = branchById(r.branch).kinds;
  const add = (kind = '') => { const w = { ...newWork(), kind }; set({ [field]: [...list, w] }); go(`${w.id}-a`); };
  const kinds = [...projectKinds(r.branch)].sort((a, b) => (order.indexOf(a.id as KindId) + 1 || 99) - (order.indexOf(b.id as KindId) + 1 || 99));
  return <>
    {list.length > 0 && <ul className="cards">{list.map((w, i) => { const name = workName(w, noun), n = w.bullets.filter(b => clean(b)).length; return <li key={w.id}>
      <button type="button" className="card" onClick={() => go(`${w.id}-a`)}><b>{name}</b><span>{n ? `${n} ${n === 1 ? 'line' : 'lines'} written` : 'Nothing written about it yet'}</span></button>
      {i > 0 && <button type="button" className="tool" aria-label={`Move ${name} up`} onClick={() => { const l = [...list]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set({ [field]: l }); }}><Icon name="up" /></button>}
      <button type="button" className="tool" aria-label={`Delete ${name}`} onClick={() => set({ [field]: list.filter(x => x.id !== w.id) }, name)}><Icon name="trash" /></button>
    </li>; })}</ul>}
    {!job && !list.length && <details>
      <summary>No project yet?</summary>
      <p>What did you try in class or a lab? Did you give a seminar or enter a competition?</p>
      <p>Who did you help through volunteering, part-time work or a family business? What did you do for them?</p>
      <p>Pick a kind below for coursework. For other work, use Internships or Extras. Skip this if nothing fits.</p>
    </details>}
    {job ? <button type="button" className={list.length ? 'btn' : 'btn primary'} onClick={() => add()}><Icon name="plus" />{list.length ? 'Add another' : 'Add it'}</button>
      : <fieldset className="field"><legend>{list.length ? 'Add another project' : 'Pick the closest kind'}</legend><div className="tiles">{kinds.map(k => <button type="button" className="tile" key={k.id} onClick={() => add(k.id)}><b>{k.label}</b><span>such as {withArticle(k.what[1])}</span></button>)}</div></fieldset>}
  </>;
}
const Internship = (p: StepProps) => <>
  <Choices legend="Have you done an internship or a job?" quiet value={p.r.hasInternship === null ? '' : p.r.hasInternship ? 'yes' : 'no'} columns onChange={v => p.set({ hasInternship: v === 'yes' })} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Not yet' }]} />
  {p.r.hasInternship === false && <p className="note">That is normal for a first resume. The section is left out, and your projects get the space.</p>}
  {p.r.hasInternship && <WorkList {...p} field="experience" />}
</>;
const workAsks = (r: Resume, field: WorkField): Ask[] => r[field].flatMap(w => {
  const noun = field === 'projects' ? 'project' : 'internship', name = workName(w, noun);
  return [
    { id: `${w.id}-a`, title: name === `New ${noun}` ? `About this ${noun}` : name, back: 'all', body: p => <WorkDetails key={w.id} {...p} field={field} id={w.id} /> },
    { id: `${w.id}-b`, title: 'What did you do?', help: `${name}. Answer in your own words and the app writes the line.`, next: 'all', nextLabel: 'Done', body: ({ r, set }) => { const x = r[field].find(y => y.id === w.id)!; return <BulletWriter key={w.id} branch={r.branch} job={field === 'experience'} kind={x.kind ?? ''} tools={x.tools} bullets={x.bullets} onChange={(bullets, kind) => set({ [field]: patch(r[field], w.id, { bullets, ...(kind ? { kind } : {}) }) })} />; } },
  ];
});

type ExtraField = 'achievements' | 'certifications' | 'positions';
function Extra({ r, set, field }: StepProps & { field: ExtraField }) {
  const kinds = extraKinds(r.branch, field), lines = r[field].filter(x => x.trim());
  const [id, setId] = useState(kinds.length === 1 ? kinds[0].id : ''), [a, setA] = useState<Record<string, string>>({}), kind = kinds.find(k => k.id === id);
  const line = kind ? clean(kind.line(Object.fromEntries(Object.entries(a).map(([k, v]) => [k, clean(v)]))) || '') : '';
  useUpdateHold(Object.values(a).some(value => value.trim()) ? 'Finish and add your Extras entry, or clear its fields, then try the update again.' : undefined);
  const save = (l: string[]) => set({ [field]: l });
  useLeave(() => { if (line) { save([...lines, line]); setA({}); } });
  return <>
    <LineList lines={r[field]} onChange={save} />
    {kinds.length > 1 && <fieldset className="field"><legend>{lines.length ? 'Add another' : 'Tap one you have'}</legend><div className="chips">{kinds.map(k => <button type="button" className="chip" key={k.id} aria-pressed={k.id === id} onClick={() => { setId(k.id === id ? '' : k.id); setA({}); }}>{k.label}</button>)}</div></fieldset>}
    {kind && <form className="ask" onSubmit={e => { e.preventDefault(); if (line) { save([...lines, line]); setA({}); if (kinds.length > 1) setId(''); } }}>
      <div className="pair wrap">{kind.fields.map(([k, label, ex]) => <Field key={kind.id + k} label={label} value={a[k] ?? ''} onChange={v => setA(x => ({ ...x, [k]: v }))} placeholder={ex} suggest={field === 'certifications' && k === 'name' && !a.name ? branchById(r.branch).certs.filter(c => !lines.some(l => l.startsWith(c))) : undefined} />)}</div>
      {line && <p className="made" aria-live="polite">{line}</p>}
      <button type="submit" className="btn primary" disabled={!line}><Icon name="plus" />Add this line</button>
    </form>}
    <button type="button" className="link" onClick={() => save([...lines, ''])}>Write a line myself</button>
  </>;
}

/** The chosen one, the suggested one and a few others. The rest are a click away, so the download is never far. */
function Looks({ r, set, best }: Pick<StepProps, 'r' | 'set'> & { best: string }) {
  const [all, setAll] = useState(false), [group, setGroup] = useState<Group | 'all'>('all'), [first] = useState(r.template);
  const few = [...new Set([r.template, first, best, 'jake', 'classic', 'modern', 'ivy', 'timeline', 'awesome'])].slice(0, 6);
  const list = all ? TEMPLATES.filter(t => group === 'all' || groupOf(t.id) === group) : TEMPLATES.filter(t => few.includes(t.id)).sort((a, b) => Number(b.id === first) - Number(a.id === first));
  return <>
    {all && <div className="chips" role="group" aria-label="Show templates for">{([['all', 'All'], ...Object.entries(GROUPS)] as [Group | 'all', string][]).map(([id, name]) => <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>{name}</button>)}</div>}
    <div className="thumbs">
      {list.map(t => (
        <button type="button" key={t.id} className="thumb" aria-pressed={r.template === t.id} onClick={() => set({ template: t.id, templateChosen: true, order: null })}>
          <Later><SamplePicture template={t.id} /></Later>
          <span>{r.template === t.id && <Icon name="check" />}{t.name}</span>{t.columns && <small className="risk">Two columns: riskier for ATS</small>}
        </button>
      ))}
    </div>
    <button type="button" className="btn see-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer templates' : `See all ${TEMPLATES.length} templates`}</button>
  </>;
}

export function FinishFields({ r, set, part }: Pick<StepProps, 'r' | 'set'> & { part: 'template' | 'notes' }) {
  const best = suggestTemplate(r), style = templateById(r.template), used = new Set(buildSections(r, style).map(s => s.id));
  const order = sectionOrder(r, style), shown = order.filter(s => used.has(s));
  const moveUp = (id: SectionId) => {
    const i = shown.indexOf(id), above = shown[i - 1], next = order.filter(x => x !== id);
    next.splice(next.indexOf(above), 0, id);
    set({ order: next });
  };
  if (part === 'template') return (
    <fieldset className="field">
      <legend>Resume template</legend>
      <p className="hint">Suggested: <b>{templateById(best.id).name}</b>. {best.why}</p>
      <Looks r={r} set={set} best={best.id} />
    </fieldset>
  );
  return <>
    <Field area rows={2} label="Objective (optional)" hint="One sentence. Useful when you are just starting, and safe to skip if the page is full." placeholder={objectiveExample(r.branch)} value={r.objective} onChange={objective => set({ objective })} />
    {shown.length > 1 && (
      <fieldset className="field">
        <legend>Section order</legend>
        <ol className="order">
          {shown.map((id, i) => <li key={id}>{SECTION_NAMES[id]}<button type="button" className="tool" disabled={i === 0} onClick={() => moveUp(id)} aria-label={`Move ${SECTION_NAMES[id]} up`}><Icon name="up" /></button></li>)}
        </ol>
      </fieldset>
    )}
  </>;
}

const count = (r: Resume, ...k: ExtraField[]) => k.reduce((n, x) => n + printable(r)[x].length, 0);
export const STEPS: Step[] = [
  { name: 'About you', done: r => !!r.branch && !!r.goal, asks: r => [
    { id: 'study', title: 'What are you studying?', help: 'This changes the suggestions and examples you see.', body: p => <Study {...p} /> },
    { id: 'goal', title: 'What is this resume for?', body: p => <Goal {...p} /> },
    { id: 'role', title: 'Which job do you want?', help: 'Optional. Some templates print it under your name.', body: p => <Field label="Role" value={r.basics.role} onChange={basics(p)('role')} placeholder={roleExample(r.branch)} suggest={r.basics.role ? [] : branchById(r.branch).roles} /> },
  ] },
  { name: 'Contact', done: r => !!(clean(r.basics.name) && clean(r.basics.email) && clean(r.basics.phone)), asks: ({ basics: b, branch }) => [
    { id: 'name', title: 'What is your name?', help: 'Write it as it appears on your degree.', body: p => <Field label="Full name" value={b.name} onChange={basics(p)('name')} autoComplete="name" /> },
    { id: 'reach', title: 'How can they reach you?', body: p => <><Field label="Phone" type="tel" value={b.phone} onChange={basics(p)('phone')} autoComplete="tel" placeholder="+91" /><Field label="Email" type="email" value={b.email} onChange={basics(p)('email')} autoComplete="email" hint={b.email.length > 50 ? 'This may wrap. If you have a shorter email address, consider using it.' : 'Use one with your name in it, not a nickname.'} error={badEmail(b.email) ? 'This does not look like an email address.' : undefined} /></> },
    { id: 'links', title: 'Any links to your work?', help: 'All optional. Add only pages you keep up to date.', body: p => <><Field label="LinkedIn" type="url" value={b.linkedin} onChange={basics(p)('linkedin')} placeholder="linkedin.com/in/yourname" />
      {(branchById(branch).technical || b.github) && <Field label="GitHub" type="url" value={b.github} onChange={basics(p)('github')} placeholder="github.com/yourname" />}
      <Field label="Portfolio or other page" type="url" value={b.site} onChange={basics(p)('site')} placeholder="yourname.example" />
      {[b.site, b.linkedin, b.github].some(s => s.length > 55) && <p className="hint">Long links can wrap. Consider a shorter public address that opens the same page.</p>}</> },
  ] },
  { name: 'Education', done: r => printable(r).education.length > 0, start: r => (printable(r).education.length ? 'all' : r.education[0]?.id ?? 'all'), asks: r => [
    ...r.education.map((e): Ask => { const m = /^class (xii|x)\b/i.exec(e.degree)?.[1].toUpperCase(); return { id: e.id, title: m ? `Your Class ${m}` : 'Your college', help: m ? 'Leave this empty if you do not want it printed.' : undefined, body: p => <EducationForm key={e.id} {...p} id={e.id} /> }; }),
    { id: 'all', title: 'Your education', help: 'This is the order it prints in.', body: p => <EducationList {...p} /> },
  ] },
  { name: 'Skills', done: r => printable(r).skills.length > 0, asks: r => skillLabels(r).map(label => ({ id: label.replace(/\W/g, ''), title: label, help: 'Tap only what you can answer interview questions about.', body: p => <Skills key={label} {...p} label={label} /> })) },
  { name: 'Internships', done: r => r.hasInternship === false || printable(r).experience.length > 0, start: () => 'all', asks: r => [...(r.hasInternship ? workAsks(r, 'experience') : []), { id: 'all', title: 'Any internship or job?', body: p => <Internship {...p} /> }] },
  { name: 'Projects', done: r => printable(r).projects.length > 0, start: () => 'all', asks: r => [...workAsks(r, 'projects'), { id: 'all', title: r.projects.length ? 'Your projects' : 'Your best project', help: r.projects.length ? 'Two or three good projects are enough. The first one prints on top.' : 'Final-year, mini and personal projects all count.', body: p => <WorkList {...p} field="projects" /> }] },
  { name: 'Extras', done: r => count(r, 'achievements', 'certifications', 'positions') > 0, asks: () => [
    { id: 'wins', title: 'Anything you won or cleared?', help: 'Skip it if nothing fits. Empty sections are not printed.', body: p => <Extra key="w" {...p} field="achievements" /> },
    { id: 'certs', title: 'Any certificates?', help: 'Only ones you have finished.', body: p => <Extra key="c" {...p} field="certifications" /> },
    { id: 'roles', title: 'Any clubs, roles or volunteering?', body: p => <Extra key="r" {...p} field="positions" /> },
  ] },
  { name: 'Finish', done: () => false, asks: () => [{ id: 'look', title: 'Finish your resume', body: () => null }] },
];
