import { useState } from 'react';
import { ACTION_GROUPS, draftBullets, emptyAnswers, RESULTS, splitPasted, type Answers } from '../data/bullets';
import { projectKinds, workKinds } from '../data/examples';
import { Field, useLeave, useUpdateHold } from './fields';
import { Icon } from './icons';

const Verbs = ({ label, value, onChange, optional }: { label: string; value: string; onChange: (v: string) => void; optional?: boolean }) => (
  <label className="field">
    <span className="label">{label}</span>
    <select value={value} onChange={e => onChange(e.target.value)}>
      {optional && <option value="">Choose</option>}
      {ACTION_GROUPS.map(([g, list]) => <optgroup key={g} label={g}>{list.map(([v]) => <option key={v}>{v}</option>)}</optgroup>)}
    </select>
  </label>
);

/** Lines already written: edit, move, delete */
export function LineList({ lines, onChange }: { lines: string[]; onChange: (l: string[]) => void }) {
  const move = (i: number, by: number) => { const b = [...lines]; [b[i], b[i + by]] = [b[i + by], b[i]]; onChange(b); };
  if (!lines.length) return null;
  return (
    <ul className="lines">
      {lines.map((b, i) => (
        <li key={i}>
          <textarea aria-label={`Line ${i + 1}`} rows={2} value={b} onChange={e => onChange(lines.map((x, j) => (j === i ? e.target.value : x)))} />
          <div className="line-tools">
            <button type="button" className="tool" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move line ${i + 1} up`}><Icon name="up" /></button>
            <button type="button" className="tool" disabled={i === lines.length - 1} onClick={() => move(i, 1)} aria-label={`Move line ${i + 1} down`}><Icon name="down" /></button>
            <button type="button" className="tool" onClick={() => onChange(lines.filter((_, j) => j !== i))} aria-label={`Delete line ${i + 1}`}><Icon name="trash" /></button>
          </div>
        </li>
      ))}
    </ul>
  );
}

const LINKS = ['that', 'to', 'for'];
/** Turns small answers into 2-3 drafts. The student picks one, then edits it like any other line. */
export function BulletWriter({ branch, job, kind, tools, bullets, onChange }: { branch: string; job: boolean; kind: string; tools: string; bullets: string[]; onChange: (b: string[], kind?: string) => void }) {
  const kinds = job ? workKinds(branch) : projectKinds(branch), start = kinds.find(k => k.id === kind);
  const fresh = (k = start): Answers => ({ ...emptyAnswers(), ...(k ? { action: k.action, link: k.purpose[2] } : {}) });
  const [mode, setMode] = useState<'ask' | 'paste' | null>(bullets.length ? null : 'ask');
  const [k, setK] = useState(start), [a, setA] = useState<Answers>(fresh), [pasted, setPasted] = useState('');
  const set = (p: Partial<Answers>) => setA(x => ({ ...x, ...p }));
  const choose = (n: typeof start) => { setK(n); if (n) setA(x => ({ ...x, action: n.action, link: n.purpose[2], result: '', detail: '' })); };
  const drafts = draftBullets({ ...a, tools }), result = RESULTS.find(r => r.id === a.result), more = k ? RESULTS.filter(r => !k.results.some(x => x[0] === r.id)) : [];
  const add = (lines: string[]) => { onChange([...bullets.filter(b => b.trim()), ...lines], job ? undefined : k?.id); setMode(null); setA(fresh(job ? undefined : k)); if (job) setK(undefined); setPasted(''); };
  const pastedLines = splitPasted(pasted), defaults = fresh(k);
  const changedAnswers = (Object.keys(a) as (keyof Answers)[]).some(key => a[key].trim() !== defaults[key]);
  useUpdateHold(changedAnswers || (pasted.trim() && !pastedLines.length)
    ? 'Finish and add your bullet, or clear the unfinished answers, then try the update again.'
    : undefined);
  useLeave(() => {
    const left = pastedLines.length ? pastedLines : mode === 'ask' && k && a.what.trim() ? drafts[0] : undefined;
    if (left?.length) add(left);
  });

  return (
    <div className="writer">
      <LineList lines={bullets} onChange={b => onChange(b)} />

      {mode === null && (
        <div className="actions">
          <button type="button" className="btn" onClick={() => setMode('ask')}><Icon name="plus" />Write another line</button>
          <button type="button" className="btn" onClick={() => setMode('paste')}>Paste my own</button>
        </div>
      )}

      {mode === 'ask' && !k && <>
        <fieldset className="field"><legend>{job ? 'Which is closest to one thing you did?' : 'What kind of project is it?'}</legend>
          <div className="tiles">{kinds.map(x => <button type="button" className="tile" key={x.id} onClick={() => choose(x)}><b>{x.label}</b></button>)}</div></fieldset>
        <button type="button" className="link" onClick={() => setMode('paste')}>I already have lines to paste</button>
      </>}

      {mode === 'ask' && k && (
        <div className="ask">
          <p className="kind"><b>{k.label}</b><button type="button" className="link" onClick={() => choose(undefined)}>Change</button></p>
          <div className="pair verb">
            <Verbs label="I" value={a.action} onChange={action => set({ action })} />
            <Field label={k.what[0]} value={a.what} onChange={what => set({ what })} placeholder={k.what[1]} />
          </div>
          {a.what.trim() && <>
            <div className="pair verb">
              <label className="field"><span className="label">Joins with</span><select value={a.link} onChange={e => set({ link: e.target.value })}>{LINKS.map(l => <option key={l}>{l}</option>)}</select></label>
              <Field label={k.purpose[0]} value={a.purpose} onChange={purpose => set({ purpose })} placeholder={k.purpose[1]} />
            </div>
            <fieldset className="field">
              <legend>What came of it?</legend>
              <p className="hint">Choose one you can prove in an interview, or leave it.</p>
              <div className="chips small">
                {[...k.results.map(x => x[0]), ...(result && !k.results.some(x => x[0] === result.id) ? [result.id] : [])].map(id => <button type="button" className="chip" key={id} aria-pressed={a.result === id} onClick={() => set({ result: a.result === id ? '' : id })}>{RESULTS.find(r => r.id === id)!.label}</button>)}
                <select aria-label="More results" value="" onChange={e => set({ result: e.target.value })}><option value="">More…</option>{more.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
              </div>
            </fieldset>
            {result && <Field label={`${result.past}…`} value={a.detail} onChange={detail => set({ detail })} placeholder={k.results.find(x => x[0] === result.id)?.[1] ?? result.example} />}
            <details>
              <summary>Worked in a team? Add your part</summary>
              <div className="pair verb">
                <Verbs label="I" optional value={a.partAction} onChange={partAction => set({ partAction })} />
                <Field label="My part" value={a.part} onChange={part => set({ part })} placeholder={k.part} />
              </div>
            </details>
          </>}
          {drafts.length > 0 ? (
            <div className="drafts" aria-live="polite">
              <p className="label">Pick a version. You can edit it after.</p>
              {drafts.map(d => (
                <button type="button" key={d.join('|')} className="draft" onClick={() => add(d)}>
                  <span>{d.map(x => <span key={x} className="draft-line">{x}</span>)}</span><b>Use this</b>
                </button>
              ))}
            </div>
          ) : <p className="hint">Type a few words and your line appears here.</p>}
          <button type="button" className="link" onClick={() => setMode('paste')}>I already have lines to paste</button>
        </div>
      )}

      {mode === 'paste' && (
        <div className="ask">
          <Field area rows={5} label="Paste your lines, one under another" hint="Text from ChatGPT or an old resume works. Stars, dashes and emoji are removed." value={pasted} onChange={setPasted} />
          <div className="actions">
            <button type="button" className="btn primary" disabled={!splitPasted(pasted).length} onClick={() => add(splitPasted(pasted))}>Add {splitPasted(pasted).length || ''} {splitPasted(pasted).length === 1 ? 'line' : 'lines'}</button>
            <button type="button" className="btn" onClick={() => setMode('ask')}>Use questions</button>
          </div>
        </div>
      )}
    </div>
  );
}
