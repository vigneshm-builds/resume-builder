import { courseTerms } from './courseTerms';
import { BRANCHES } from '../data/branches';

export const qualifications = [
  ['B.Sc Nursing', 'B.Sc. Nursing', 'BSc Nursing', 'Bachelor of Science in Nursing', 'BSN'],
  ['GNM', 'General Nursing and Midwifery'], ['BLS certification', 'Basic Life Support certificate', 'BLS', 'Basic Life Support'],
  ['B.Ed.', 'B.Ed', 'BEd', 'Bachelor of Education'], ['LL.B.', 'LL.B', 'LLB', 'Bachelor of Laws'],
  ['MSc', 'M.Sc.', 'M.Sc', 'Master of Science'], ['BCA', 'Bachelor of Computer Applications'],
  ['MCA', 'Master of Computer Applications'], ['PGDM', 'Post Graduate Diploma in Management'],
  ['B.Arch', 'Bachelor of Architecture'], ['B.Pharm', 'Bachelor of Pharmacy'], ['BA degree', 'Bachelor of Arts'],
  ['BFA', 'Bachelor of Fine Arts'], ['BHM', 'Bachelor of Hotel Management'],
  ['B.Des', 'Bachelor of Design'], ['M.Tech', 'Master of Technology'],
  ['B.E.', 'BE degree', 'Bachelor of Engineering'], ['B.Tech', 'BTech', 'Bachelor of Technology'],
  ['B.Com.', 'BCom', 'B.Com', 'Bachelor of Commerce'], ['BSc', 'B.Sc.', 'B.Sc', 'Bachelor of Science'],
  ['BBA', 'Bachelor of Business Administration'], ['MBA', 'Master of Business Administration'],
] as const;
export const titles = new Set([...BRANCHES.flatMap(b => b.roles), 'Frontend Developer', 'Backend Developer', 'Laboratory technician', 'Teacher', 'Accounts Assistant']);
// Only opt in verbs whose inflections have the same meaning in an advert.
function verbForms(base: string) {
  const stem = base.replace(/e$/, '');
  return [base, base + 's', stem + 'ing', stem + 'ed'];
}
const ALIASES: readonly (readonly [string, ...string[]])[] = [
  ['JavaScript', 'JS', 'ECMAScript'], ['TypeScript', 'TS'], ['Machine Learning', 'ML'], ['Artificial Intelligence', 'AI'],
  ['Go', 'Golang'], ['C', 'C language'], ['R', 'R language'], ['C++', 'CPP'], ['C#', 'C sharp'],
  ['React', 'React.js', 'ReactJS'], ['Node.js', 'NodeJS', 'Node'], ['Next.js', 'NextJS'], ['Vue.js', 'VueJS', 'Vue'],
  ['HTML', 'HTML5'], ['CSS', 'CSS3'], ['PostgreSQL', 'Postgres'], ['REST API', 'RESTful API', 'REST APIs', 'RESTful APIs'],
  ['AWS', 'Amazon Web Services'], ['Azure', 'Microsoft Azure'], ['GitHub', 'Git Hub'], ['Power BI', 'PowerBI', 'Microsoft Power BI'],
  ['Excel', 'Microsoft Excel', 'MS Excel'], ['Word', 'Microsoft Word', 'MS Word'], ['PowerPoint', 'Microsoft PowerPoint', 'MS PowerPoint'],
  ['Tally Prime', 'TallyPrime', 'Tally ERP', 'Tally'], ['Bookkeeping', 'Book-keeping', 'Book keeping'],
  ['GST filing', 'GST return filing', 'GST returns'], ['Financial modelling', 'Financial modeling'],
  ['Statistical modelling', 'Statistical modeling'], ['Data analysis', 'Data analytics'], ['Communication', 'Communication skills'],
  ['Data visualisation', 'Data visualization'], ['Natural language processing', 'NLP'], ['Microsoft Office', 'MS Office'],
  ['Teamwork', 'Team work', 'Team collaboration'], ['Problem solving', 'Problem-solving'], ['Programme Coordinator', 'Program Coordinator'],
  ['Patient counselling', 'Patient counseling'], ['GMP', 'Good Manufacturing Practice', 'Good Manufacturing Practices'],
  ['GLP', 'Good Laboratory Practice', 'Good Laboratory Practices'], ['HPLC', 'High Performance Liquid Chromatography'],
  ['SOP', 'SOPs', 'Standard Operating Procedure', 'Standard Operating Procedures'],
  ['QA', 'Quality Assurance'], ['QC', 'Quality Control'], ['IP law', 'Intellectual property law'], ['Labour law', 'Labor law'],
  ['SEO', 'Search Engine Optimisation', 'Search Engine Optimization'], ['Content writing', 'Content development'],
  ['Copywriting', 'Copy writing'], ['Public speaking', 'Public-speaking'], ['Surveying', 'Land surveying'],
  ['AutoCAD', 'Auto CAD'], ['STAAD.Pro', 'STAAD Pro', 'STAADPro'], ['SolidWorks', 'Solid Works'],
  ['FEA', 'Finite Element Analysis'], ['CFD', 'Computational Fluid Dynamics'], ['CAD', 'Computer Aided Design'],
  ['PLC', 'Programmable Logic Controller', 'Programmable Logic Controllers'], ['PCB design', 'Printed Circuit Board Design'],
  ['OOP', 'Object Oriented Programming'], ['DBMS', 'Database Management Systems', 'Database Management System'],
  ['GD&T', 'Geometric Dimensioning and Tolerancing'], ['CNC', 'Computer Numerical Control'],
  ['DFM', 'Design for Manufacturing', 'Design for Manufacturability'], ['FMEA', 'Failure Mode and Effects Analysis'],
  ['BIM', 'Building Information Modelling', 'Building Information Modeling'], ['BOQ', 'Bill of Quantities'],
  ['BBS', 'Bar bending schedules', 'Bar bending schedule'],
  ['SCADA', 'Supervisory Control and Data Acquisition'], ['VFD', 'Variable Frequency Drive', 'Variable Frequency Drives'],
  ['Solar PV', 'Solar Photovoltaics', 'Solar Photovoltaic'], ['PCB', 'Printed Circuit Board', 'Printed Circuit Boards'],
  ['CAN', 'CAN bus', 'CAN protocol', 'Controller Area Network'], ['I2C', 'I²C', 'Inter Integrated Circuit'],
  ['SPI', 'Serial Peripheral Interface'], ['UART', 'Universal Asynchronous Receiver Transmitter'],
  ['Embedded C', 'C for embedded systems'], ['RTOS', 'Real Time Operating System'], ['VLSI', 'Very Large Scale Integration'],
  ['SystemVerilog', 'System Verilog'], ['Front-end development', 'Frontend development', 'Front end development'],
  ['Back-end development', 'Backend development', 'Back end development'], ['DSA', 'Data Structures and Algorithms'],
  ['Frontend Developer', 'Front-end Developer', 'Front end Developer'], ['Backend Developer', 'Back-end Developer', 'Back end Developer'],
  ['Apache Spark', 'Spark'], ['scikit-learn', 'scikit learn', 'sklearn'],
  ['ETL', 'Extract Transform Load'], ['LLM', 'LLMs', 'Large Language Model', 'Large Language Models'],
  ['P&ID', 'P&ID reading', 'Piping and Instrumentation Diagram', 'Piping and Instrumentation Diagrams'],
  ['HAZOP', 'Hazard and Operability Study'], ['Aspen HYSYS', 'HYSYS'],
  ['PCR', 'Polymerase Chain Reaction'], ['ELISA', 'Enzyme Linked Immunosorbent Assay'],
  ['UV–Vis spectroscopy', 'UV Vis Spectroscopy', 'UV Visible Spectroscopy'],
  ['TDS', 'Tax Deducted at Source'], ['GST', 'Goods and Services Tax'], ['SAP FICO', 'SAP FI CO'],
  ['Financial statements', 'Financial statement preparation'], ['MIS reporting', 'Management Information System reporting'],
  ['CRM', 'Customer Relationship Management'], ['HR', 'Human Resources'],
  ['Supply chain management', 'Supply chain', 'SCM'], ['SEM', 'Search Engine Marketing'],
  ...qualifications,
  ['CI/CD', 'continuous integration and continuous delivery'], ['Model evaluation', 'model assessment'],
  ['SIEM', 'security information and event management'], ['Signal processing', 'digital signal processing'],
  ['Power distribution', 'electricity distribution'], ['Process control', 'industrial process control'],
  ['Stress analysis', 'stress modelling'], ['Vehicle diagnostics', 'automotive diagnostics'],
  ['Site supervision', 'construction supervision'], ['Space planning', 'spatial planning'],
  ['Process optimisation', 'process optimization'], ['Medical imaging', 'diagnostic imaging'],
  ['Crop management', 'crop husbandry'], ['Web development', 'web programming'],
  ['Spectroscopy', 'spectrometric analysis'], ['Invoicing', 'invoice preparation', ...verbForms('invoice')],
  ['Day book', 'daybook'], ['Ledger posting', 'posting to ledger', 'ledger entries'],
  ['E-way bills', 'e-way bill', 'eway bill', 'eway bills'], ['Stock register', 'stock registers'],
  ['Sourcing', 'candidate sourcing', 'talent sourcing'], ['Resume screening', 'screening resumes', 'screen resumes', 'CV screening', 'screening CVs'],
  ['Employee onboarding', 'onboarding', 'on-boarding'],
  ['Doctor visits', 'doctor visit', 'visiting doctors', 'visit doctors'], ['Sales targets', 'sales target'],
  ['Legal notices', 'legal notice'], ['eCourts', 'e-courts', 'eCourt'],
  ['IDS Next', 'IDS software', 'IDS PMS'], ['Reservations', 'room bookings', 'room reservations'],
  ['Site visits', 'site visit'], ['Approval drawings', 'approval drawing'], ['Levelling', 'leveling'],
  ['Reels', 'Instagram reels'], ['Content calendar', 'content calendars'], ['CapCut', 'Cap Cut'],
  ['PPAP', 'Production Part Approval Process'], ['Statistical process control', 'SPC'],
  ['Jigs and fixtures', 'jigs & fixtures'], ['APQP', 'Advanced Product Quality Planning'],
  ['Storytelling', 'story telling'], ['Worksheets', 'worksheet'], ['Drip irrigation', 'micro drip irrigation'],
  ['Wound dressing', 'wound dressings'], ['OT assistance', 'operation theatre assistance', 'operating room assistance'],
  ['Catheterisation', 'catheterization'], ['Paediatric nursing', 'pediatric nursing'],
  ['CPR', 'cardiopulmonary resuscitation'], ['Electronic health records', 'EHR'], ['Electronic medical records', 'EMR'],
  ['Bill of materials', 'BOM'], ['Logic analyser', 'logic analyzer'], ['Earthing', 'electrical grounding'],
  ['Single line diagrams', 'SLD', 'single line diagram'], ['Internet of Things', 'IoT'],
  ['User acceptance testing', 'UAT'], ['Data modelling', 'data modeling'], ['3D modelling', '3D modeling'],
  ['Consumer behaviour', 'consumer behavior'], ['Colour grading', 'color grading'], ['Colour theory', 'color theory'],
  ['Localisation', 'localization'], ['Applicant tracking systems', 'applicant tracking system', 'ATS'],
  ['Guest check in', 'guest check-in'], ['Property management systems', 'property management system'],
  ['Vernier calipers', 'vernier callipers'], ['UI design', 'user interface design'], ['UX design', 'user experience design'],
  ['Sales forecasting', 'sales prediction'], ['Market research', 'market analysis'],
  ['Archival research', 'archive research'], ['Proofreading', 'proof-reading'],
  ['Video editing', 'video post-production'], ['User research', 'UX research'],
  ['Pharmacovigilance', 'drug safety monitoring'], ['Patient care', 'bedside care'],
  ['Ward management', 'ward administration'], ['Patient records', 'patient record keeping'],
  ['Case briefs', 'case briefing', 'case brief'], ['Court filings', 'court filing'],
  ['CBSE curriculum', 'CBSE syllabus'], ['Smart board', 'smart boards', 'interactive whiteboard'],
  ['Parent communication', 'parent-teacher communication'], ['Guest relations', 'guest services'],
  ['Data entry', 'data capture'],
];

const EXTRA_KEYWORDS = [
  '.NET', 'ASP.NET', 'HTML', 'CSS', 'Kubernetes', 'Google Cloud', 'GitHub', 'Agile', 'Scrum', 'Unit testing', 'CI/CD', 'DevOps',
  'Clinical research', 'Drug safety', 'Regulatory affairs',
  'Quality assurance', 'Quality control', 'Case law', 'Legal writing', 'Legal drafting', 'Litigation', 'Compliance',
  'Accounts payable', 'Accounts receivable', 'Financial reporting', 'Taxation', 'Accounting', 'Content strategy', 'Social media',
  'Literature review', 'Qualitative research', 'Quantitative research', 'Community outreach', 'Report writing', 'Documentation',
  'Project management', 'Time management', 'Leadership', 'Google Workspace', 'Troubleshooting',
  // Mechanical and Civil
  'Production planning', 'Preventive maintenance', 'Tolerance analysis', 'Root cause analysis', 'Statistical process control',
  'Machining', 'Engineering drawings', 'Rapid prototyping', 'HVAC', 'Construction planning', 'Rate analysis',
  'Quantity takeoff', 'Reinforced concrete design', 'Site inspection', 'Construction safety', 'Material testing',
  // EEE and ECE
  'Electrical testing', 'Electrical maintenance', 'Circuit design', 'Panel wiring', 'Power distribution',
  'Substation', 'Battery management system', 'Load flow analysis', 'Embedded systems', 'Microcontrollers',
  'Firmware development', 'Digital signal processing', 'FPGA', 'ARM Cortex', 'STM32', 'FreeRTOS', 'Soldering', 'Verilog',
  // CSE, IT, AI and data
  'API testing', 'Software testing', 'Selenium', 'GitLab', 'GitHub Actions', 'Bash', 'Technical support',
  'Data engineering', 'Data cleaning', 'Prompt engineering', 'Feature engineering', 'Model evaluation', 'PySpark',
  'Time series analysis', 'Dashboard design', 'A/B testing', 'Postman', 'Advanced Excel',
  // Chemical, Biotech and BSc
  'Process simulation', 'Process safety', 'Process optimisation', 'Plant operations', 'Wastewater treatment',
  'Chemical analysis', 'Laboratory documentation', 'Analytical chemistry', 'Quality testing', 'Calibration',
  'Bioprocessing', 'Bioinformatics', 'Aseptic technique', 'Laboratory technician', 'Instrument validation',
  'Sample preparation', 'Sampling', 'Statistical analysis', 'SPSS', 'Minitab', 'Report preparation',
  // BCom, BBA and MBA
  'Indirect tax', 'Income tax', 'Ledger accounts', 'Invoice processing', 'Credit analysis', 'Working capital',
  'Financial analysis', 'Internal audit', 'Cost accounting', 'Expense reporting', 'Google Sheets',
  'Pivot tables', 'VLOOKUP', 'XLOOKUP', 'Power Query', 'Business development', 'Talent acquisition',
  'Employee onboarding', 'Performance marketing', 'Procurement', 'Demand planning', 'Vendor management',
];

const key = (s: string) => s.toLowerCase();
const knownVariants = new Set(ALIASES.flat().map(key));
const branchKeywords = BRANCHES.flatMap(branch => [...Object.values(branch.skills).flat(), ...branch.roles]).concat([...titles]);

export const KEYWORDS: readonly (readonly [string, ...string[]])[] = [
  ...ALIASES,
  ...[...new Map([...courseTerms.flatMap(course => course.words), ...branchKeywords, ...EXTRA_KEYWORDS].filter(word => !knownVariants.has(key(word))).map(word => [key(word), word])).values()]
    .map((word): [string] => [word]),
];

/** These words have common non-skill meanings in lower case. */
export const CASE_SENSITIVE_TERMS = new Set(['C', 'R', 'Go', 'CAN', 'Word', 'Excel', 'Node', 'React', 'Express', 'Sketch', 'Origin', 'Sales', 'Teams']);
