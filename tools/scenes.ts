import { arjun } from '../src/data/samples';
import type { Resume } from '../src/data/model';

const EMPTY: Resume = { ...arjun, id: 'demo', template: 'modern', education: [], skills: [], projects: [], experience: [], achievements: [], certifications: [], positions: [] };
export const scenes: { q: string; a: string; r: Resume }[] = [
  { q: 'What are you studying?', a: 'Computer Science, 8.6 CGPA', r: { ...EMPTY, education: arjun.education } },
  { q: 'What can you use?', a: 'Java, Python, React, Git', r: { ...EMPTY, education: arjun.education, skills: arjun.skills } },
  { q: 'What did you build?', a: 'An attendance app for 200 students', r: { ...EMPTY, education: arjun.education, skills: arjun.skills, projects: arjun.projects } },
  { q: 'Anything else to show?', a: 'Hackathon winner, club lead', r: { ...arjun, id: 'demo', template: 'modern' } },
];
