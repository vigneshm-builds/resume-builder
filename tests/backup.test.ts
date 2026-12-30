import { expect, it } from 'vitest';
import { pack, plan, unpack, type Work } from '../src/data/backup';
import { newResume } from '../src/data/model';
import { newPortfolio } from '../src/portfolio/model';

const sample = () => {
  const r = newResume();
  r.basics.name = 'Aswin';
  return { resumes: [r], pdfs: [], sites: [{ ...newPortfolio(), resume: r.id }] } satisfies Work;
};

it('round trips words as data, even if they look like markup', async () => {
  const work = sample();
  work.resumes[0].basics.name = '<b>Aswin</b>';
  expect(await unpack(await pack(work))).toEqual(work);
});
it('ignores timestamps, keeps both versions, and relinks a copied portfolio', () => {
  const original = sample(), saved = structuredClone(original);
  saved.resumes[0].updatedAt++;
  expect(plan(original, saved).skipped).toBe(2);
  saved.resumes[0].basics.name = 'Jane';
  const result = plan(original, saved);
  expect(result.copies).toBe(2);
  expect(result.additions.resumes[0].id).not.toBe(saved.resumes[0].id);
  expect(result.additions.sites[0].resume).toBe(result.additions.resumes[0].id);
  expect(saved.resumes[0].basics.name).toBe('Jane');
  saved.resumes.push(...result.additions.resumes);
  saved.sites.push(...result.additions.sites);
  expect(plan(original, saved).skipped).toBe(2);
});
it('rejects damaged, oversized and unrelated files before importing', async () => {
  const body = await (await pack(sample())).text();
  for (const data of ['{}', body.slice(0, -1), body.replace('Aswin', 'Vignesh')])
    await expect(unpack(new Blob([data]))).rejects.toThrow('damaged');
  await expect(unpack({ size: 50_000_001 } as Blob)).rejects.toThrow('50 MB');
});
it('refuses duplicate identifiers, unsupported designs and scriptable pictures', async () => {
  const work = sample();
  await expect(pack({ ...work, resumes: [...work.resumes, ...work.resumes] })).rejects.toThrow();
  await expect(pack({ ...work, sites: [{ ...work.sites[0], photo: 'data:image/svg+xml;base64,YQ==' }] })).rejects.toThrow();
  await expect(pack({ ...work, sites: [{ ...work.sites[0], design: '../other' }] })).rejects.toThrow();
});

it('round trips private job context and selected content without altering the original', async () => {
  const { jobVersion, relevance } = await import('../src/data/jobVersion');
  const { newWork, printable } = await import('../src/data/model');
  const r = newResume();
  r.projects = [{ ...newWork(), title: 'A', bullets: ['First', 'Second', 'Third'] }, { ...newWork(), title: 'B' }];
  r.skills = [{ id: 'tools', label: 'Tools', items: ['Python', 'SQL'] }];
  const before = structuredClone(r);
  const copy = jobVersion(r, 'Analyst', 'Private details about SQL', {
    projects: { order: [1, 0], hidden: [1] },
    ['projects' + r.projects[0].id]: { order: [2, 1, 0], hidden: [1] },
    skillstools: { order: [1, 0], hidden: [0] },
  });
  expect(copy.id).not.toBe(r.id);
  expect(copy.projects.map(p => p.bullets)).toEqual([['Third', 'First']]);
  expect(copy.skills[0].items).toEqual(['SQL']);
  expect(relevance('SQL', copy.job!.advert)).toBeGreaterThan(relevance('Python', copy.job!.advert));
  expect(printable(copy)).not.toHaveProperty('job');
  const work = { resumes: [r, copy], sites: [], pdfs: [] };
  expect(await unpack(await pack(work))).toEqual(work);
  expect(r).toEqual(before);
});
