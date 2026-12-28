import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRANCHES } from '../src/data/branches';
import { ACTIONS, draftBullets, emptyAnswers, RESULTS, withArticle } from '../src/data/bullets';
import { clean } from '../src/data/model';
import { EXTRA_KINDS, PROJECT_KINDS, WORK_KINDS } from '../src/data/prompts';

const all = [...PROJECT_KINDS, ...WORK_KINDS];
describe('built-in content', () => {
  it('branches are complete and point at real project kinds', () => {
    const kinds = PROJECT_KINDS.map(k => k.id);
    expect(new Set(BRANCHES.map(b => b.id)).size).toBe(BRANCHES.length);
    for (const b of BRANCHES) {
      expect(b.kinds.every(k => kinds.includes(k)), b.id).toBe(true);
      expect(b.roles.length && b.certs.length && Object.keys(b.skills).length >= 3, b.id).toBeTruthy();
      for (const [g, list] of Object.entries(b.skills)) expect(new Set(list).size, `${b.id} ${g}`).toBe(list.length);
    }
  });
  it('kinds use known verbs and results', () => {
    expect(new Set(ACTIONS.map(a => a[0])).size).toBe(ACTIONS.length);
    for (const k of all) {
      expect(ACTIONS.some(a => a[0] === k.action), k.id).toBe(true);
      for (const [r] of k.results) expect(RESULTS.some(x => x.id === r), `${k.id} ${r}`).toBe(true);
    }
  });
  it('every example makes clean lines', () => {
    const out: string[] = [];
    for (const k of all) for (const [result, detail] of k.results) for (const d of draftBullets({ ...emptyAnswers(), action: k.action, what: k.what[1], link: k.purpose[2], purpose: k.purpose[1], result, detail })) out.push(...d);
    for (const l of out) { expect(l).toBe(clean(l)); expect(l, l).toMatch(/^[A-Z]/); expect(l, l).not.toMatch(/undefined|\b(\w+) \1\b|\ba [aeio]|,,/i); }
    if (process.env.SHOW) writeFileSync(process.env.SHOW, [...new Set(out)].join('\n'));
  });
  it('keeps the first word of "automated system" but drops a typed verb', () => {
    expect(withArticle('Automated attendance system')).toMatch(/^an automated attendance system$/i);
    expect(withArticle('fixed deposit calculator')).toBe('a fixed deposit calculator');
    expect(withArticle('Automated the billing form')).toBe('the billing form');
  });
  it('extras write a line only from what was answered', () => {
    for (const k of EXTRA_KINDS) {
      expect(k.line({}) || '', k.id).toBe('');
      const full = k.line(Object.fromEntries(k.fields.map(f => [f[0], f[2]])));
      expect(full).not.toMatch(/undefined|,\s*,/);
    }
    expect(EXTRA_KINDS[0].line({ event: 'CAD Contest' })).not.toMatch(/finalist|won/i);
  });
});
