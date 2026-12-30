import { readFileSync } from 'node:fs';
import { parse } from 'postcss';
import { expect, it } from 'vitest';

// A lazy stylesheet stays loaded on the next screen. Shared controls belong in
// styles.css. There are no exceptions for duplicate unscoped class names.
const sheets = ['ui/styles', 'ui/score', 'portfolio/portfolio', 'code/code'];
const roots: Record<string, RegExp> = {
  'ui/score': /^\.rb-score(?:__|\b)/,
  'portfolio/portfolio': /^(?:\.studio\b|\.room-portfolio\b|:where\(\.studio, \.room-portfolio\) )/,
  'code/code': /^(?:\.codes\b|\.code-home\b|:where\(\.codes, \.code-home\) )/,
};

it('keeps room classes and element rules inside their own screen', () => {
  const owners = new Map<string, string>();
  for (const sheet of sheets) {
    const css = parse(readFileSync('src/' + sheet + '.css', 'utf8'));
    css.walkRules(rule => {
      if (rule.parent?.type === 'atrule' && rule.parent.name.endsWith('keyframes')) return;
      for (const selector of rule.selectors) {
        if (roots[sheet]?.test(selector)) continue;
        const name = /^\.([\w-]+)/.exec(selector)?.[1];
        if (name) {
          expect(owners.get(name) ?? sheet, selector + ' also appears in ' + owners.get(name)).toBe(sheet);
          owners.set(name, sheet);
        }
        expect(sheet, 'Unscoped selector: ' + selector).toBe('ui/styles');
      }
    });
  }
});
