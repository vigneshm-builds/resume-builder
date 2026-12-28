import { newResume, newWork, uid, type Resume, type Work } from '../src/data/model';

const work = (w: Partial<Work>): Work => ({ ...newWork(), ...w });
const edu = (degree: string, school: string, place: string, start: string, end: string, score: string) => ({ id: uid(), degree, school, place, start, end, score });

export const sparse: Resume = {
  ...newResume(), branch: 'civil', hasInternship: false,
  basics: { name: 'Divya Shankar', role: '', phone: '+91 90000 00000', email: 'divya@example.com', linkedin: '', github: '', site: '' },
  education: [edu('B.E. Civil Engineering', 'Example College', 'Madurai', '2025', '2029', '8.2')],
  skills: [{ id: 's', label: 'Software', items: ['AutoCAD', 'Excel'] }],
  projects: [work({ title: 'Model Footbridge', tools: 'AutoCAD', start: '2026-01', end: '2026-03', bullets: ['Designed a model footbridge using AutoCAD'] })],
};

export const typical: Resume = {
  ...newResume(), branch: 'cse', hasInternship: true,
  basics: { name: 'Arjun Nair', role: 'Software Developer', phone: '+91 90000 00000', email: 'arjun@example.com', linkedin: 'https://www.linkedin.com/in/arjun/', github: 'github.com/arjun', site: '' },
  education: [
    edu('B.E. Computer Science and Engineering', 'Example College of Engineering', 'Chennai', '2023', '2027', '8.6'),
    edu('Class XII, State Board', 'Example Higher Secondary School', 'Chennai', '2021', '2023', '94'),
    edu('Class X, State Board', 'Example Higher Secondary School', 'Chennai', '', '2021', '96%'),
  ],
  skills: [
    { id: '1', label: 'Languages', items: ['Java', 'Python', 'JavaScript', 'SQL'] },
    { id: '2', label: 'Frameworks', items: ['React', 'Node.js', 'Flutter'] },
    { id: '3', label: 'Tools', items: ['Git', 'Firebase', 'Docker', 'Postman'] },
  ],
  projects: [
    work({ title: 'Campus Attendance App', tools: 'Flutter, Firebase', link: 'github.com/arjun/attendance', start: '2026-01', end: '2026-04', bullets: ['Built a mobile app that records class attendance through time-limited QR codes', 'Used by 200 students across 3 departments during a one-semester trial', 'Reduced the time taken to mark attendance from 8 minutes to 1 minute per class'] }),
    work({ title: 'Library Search Portal', tools: 'React, Node.js, PostgreSQL', link: 'github.com/arjun/library', start: '2025-08', end: '2025-11', bullets: ['Developed a search portal covering 12,000 books with filters for author, subject and availability', 'Added database indexes that cut average search time from 900 ms to 120 ms'] }),
    work({ title: 'Expense Splitter', tools: 'Java, Spring Boot, MySQL', start: '2025-03', end: '2025-05', bullets: ['Created a REST API that splits shared expenses and finds the fewest payments needed'] }),
  ],
  experience: [work({ title: 'Web Development Intern', org: 'Example Software Pvt. Ltd.', place: 'Chennai', start: '2026-05', end: '2026-07', bullets: ['Built 6 reusable React components for the customer dashboard', 'Fixed 20 reported interface bugs and documented how to test each fix'] })],
  achievements: ['Won first place among 60 teams at the college hackathon, 2026', 'Solved more than 400 problems on LeetCode'],
  certifications: ['AWS Certified Cloud Practitioner, 2026'],
  positions: ['Technical lead, Coding Club: ran weekly practice sessions for 50 juniors'],
};

const many = (n: number, f: (i: number) => Work) => Array.from({ length: n }, (_, i) => f(i));
/** More than any single page can hold */
export const overloaded: Resume = {
  ...typical,
  projects: many(9, i => work({ title: `Project number ${i + 1}`, tools: 'React, Node.js', start: '2025-01', end: '2025-04', bullets: Array(4).fill('Developed a detailed feature that took many weeks to plan, build and test, and that needed a sentence long enough to wrap onto a second line of the page') })),
  experience: many(3, i => work({ title: `Intern ${i + 1}`, org: 'Example Company', place: 'Pune', start: '2025-05', end: '2025-07', bullets: ['Prepared weekly reports for the team', 'Tested 12 releases before launch'] })),
};

/** Awkward text people really paste */
export const messy: Resume = {
  ...typical,
  basics: { ...typical.basics, name: 'José Müller', site: 'example.com/a_(very)_long/path?x=1&y=2' },
  projects: [work({ title: '**Finance** Office Workflow 🚀', tools: 'Excel', bullets: ['• Managed a budget of ₹2.5 lakh — “efficiently”', '- Fixed the first offline flow\u200b ✅', `Handled ${'verylongunbrokenword'.repeat(12)}`, 'தமிழ் text'] })],
};
