import { newResume, newWork, type Resume } from '../src/data/model';

const first = newResume();
first.basics.name = 'Aswin K.';
first.basics.email = 'aswin@example.org';
first.education = [{ ...first.education[0], degree: 'B.Com, first year', school: 'Example College', start: '2026' }];

const long: Resume = {
  ...first, basics: { ...first.basics, name: 'Vignesh R. S. André Fernández', role: 'Industrial design student',
    email: 'vignesh.andre.fernandez.industrial.design.student.department@students.example-university-of-engineering.example.org',
    linkedin: 'https://www.linkedin.com/in/vignesh-r-s-andre-fernandez-industrial-design-student-and-teaching-assistant',
    site: 'https://example.org/portfolio/' + 'manufacturing-design-and-drawing-'.repeat(4) + 'résumé' },
  projects: [{ ...newWork(), title: 'Café furniture', bullets: ['Designed a folding table for a café in Montréal.'] }],
};
const lots: Resume = {
  ...first, basics: { ...first.basics, name: 'Aswin Vignesh R. S. Balasubramanian Krishnamurthy', role: 'Mechanical engineering student' },
  education: [{ ...first.education[0], degree: 'B.E. Mechanical Engineering', school: 'Example Institute of Engineering and Manufacturing Technology', start: '2022', end: '2026', score: '8.6' }],
  experience: ['Production', 'Quality assurance', 'Industrial design'].map((name, n) => ({
    ...newWork(), title: name + ' intern', org: 'Example Manufacturing and Precision Engineering Laboratory', place: 'Chennai',
    start: '202' + (3 + n) + '-05', end: '202' + (3 + n) + '-07',
    bullets: ['Measured the dimensions of parts from production line ' + (n + 1) + ' and logged the results for weekly inspections.',
      'Worked with the workshop supervisor to update the maintenance checklist for the student team.'],
  })),
  projects: ['Solar grain dryer', 'Cooling tower', 'Portable water pump', 'Adjustable trolley', 'Folding bicycle', 'Gearbox'].map(name => ({
    ...newWork(), title: name + ' prototype and performance study', tools: 'SolidWorks, ANSYS, Excel', end: '2026-05',
    bullets: ['Built a working prototype and recorded how changing the load affected its performance in the workshop.',
      'Compared measured results with the model and presented a revised drawing to the project team.'],
  })),
  skills: [{ id: 'one', label: 'Technical skills', items: 'AutoCAD,ANSYS,SolidWorks,Creo,CATIA,Python,Excel,MATLAB,GD&T,Inventor,Simulink,Power BI,SQL,CNC,Lathe,Welding,Drilling,Milling,3D printing,Sketching'.split(',') }],
  certifications: ['Machine design', 'Workshop safety', 'Finite element analysis', 'Engineering graphics', 'Industrial automation', 'Product design'].map(name => name + ' certificate, Example Institute'),
};
export const students = { first, long, lots };
