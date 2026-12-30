import type { Layout } from '../engine/layout';
import { clean, printable, type Resume } from './model';

/** Suggest a template from what the student has entered */
export function suggestTemplate(r: Resume): { id: string; why: string } {
  const p = printable(r), entries = p.projects.length + p.experience.length;
  const extras = p.achievements.length + p.certifications.length + p.positions.length;
  if (p.experience.length >= 2) return { id: 'experience', why: `You have ${p.experience.length} internships, so they come first.` };
  if (r.goal === 'campus') return { id: 'campus', why: 'Placement drives often check marks first, so they sit at the top.' };
  if (entries >= 5 || (entries >= 4 && extras >= 6)) return { id: 'compact', why: 'You have a lot to show, and this one holds the most.' };
  if (entries <= 1) return { id: 'spacious', why: 'It looks complete even when you are just starting.' };
  return { id: 'classic', why: 'A plain, familiar layout that suits any branch.' };
}

export function fitAdvice(r: Resume, l: Layout): { title: string; tips: string[] } {
  const p = printable(r);
  if (l.state === 'over') {
    const tips: string[] = [];
    const long = [...p.projects, ...p.experience].flatMap(w => w.bullets).filter(b => b.length > 130);
    if (long.length) tips.push(`Shorten the bullet that starts “${long[0].split(' ').slice(0, 5).join(' ')}…”.`);
    const byDate = [...p.projects].filter(w => w.end || w.start).sort((a, b) => (a.end || a.start).localeCompare(b.end || b.start));
    if (p.projects.length > 2) tips.push(`Remove an older project${byDate[0] ? `, such as ${clean(byDate[0].title)}` : ''}.`);
    if (p.achievements.length > 3) tips.push('Keep only your 3 best achievements.');
    if (r.template !== 'compact') tips.push('Switch to Compact, which holds more.');
    if (!tips.length) tips.push('Remove the points that matter least for this job.');
    return { title: `About ${l.overBy} ${l.overBy === 1 ? 'line' : 'lines'} too long for one page`, tips };
  }
  if (l.state === 'sparse') {
    const tips: string[] = [];
    if (!p.projects.length) tips.push('Describe one task from class, a lab or a seminar.');
    else if (p.projects.length < 2) tips.push('Add another project. College mini-projects count.');
    if ([...p.projects, ...p.experience].some(w => w.bullets.length < 2)) tips.push('Write 2 or 3 bullets for each project.');
    if (!p.achievements.length && !p.certifications.length) tips.push('Add a certificate, contest or achievement.');
    if (!p.positions.length) tips.push('Add a club, event or volunteer role.');
    if (r.template !== 'spacious' && suggestTemplate(r).id !== r.template) tips.push('Switch to Spacious, which fills the page better.');
    return { title: 'There is room for more', tips: tips.slice(0, 3) };
  }
  return { title: 'Fits one page', tips: [] };
}

/** Things to fix before sending the resume to anyone */
export function missingBasics(r: Resume): { text: string; step: number }[] {
  const b = r.basics, p = printable(r), out: { text: string; step: number }[] = [];
  if (!clean(b.name)) out.push({ text: 'Add your name', step: 1 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(b.email))) out.push({ text: clean(b.email) ? 'Check your email address' : 'Add your email', step: 1 });
  if (clean(b.phone).replace(/\D/g, '').length < 10) out.push({ text: clean(b.phone) ? 'Check your phone number' : 'Add your phone number', step: 1 });
  if (!p.education.length) out.push({ text: 'Add your education', step: 2 });
  if (!p.projects.length && !p.experience.length && !p.positions.length && !p.achievements.length) {
    out.push({ text: 'Describe a class task', step: 5 });
  }
  return out;
}
