import { expect, it } from 'vitest';
import { assemble, classify, ordered } from '../src/pdf/importWords';
import { store } from '../src/data/store';

it('keeps dates, marks, links and bullet text through a save', () => {
  const groups = classify(['Jane Miller','https://example.org/a?q=1','Education','B.Sc.','College 8.30 May 2022 - Jul 2025','Projects','Map 01/25','• Made maps.']);
  const r = store.parse(JSON.stringify(assemble(groups)))!;
  expect(r.education[0].school).toBe('College 8.30 May 2022 - Jul 2025');
  expect(r.basics.site).toBe('https://example.org/a?q=1');
  expect(r.projects[0]).toMatchObject({title:'Map 01/25', bullets:['Made maps.']});
});
it('requires an explicit decision on uncertain text', () => {
  const groups = classify(['Aswin','References','On request']);
  expect(() => assemble(groups)).toThrow(/Please check/);
  groups[1].target = 'omit';
  expect(assemble(groups).basics.name).toBe('Aswin');
});
it('reads separate columns downwards or refuses ambiguous order', () => {
  const col = (x:number, labels:string[]) => labels.map((text,i) => ({x,y:100-i*15,end:x+80,size:10,text}));
  const left = col(25,['Skills','Excel','Word']);
  expect(ordered([...left,...col(270,['Projects','Map','Notes'])],500,true)).toEqual(['Skills','Excel','Word','','Projects','Map','Notes']);
  expect(() => ordered(left,500,true)).toThrow(/together/);
});
