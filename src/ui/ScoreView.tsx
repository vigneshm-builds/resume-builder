import { useEffect, useId, useMemo, useState } from 'react';
import type { ScoreInput } from '../score/input';
import { scoreResume } from '../score/strength';
import { useUpdateHold } from './fields';
import './score.css';

type Matcher = typeof import('../score/match');
export type AdvertDraft = { description: string; checked: string; hidden: string[]; matcher?: Matcher };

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

export function ScoreView({ input, text, onFix, draft, advert = '', source = 'builder' }: { input: ScoreInput; onFix: FixAction; draft?: AdvertDraft; advert?: string; text: string; source?: 'builder' | 'pdf' }) {
  const id = useId();
  const result = useMemo(() => scoreResume(input, source), [input, source]);
  const [description, setDescription] = useState(draft?.description ?? advert);
  const [checked, setChecked] = useState(draft?.checked ?? '');
  useUpdateHold(description.trim() && description !== advert ? 'Copy and clear the job description before you try the update again.' : undefined);
  const [matcher, setMatcher] = useState<Matcher | undefined>(draft?.matcher);
  const loadMatcher = () => {
    if (!matcher) void import('../score/match').then(setMatcher).catch(() => setLoadError(true));
  };
  const [loadError, setLoadError] = useState(false);
  const [hidden, setHidden] = useState<string[]>(draft?.hidden ?? []);
  // Keep a temporary advert in this editor while a fix takes the student to another step.
  useEffect(() => {
    if (draft) Object.assign(draft, { description, checked, matcher, hidden });
  }, [draft, description, checked, matcher, hidden]);
  const job = useMemo(() => checked && matcher ? matcher.assessJob(input.text, checked,
    input.education.map(e => e.degree).join('\n')) : null, [input, checked, matcher]);
  const missing = job?.missing.filter(word => !hidden.includes(word)) ?? [];
  const hasKeywords = job && job.matched.length + job.missing.length + job.roles.length + job.educationChecks.length + job.other.length > 0;
  const priority = (word: string) => job?.required.includes(word) ? ' · Required' : job?.optional.includes(word) ? ' · Nice to have' : '';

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
        {input.lines.some(line => line.kind === 'bullet') &&
          <p className="hint">A real number can help, but a clear result in words counts too. Never guess a figure.</p>}
        {result.hints.map(hint => <p className="hint" key={hint}>{hint}</p>)}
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
        <p id={`${id}-job-help`} className="hint">Only skills and tools count. Check qualifications against Education. The text stays on this device.</p>
        <form className="rb-score__form" onSubmit={event => {
          event.preventDefault();
          setChecked(description.trim());
          setLoadError(false);
          loadMatcher();
        }}>
          <div className="field">
            <label htmlFor={`${id}-job`}>Job description</label>
            <textarea id={`${id}-job`} aria-describedby={`${id}-job-help`} rows={4} onFocus={loadMatcher} value={description} onChange={event => { setDescription(event.target.value); setChecked(''); setHidden([]); }} />
          </div>
          <button type="submit" className="btn" disabled={!description.trim()}>Check job match</button>
        </form>
        <div className="rb-score__status hint" role="status">
          {loadError && 'The checklist could not load. Try again when connected.'}
          {checked && !matcher && !loadError && 'Loading the checklist…'}
          {job && (hasKeywords
            ? source === 'pdf' ? `${job.matched.length} found, ${missing.length} not found in your PDF.` : `${job.matched.length} found in your resume, ${missing.length} missing.`
            : 'No words from the checklist were found in this job description.')}
        </div>
        {hasKeywords && (
          <>
            <div className="rb-score__results">
              <KeywordList title={source === 'pdf' ? 'Found in your PDF' : 'In your resume'} words={job.matched.map(word => word + priority(word))} empty="None found yet." />
              <div className="rb-score__keywords">
                <h3>{source === 'pdf' ? 'Could not find in your PDF' : 'Missing from your resume'}</h3>
                {missing.map((word, index) => <details key={word} name={id + '-skill'}>
                  <summary>{word}{priority(word)}</summary>
                  <button className="btn" type="button" aria-label={'I have this skill: ' + word} onClick={() => onFix(input, 'skill:' + word)}>I have this</button>
                  <button className="btn" type="button" aria-label={"I don't have this skill: " + word} onClick={event => {
                    const list = event.currentTarget.closest('.rb-score__keywords');
                    setHidden(old => [...old, word]);
                    requestAnimationFrame(() => {
                      const next = list?.querySelectorAll('summary');
                      (next?.[index] ?? next?.[index - 1] ?? list?.querySelector('button'))?.focus();
                    });
                  }}>I don't have this</button>
                </details>)}
                {hidden.length > 0 && <button type="button" className="link" onClick={() => setHidden([])}>Show {hidden.length} hidden</button>}
              </div>
              {job.educationChecks.length > 0 && <KeywordList title="Qualifications" empty="" words={job.educationChecks.map(q => q.word + (q.found ? ' · In Education' : ' · Check Education'))} />}
              {job.roles.length > 0 && <KeywordList title="Job title" words={job.roles} empty="" />}
              {job.other.length > 0 && <KeywordList title="Also mentioned" words={job.other} empty="" />}
            </div>
            {missing.length > 0 && <p className="hint">Only add a missing skill if you really have it. Use an example you can explain.</p>}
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
