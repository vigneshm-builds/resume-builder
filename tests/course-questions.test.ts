import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BRANCHES } from '../src/data/branches';
import { newResume, newWork } from '../src/data/model';
import { STEPS } from '../src/ui/steps';

it.each(BRANCHES)('renders the fresher questions for $name without inserting hints', course => {
  const r = newResume();
  r.branch = course.id;
  r.hasInternship = false;
  const before = structuredClone(r);
  const renderQuestions = () => STEPS.slice(0, -1).flatMap(step => step.asks(r).map(question => {
    const body = renderToStaticMarkup(question.body({ r, set: () => {}, go: () => {} }));
    expect(body, question.title).not.toMatch(/\bundefined\b|\[object Object\]/);
    return body;
  })).join('\n');
  const first = renderQuestions();
  expect(first).toContain('No project yet?');
  expect(first).toContain('part-time work');
  expect(first).toContain('volunteering');
  expect(r).toEqual(before);

  r.projects.push({ ...newWork(), kind: course.kinds[0] });
  r.hasInternship = true;
  r.experience.push(newWork());
  const next = renderQuestions();
  expect(next).toContain('What did you use?');
  expect(r.projects[0].bullets).toEqual([]);
  expect(r.experience[0].bullets).toEqual([]);
});
