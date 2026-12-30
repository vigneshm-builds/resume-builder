import { useId, useMemo, useState } from 'react';
import type { ScoreInput } from '../score/input';
import { matchJob } from '../score/match';
import { scoreResume } from '../score/strength';
import { useUpdateHold } from './fields';
import './score.css';

function KeywordList({ title, words, empty }: { title: string; words: string[]; empty: string }) {
  return (
    <div className="rb-score__keywords">
      <h3>{title}</h3>
      {words.length
        ? <ul role="list">{words.map(word => <li key={word}>{word}</li>)}</ul>
        : <p className="hint">{empty}</p>}
    </div>
  );
}

export type FixAction = (input: ScoreInput, target: ScoreInput['lines'][number] | string) => void;

export function ScoreView({ input, text, onFix, source = 'builder' }: { input: ScoreInput; onFix: FixAction; text: string; source?: 'builder' | 'pdf' }) {
  const id = useId();
  const result = useMemo(() => scoreResume(input, source), [input, source]);
  const [description, setDescription] = useState('');
  const [checked, setChecked] = useState('');
  useUpdateHold(description.trim() ? 'Copy and clear the job description before you try the update again.' : undefined);
  const job = useMemo(() => checked ? matchJob(input.text, checked) : null, [input.text, checked]);
  const hasKeywords = job && job.matched.length + job.missing.length > 0;

  return (
    <div className="rb-score" data-source={source}>
      <section className="rb-score__section" aria-labelledby={`${id}-strength`}>
        <header className="rb-score__header">
          <div>
            <h2 id={`${id}-strength`}>Resume Strength</h2>
            <p className="hint">{source === 'pdf' ? 'A guide based on the text we could read. Hiring software may read your PDF differently.' : 'A guide to improving your resume. Hiring software may read it differently.'}</p>
          </div>
          <p className="rb-score__total" aria-label={`${result.score} out of 100`}><strong>{result.score}</strong><span>/ 100</span></p>
        </header>
        {!input.lines.some(line => line.kind === 'bullet') &&
          <button type="button" className="link" onClick={() => onFix(input, 'example')}>Start with one thing you did in class or while volunteering. What did you make or find out?</button>}
        <dl className="rb-score__categories">
          {result.categories.map(category => (
            <div key={category.id}>
              <dt>{category.label}</dt>
              <dd>{category.score} / {category.max}</dd>
            </div>
          ))}
        </dl>
        {result.fixes.length ? (
          <details className="rb-score__details">
            <summary>See {result.fixes.length} {result.fixes.length === 1 ? 'fix' : 'fixes'}</summary>
            <ul className="rb-score__fixes" role="list">
              {result.fixes.map((fix, i) => (
                <li key={`${fix.category}-${i}`}>
                  <button type="button" className="link" onClick={() => onFix(input, result.targets.get(fix) ?? 'skills')}>{fix.message}</button>
                  <span className="rb-score__points">{fix.points} {fix.points === 1 ? 'point' : 'points'} lost</span>
                </li>
              ))}
            </ul>
          </details>
        ) : <p className="hint">All checks passed.</p>}
      </section>

      <section className="rb-score__section" aria-labelledby={`${id}-match`}>
        <h2 id={`${id}-match`}>Job match</h2>
        <p id={`${id}-job-help`} className="hint">Check for common skills and keywords. The text stays on this device.</p>
        <form className="rb-score__form" onSubmit={event => { event.preventDefault(); setChecked(description.trim()); }}>
          <div className="field">
            <label htmlFor={`${id}-job`}>Job description</label>
            <textarea id={`${id}-job`} aria-describedby={`${id}-job-help`} rows={4} value={description} onChange={event => { setDescription(event.target.value); setChecked(''); }} />
          </div>
          <button type="submit" className="btn" disabled={!description.trim()}>Check job match</button>
        </form>
        <div className="rb-score__status hint" role="status">
          {job && (hasKeywords
            ? source === 'pdf' ? `${job.matched.length} found, ${job.missing.length} not found in your PDF.` : `${job.matched.length} found in your resume, ${job.missing.length} missing.`
            : 'No words from the checklist were found in this job description.')}
        </div>
        {hasKeywords && (
          <>
            <div className="rb-score__results">
              <KeywordList title={source === 'pdf' ? 'Found in your PDF' : 'In your resume'} words={job.matched} empty="None found yet." />
              <KeywordList title={source === 'pdf' ? 'Could not find in your PDF' : 'Missing from your resume'} words={job.missing} empty="All the words found in the job description are present." />
            </div>
            {job.missing.length > 0 && <p className="hint">Only add a missing skill if you really have it. Use an example you can explain.</p>}
          </>
        )}
      </section>

      <section className="rb-score__section" aria-labelledby={`${id}-plain`}>
        <h2 id={`${id}-plain`}>Plain-text view</h2>
        <p className="hint">{source === 'pdf' ? 'Read the text we found in your PDF, line by line.' : 'Read the resume in the order the PDF writes its text.'}</p>
        <details className="rb-score__details">
          <summary>See plain text</summary>
          <pre tabIndex={0} aria-label="Resume text in reading order">{text}</pre>
        </details>
      </section>
    </div>
  );
}
