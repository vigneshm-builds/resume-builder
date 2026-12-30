import { describe, expect, it } from 'vitest';
import { BRANCHES } from '../src/data/branches';
import { newResume, newWork, type Resume } from '../src/data/model';
import { SAMPLES } from '../src/data/samples';
import { layout } from '../src/engine/layout';
import { makePdf } from '../src/engine/pdf';
import { templateById } from '../src/engine/templates';
import { fromResume, type ScoreInput } from '../src/score/input';
import { matchJob } from '../src/score/match';
import { scoreResume } from '../src/score/strength';
import { plainTextFromLayout } from '../src/score/text';
import { extract, fontsFor } from './helpers';

const score = (resume: Resume) => scoreResume(fromResume(resume));
const evidence = (title: string, ...bullets: string[]) => ({ ...newWork(), title, bullets });

function checkTotal(input: ScoreInput) {
  const result = scoreResume(input);
  expect(result.score).toBeGreaterThanOrEqual(0);
  expect(result.score).toBeLessThanOrEqual(100);
  expect(result.fixes.reduce((n, fix) => n + fix.points, 0)).toBe(100 - result.score);
  for (const { id, score, max } of result.categories) {
    expect(result.fixes.filter(fix => fix.category === id).reduce((n, fix) => n + fix.points, 0)).toBe(max - score);
  }
  return result;
}

function freshResume(): Resume {
  const r = newResume();
  return {
    ...r, branch: 'mech', hasInternship: false,
    basics: { ...r.basics, name: 'Kavya Teh', email: 'kavya@example.com', phone: '+91 90000 00000' },
    education: [{ ...r.education[0], degree: 'B.E. Mechanical Engineering', school: 'Example College' }],
    skills: [{ id: 'skill', label: 'Design', items: ['SolidWorks'] }],
    projects: [evidence('Go-kart Chassis', 'Designed a steel chassis using SolidWorks', 'Checked the frame joints with a test rig')],
  };
}

describe('Resume Strength', () => {
  it.each(Object.entries(SAMPLES))('scores the %s sample with a fix for every lost point', (template, sample) => {
    const resume = { ...sample, template };
    const input = fromResume(resume);
    const first = checkTotal(input);
    expect(scoreResume(fromResume(structuredClone(resume)))).toEqual(first);
    expect(input.text).toContain(sample.basics.email);
    expect(input.text).toContain(sample.projects[0].title);
  });

  it('gives clear starting fixes for a blank resume and skips school placeholders', () => {
    const input = fromResume(newResume());
    expect(input.education).toEqual([]);
    const result = checkTotal(input);
    expect(result.fixes).toEqual(expect.arrayContaining([
      expect.objectContaining({ message: 'Add your name in Contact.' }),
      expect.objectContaining({ message: 'Add your current or latest qualification in Education.' }),
      expect.objectContaining({ message: expect.stringContaining('Write a first bullet') }),
    ]));
    expect(result.categories.find(c => c.id === 'bullets')?.score).toBe(0);
  });

  it('uses the same readability checks for a plain input, with no Resume fields or PDF dependency', () => {
    const input = fromResume(freshResume());
    const reading = { selectableText: false, singleColumn: false, hasTable: true };
    const result = checkTotal({ ...input, reading });
    expect(result.categories[0].score).toBe(0);
    expect(result.fixes.filter(f => f.category === 'readable')).toHaveLength(3);
    expect(checkTotal(input).score).toBe(100);
  });

  it('rewards adding Education even when the selected template uses a table', () => {
    const r = { ...newResume(), template: 'campus' };
    const before = score(r);
    const qualification = { ...r.education[0], degree: 'B.Com.' };
    const withDegree = score({ ...r, education: [qualification] });
    const withSchool = score({ ...r, education: [{ ...qualification, school: 'Example College' }] });
    expect(before.categories[0].score).toBe(20);
    expect(withDegree.categories[0]).toEqual(before.categories[0]);
    expect(withDegree.score).toBe(before.score + 2);
    expect(withSchool.score).toBe(withDegree.score + 2);
  });

  it('gives spelling credit without changing the bullet score after a typo is fixed', () => {
    const r = freshResume();
    const projects = (verb: string) => [evidence('Workshop', `${verb} for students`, `${verb} a model for testing`)];
    const before = score({ ...r, projects: projects('devloped') });
    const corrected = score({ ...r, projects: projects('developed') });
    expect(before.fixes.filter(f => f.message.startsWith('Change “devloped”'))).toHaveLength(2);
    expect(corrected.categories.find(c => c.id === 'bullets')).toEqual(before.categories.find(c => c.id === 'bullets'));
    expect(corrected.score).toBe(before.score + 2);
  });

  it('names the bullet and improves the score when each suggested fix is applied', () => {
    const full = freshResume();
    const r = {
      ...full, template: 'campus', basics: { ...full.basics, email: 'broken', phone: '', name: '' },
      objective: 'I am seeking experiance in mechanical design.',
      projects: [evidence('Go-kart Chassis', 'Designed a steel chassis using SolidWorks', 'Some work')],
    };
    expect(score(r).fixes).toEqual(expect.arrayContaining([
      expect.objectContaining({ message: expect.stringContaining('bullet 2 under “Go-kart Chassis”') }),
      expect.objectContaining({ message: 'Change “experiance” to “experience” in the Objective.' }),
    ]));
    const strengthen = (project: string): Resume['projects'] => [evidence('Go-kart Chassis', r.projects[0].bullets[0], project)];
    const changes: Resume[] = [
      r, { ...r, template: 'classic' },
      { ...r, template: 'classic', basics: full.basics },
      { ...r, template: 'classic', basics: full.basics, projects: strengthen('Checked some work') },
      { ...r, template: 'classic', basics: full.basics, projects: strengthen('Checked frame joints') },
      { ...r, template: 'classic', basics: full.basics, projects: full.projects },
      { ...full, objective: 'I am seeking experience in mechanical design.' },
    ];
    const results = changes.map(resume => checkTotal(fromResume(resume)).score);
    expect(results).toEqual([...results].sort((a, b) => a - b));
    expect(results.at(-1)).toBe(100);
  });

  it('keeps similar evidence within a few points across six branches with no internships', () => {
    const examples = [
      ['cse', 'Library Index', 'Built a library index using Python', 'Checked search results against the paper catalogue', 'Python'],
      ['civil', 'Footbridge Model', 'Designed a model bridge using AutoCAD', 'Compared load readings against the drawings', 'AutoCAD'],
      ['pharm', 'Lab Practice', 'Prepared sample solutions using a lab protocol', 'Checked concentration readings against the lab reference', 'HPLC'],
      ['law', 'Moot Court Brief', 'Drafted a case brief using published judgments', 'Compared the arguments against the court records', 'Legal research'],
      ['commerce', 'Practice Ledger', 'Reconciled a practice ledger using Excel', 'Checked invoice entries against the bank statement', 'Bookkeeping'],
      ['arts', 'Oral History', 'Recorded oral histories using interview notes', 'Reviewed each transcript against the original recording', 'Interviewing'],
    ];
    const scores = examples.map(([branch, title, first, second, skill]) => {
      const base = freshResume();
      const resume = { ...base, branch, education: [{ ...base.education[0], degree: BRANCHES.find(b => b.id === branch)!.degrees[0] }],
        projects: [evidence(title, first, second)], skills: [{ id: 'skill', label: 'Skills', items: [skill] }] };
      const full = checkTotal(fromResume(resume)).score;
      expect(score({ ...resume, hasInternship: null }).score).toBe(full);
      expect(score({ ...resume, hasInternship: true, experience: [evidence('Training', 'Worked')] }).score).toBe(full - 2);
      return full;
    });
    expect(Math.max(...scores) - Math.min(...scores)).toBeLessThanOrEqual(3);
    expect(scores).toEqual([100, 100, 99, 99, 99, 99]);
  });

  it('credits a club or volunteer role when that is where the student did the work', () => {
    const r = { ...freshResume(), projects: [], positions: ['Led reading sessions for neighbourhood children', 'Prepared practice sheets using library books'] };
    expect(checkTotal(fromResume(r)).score).toBe(99);
  });

  it('keeps long or unusual text readable and limits deductions to clear mistakes', () => {
    const r = freshResume();
    const project = evidence('சென்னை Archive', 'Recorded lullabies with families in काशी and recorded the results in a catalogue for public use',
      `Prepared a workshop about ${'handwritten records '.repeat(300)}and discussed it with the group`);
    r.projects.push(project);
    r.objective = 'I recieved training in organisational work, Power BI and Garba. Teh College uses devloped as a tool name.';
    r.education[0].school = 'Teh College';
    r.skills[0].items.push('devloped');
    const input = fromResume(r);
    expect(input.text).toContain('சென்னை Archive');
    expect(input.text).toContain('काशी');
    const result = checkTotal(input);
    expect(result.fixes.filter(f => f.message.startsWith('Change'))).toEqual([
      { category: 'length', points: 1, message: 'Change “recieved” to “received” in the Objective.' },
    ]);
    expect(result.fixes.some(f => f.message.startsWith('Shorten bullet 2 under “சென்னை Archive”'))).toBe(true);
    r.objective = r.objective.replace('recieved', 'received');
    r.projects[1].bullets[1] = 'Prepared a workshop about handwritten records for the group';
    expect(checkTotal(fromResume(r)).score).toBeGreaterThan(result.score);
  });
});

describe('Job match', () => {
  it('matches Node in software job titles in either the description or the resume', () => {
    expect(matchJob('Node.js', 'Hiring a Node developer')).toEqual({ matched: ['Node.js'], missing: [] });
    expect(matchJob('Node engineer', 'Node.js')).toEqual({ matched: ['Node.js'], missing: [] });
    expect(matchJob('Node.js', 'Node backend developer').matched).toContain('Node.js');
  });

  it('treats Node as a software name in a skills list and skips ordinary uses of node', () => {
    expect(matchJob('Skills: Node, React', 'Node.js')).toEqual({ matched: ['Node.js'], missing: [] });
    expect(matchJob('Built a REST API with Node.js', 'Node and React')).toEqual({ matched: ['Node.js'], missing: ['React'] });
    expect(matchJob('Worked with a network node. Node failed during testing.', 'Node.js')).toEqual({ matched: [], missing: ['Node.js'] });
    expect(matchJob('Node.js', 'Check the node before running the test.')).toEqual({ matched: [], missing: [] });
  });

  it('ignores ordinary uses of ambiguous words and recognises them in skills lists', () => {
    const job = 'C, R, Go, CAN, Excel, Word';
    const ordinary = 'Go the extra mile. We CAN meet deadlines. Excel in a fast-paced team. Word has it. Bring a plan C and work in R & D.';
    const skills = 'Programming: C, R, Go. Protocols: UART and CAN. Software: Excel and Word.';
    expect(matchJob(skills, ordinary)).toEqual({ matched: [], missing: [] });
    expect(matchJob(ordinary, job)).toEqual({ matched: [], missing: ['C', 'R', 'Go', 'CAN', 'Excel', 'Word'] });
    expect(matchJob(skills, 'C language, R language, Golang, Controller Area Network, Microsoft Excel and Microsoft Word'))
      .toEqual({ matched: ['C', 'R', 'Go', 'CAN', 'Excel', 'Word'], missing: [] });
  });

  it('matches equivalent job terms across engineering, science, commerce and management', () => {
    const resume = 'Geometric Dimensioning and Tolerancing; Building Information Modeling; Supervisory Control and Data Acquisition; ' +
      'Controller Area Network; Data Structures and Algorithms; Natural language processing; Hazard and Operability Study; ' +
      'Polymerase Chain Reaction; Bank reconciliation; Human Resources; Bachelor of Science.';
    const job = 'GD&T, BIM, SCADA, CAN bus, DSA, NLP, HAZOP, PCR, Bank reconciliation, HR, BSc.';
    expect(matchJob(resume, job)).toEqual({
      matched: ['GD&T', 'BIM', 'SCADA', 'CAN', 'DSA', 'Natural language processing', 'HAZOP', 'PCR', 'Bank reconciliation', 'HR', 'BSc'],
      missing: [],
    });
  });

  it('combines common variants, finds whole phrases and leaves Resume Strength alone', () => {
    const r = freshResume();
    r.skills[0].items.push('JS', 'Machine-learning', 'MS Excel', 'Contract drafting');
    const input = fromResume(r);
    const before = scoreResume(input);
    expect(matchJob(input.text, 'JavaScript, JS, ML, Power BI, Microsoft Excel, high-performance liquid chromatography, contract drafting')).toEqual({
      matched: ['JavaScript', 'Machine Learning', 'Excel', 'Contract drafting'], missing: ['Power BI', 'HPLC'],
    });
    expect(scoreResume(input)).toEqual(before);
  });

  it('keeps C, R and Go distinct from larger words and each other', () => {
    expect(matchJob('C++, C#, research, cargo, MongoDB, Go-Kart, R & D, 60 °C and vitamin C', 'C, R, Go')).toEqual({ matched: [], missing: ['C', 'R', 'Go'] });
    expect(matchJob('C; R; Golang', 'Go, C, R')).toEqual({ matched: ['Go', 'C', 'R'], missing: [] });
    expect(matchJob('C and Go. R is listed.', 'Cargo research can go further. Go to our site.')).toEqual({ matched: [], missing: ['Research'] });
    const nodeOnly = { matched: ['Node.js'], missing: ['JavaScript'] };
    expect(matchJob('Node.js', 'JS and NodeJS')).toEqual(nodeOnly);
    expect(matchJob('JS and NodeJS', 'JS and NodeJS')).toEqual({ matched: ['JavaScript', 'Node.js'], missing: [] });
    expect(matchJob('Node.js', 'JS and NodeJS')).toEqual(nodeOnly);
  });
});

describe('Plain-text view', () => {
  it('follows chosen section order, skips hidden sections and includes only the printed role', () => {
    const r = { ...freshResume(), template: 'modern', order: ['projects', 'skills', 'education'] as Resume['order'], objective: 'Hidden objective' };
    r.basics.role = 'Design Engineer';
    const { text } = fromResume(r);
    expect(text.split('\n').slice(0, 3)).toEqual(['Kavya Teh', 'Design Engineer', '+91 90000 00000 | kavya@example.com']);
    expect(text.indexOf('Go-kart Chassis')).toBeLessThan(text.indexOf('SolidWorks\n\nEducation'));
    expect(text).not.toContain('Hidden objective');
    expect(fromResume({ ...r, template: 'classic' }).text).not.toContain('Design Engineer');
  });

  it('uses the PDF writing order for pages, a table and bullets', async () => {
    const r = { ...SAMPLES.campus, template: 'campus' };
    const style = templateById(r.template), fonts = await fontsFor(style);
    const drawing = layout(r, style, fonts);
    const text = plainTextFromLayout(drawing);
    const { text: pdf } = await extract(await makePdf(r, drawing, fonts));
    const phrases = [r.basics.name, 'Academic Details', 'Qualification', 'Institution', 'Go-Kart Chassis Design', 'Reduced the chassis weight'];
    for (const source of [text, pdf]) {
      const plain = source.toLowerCase().replace(/\s+/g, ' ');
      const positions = phrases.map(phrase => plain.indexOf(phrase.toLowerCase()));
      expect(Math.min(...positions)).toBeGreaterThanOrEqual(0);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
    }
    expect(fromResume(r, drawing).reading.overflowLines).toBe(drawing.overBy);
  });
});
