import { expect, it } from 'vitest';
import { assessJob } from '../src/score/match';
import { BRANCHES } from '../src/data/branches';

// One primary course per advert. Expected skills exclude titles and qualifications.
const adverts = [
  ['cse','Software Engineer. Required: TypeScript and React.','TypeScript|React'],
  ['aids','Experience with ML and model evaluation.','Machine Learning|Model evaluation'],
  ['cyber','Knowledge of incident response and SIEM.','Incident response|SIEM'],
  ['ece','Embedded engineer: PCB design, UART.','PCB design|UART'],
  ['eee','Must know power distribution and SCADA.','Power distribution|SCADA'],
  ['instr','Experience with PLC and process control.','PLC|Process control'],
  ['mech','Graduate Engineer Trainee. CAD and GD&T required.','CAD|GD&T'],
  ['auto','Vehicle diagnostics and CAN bus required.','Vehicle diagnostics|CAN'],
  ['civil','Knowledge of BOQ and site supervision.','BOQ|Site supervision'],
  ['arch','Must know BIM and space planning.','BIM|Space planning'],
  ['chem','Experience with process simulation and HAZOP.','Process simulation|HAZOP'],
  ['bio','Must know bioinformatics and medical imaging.','Bioinformatics|Medical imaging'],
  ['agri','Knowledge of crop management and soil testing.','Crop management|Soil testing'],
  ['bca','Web Developer. Required: HTML, CSS.','HTML|CSS'],
  ['science','Experience with statistical analysis and SPSS.','Statistical analysis|SPSS'],
  ['commerce','Accounts Assistant. Invoicing, GST filing.','Invoicing|GST filing'],
  ['bba','Experience with CRM and sales forecasting.','CRM|Sales forecasting'],
  ['mba','Demand planning and vendor management required.','Demand planning|Vendor management'],
  ['arts','Experience with archival research and proofreading.','Archival research|Proofreading'],
  ['media','Must know video editing and SEO.','Video editing|SEO'],
  ['design','Experience with Figma and user research.','Figma|User research'],
  ['pharm','Patient counseling and GMP required.','Patient counselling|GMP'],
  ['health','Staff Nurse. B.Sc Nursing or GNM. Patient care, BLS certification, ward management, patient records.','Patient care|Ward management|Patient records'],
  ['law','LL.B. required. Case briefs and court filings.','Case briefs|Court filings'],
  ['edu','Teacher. B.Ed. required. CBSE curriculum, smart board and parent communication.','CBSE curriculum|Smart board|Parent communication'],
  ['hotel','Experience with front office and guest relations.','Front office|Guest relations'],
  ['other','Must know inventory management and data entry.','Inventory management|Data entry'],
  ['commerce','BCom. Knowledge of TallyPrime and bookkeeping.','Tally Prime|Bookkeeping'],
  ['cse','Backend developer. Experience with PostgreSQL and Docker.','PostgreSQL|Docker'],
  ['health','GNM. Experience with patient records.','Patient records'],
  ['civil','Site Engineer. Auto CAD and surveying.','AutoCAD|Surveying'],
  ['law','LLB. Knowledge of contract drafting.','Contract drafting'],
  ['edu','Teacher. Experience with classroom management.','Classroom management'],
  ['mech','Must have Solid Works and FEA.','SolidWorks|FEA'],
];
const held = [
  ['health','Staff Nurse: Basic Life Support certificate. Required: patient care.','Patient care'],
  ['cse','Front-end Developer. Knowledge of JS and HTML5.','JavaScript|HTML'],
  ['edu','B.Ed. Teacher. Experience with smart boards.','Smart board'],
  ['law','LL.B. Prepare case briefs and court filings.','Case briefs|Court filings'],
  ['commerce','B.Com. Invoicing required. Nice to have: MS Excel.','Invoicing|Excel'],
  ['mba','MBA. Must know supply chain and procurement.','Supply chain management|Procurement'],
  ['ece','Knowledge of printed circuit board design and SPI.','PCB design|SPI'],
  ['arts','Experience with proof-reading and archival research.','Proofreading|Archival research'],
];
it('covers every course', () => {
  expect(new Set(adverts.map(row => row[0]))).toEqual(new Set(BRANCHES.map(b => b.id)));
});
for (const [name, rows] of Object.entries({ adverts, held })) {
  it(name, () => {
    const errors: string[] = [];
    for (const [course, ad, expected] of rows) {
      const actual = assessJob('', ad, '').missing;
      for (const word of actual) if (!expected.split('|').includes(word)) errors.push(course + ' extra ' + word);
      for (const word of expected.split('|')) if (!actual.includes(word)) errors.push(course + ' missed ' + word);
    }
    console.log(name, rows.reduce((n,r) => n + r[2].split('|').length, 0), errors.filter(e=>e.includes('missed')).length, errors.filter(e=>e.includes('extra')).length);
    expect(errors).toEqual([]);
  }, 60000);
}

it('separates credentials, titles and unlisted phrases from ranked skills', () => {
  const job = assessJob('Python', 'Staff Nurse. B.Sc Nursing or GNM.\nPreferred: Python\nRequired: patient care\n- Care rota planning\nExperience with unit handovers', 'BSc Nursing');
  expect(job.roles).toEqual(['Staff Nurse']);
  expect(job.qualifications).toEqual([{ word: 'B.Sc Nursing', found: true }, { word: 'GNM', found: false }]);
  expect(job.other).toEqual(['Care rota planning', 'unit handovers']);
  expect(job.optional).toEqual(['Python']);
  expect(job.required).toEqual(['Patient care']);
  expect(job.matched).toEqual(['Python']);
  expect(job.missing).toEqual(['Patient care']);
});

it('recognises two priority groups on a single line', () => {
  const job = assessJob('', 'Required: Excel. Nice to have: Python', '');
  expect(job.required).toEqual(['Excel']);
  expect(job.optional).toEqual(['Python']);
});

it('leaves duties, conditions and broken pieces out of the extra list', () => {
  const job = assessJob('', `Requirements:
- B.E./B.Tech in Computer Science or MCA, 2026 batch
- Build and maintain REST APIs
- Write unit tests and take part in code reviews
- Handle accounts payable and receivable
- Must be able to join immediately
- Ventilator care
- Knowledge of hydraulics`, '');
  expect(job.other).toEqual(['Ventilator care', 'hydraulics']);
});

it('keeps one must to its own sentence', () => {
  const job = assessJob('', 'Site Engineer. AutoCAD and surveying. Knowledge of BOQ is a must. MS Project.', '');
  expect(job.required).toEqual(['BOQ']);
  expect(assessJob('', 'Required: React. Docker.\nPython', '').required).toEqual(['React', 'Docker']);
});
