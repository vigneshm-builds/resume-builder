import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BRANCHES } from '../src/data/branches';
import { draftBullets, emptyAnswers } from '../src/data/bullets';
import { degreeExample, extraKinds, objectiveExample, projectKinds, projectName, roleExample, workKinds } from '../src/data/examples';

it('gives every course its own examples, and none from another field', () => {
  const out: string[] = [];
  for (const b of BRANCHES) {
    const jobs = workKinds(b.id).map(k => draftBullets({ ...emptyAnswers(), action: k.action, what: k.what[1], purpose: k.purpose[1], link: k.purpose[2] })[0]?.[0]);
    const projects = projectKinds(b.id).filter(k => b.kinds.includes(k.id as never)).map(k => { const [result, detail] = k.results[0]; return draftBullets({ ...emptyAnswers(), action: k.action, what: k.what[1], purpose: k.purpose[1], link: k.purpose[2], result, detail })[0]?.[0]; });
    const extras = (['achievements', 'certifications', 'positions'] as const).flatMap(s => extraKinds(b.id, s).map(k => k.line(Object.fromEntries(k.fields.map(([key, , ex]) => [key, ex])))));
    const all = [degreeExample(b.id), roleExample(b.id), objectiveExample(b.id), projectName(b.kinds[0], b.id), ...projects, ...jobs, ...extras];
    expect(all.every(x => typeof x === 'string' && x.length > 2), b.id).toBe(true);
    if (!b.technical) expect(all.join('\n'), b.id).not.toMatch(/LeetCode|Hackathon|substation|machined|Robotics|Machine Design|Software Developer|SolidWorks/i);
    out.push(`== ${b.name}`, ...all);
  }
  if (process.env.SHOW_EXAMPLES) writeFileSync(process.env.SHOW_EXAMPLES, out.join('\n'));
});

it.each(BRANCHES)('writes three complete practice lines for $name', b => {
  const lines = workKinds(b.id).filter(k => ['made', 'checked', 'learned'].includes(k.id)).map(k => {
    const drafts = draftBullets({ ...emptyAnswers(), action: k.action, what: k.what[1], purpose: k.purpose[1], link: k.purpose[2] });
    return drafts[1][0];
  });
  expect(lines).toEqual([expect.stringMatching(/^Created .+ for .+/), expect.stringMatching(/^Checked .+ for .+/), expect.stringMatching(/^Studied .+ to .+/)]);
  expect(lines.join(' ')).not.toMatch(/\b(?:a a|an a|a the|to to|for for|undefined)\b/);
  if (process.env.SHOW_COURSES) writeFileSync(process.env.SHOW_COURSES, [b.id, ...lines].join(' | ') + '\n', { flag: 'a' });
});
