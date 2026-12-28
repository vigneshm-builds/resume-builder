import { newResume, newWork, type Education, type Resume, type Work } from './model';

const work = (id: string, w: Partial<Work>): Work => ({ ...newWork(), id, ...w });
const edu = (id: string, degree: string, school: string, place: string, start: string, end: string, score: string): Education => ({ id, degree, school, place, start, end, score });
const contact = (name: string, role: string, github = true) => {
  const u = name.split(' ')[0].toLowerCase();
  return { name, role, phone: '+91 90000 00000', email: `${u}@example.com`, linkedin: `linkedin.com/in/${u}`, github: github ? `github.com/${u}` : '', site: '' };
};
const school = (xii: string, x: string, year: number): Education[] => [
  edu('xii', 'Class XII, State Board', 'Example Higher Secondary School', 'Chennai', String(year - 2), String(year), xii),
  edu('x', 'Class X, State Board', 'Example Higher Secondary School', 'Chennai', '', String(year - 2), x),
];

/** Made-up students, used to show what each template looks like */
export const arjun: Resume = {
  ...newResume(), id: 'sample', branch: 'cse', hasInternship: true, basics: contact('Aswin Raj', 'Software Developer'),
  education: [edu('be', 'B.E. Computer Science and Engineering', 'Example College of Engineering', 'Chennai', '2023', '2027', '8.6'), ...school('94', '96', 2023)],
  skills: [
    { id: '1', label: 'Languages', items: ['Java', 'Python', 'JavaScript', 'SQL'] },
    { id: '2', label: 'Frameworks', items: ['React', 'Node.js', 'Flutter'] },
    { id: '3', label: 'Tools', items: ['Git', 'Firebase', 'Docker', 'Postman'] },
  ],
  projects: [
    work('p1', { title: 'Campus Attendance App', tools: 'Flutter, Firebase', link: 'github.com/aswin/attendance', start: '2026-01', end: '2026-04', bullets: ['Built a mobile app that records class attendance through time-limited QR codes', 'Used by 200 students across 3 departments during a one-semester trial', 'Reduced the time taken to mark attendance from 8 minutes to 1 minute per class'] }),
    work('p2', { title: 'Library Search Portal', tools: 'React, Node.js, PostgreSQL', link: 'github.com/aswin/library', start: '2025-08', end: '2025-11', bullets: ['Developed a search portal covering 12,000 books with filters for author and subject', 'Added database indexes that cut average search time from 900 ms to 120 ms'] }),
    work('p3', { title: 'Expense Splitter', tools: 'Java, Spring Boot, MySQL', link: 'github.com/aswin/splitter', start: '2025-03', end: '2025-05', bullets: ['Created a REST API that splits shared expenses and finds the fewest payments needed'] }),
  ],
  experience: [work('i1', { title: 'Web Development Intern', org: 'Example Software Pvt. Ltd.', place: 'Chennai', start: '2026-05', end: '2026-07', bullets: ['Built 6 reusable React components for the customer dashboard', 'Fixed 20 reported interface bugs and documented how to test each fix'] })],
  achievements: ['Won first place among 60 teams at the college hackathon, 2026', 'Solved more than 400 problems on LeetCode'],
  certifications: ['AWS Certified Cloud Practitioner, 2026'],
  positions: ['Technical lead, Coding Club: ran weekly practice sessions for 50 juniors'],
};

const meera: Resume = { ...arjun, basics: contact('Jane Doe', 'Frontend Developer') };

const karthik: Resume = {
  ...arjun, branch: 'ece', basics: contact('Vignesh Kumar', ''),
  education: [edu('be', 'B.E. Electronics and Communication', 'Example College of Engineering', 'Coimbatore', '2023', '2027', '9.1'), ...school('97', '98', 2023)],
  skills: [
    { id: '1', label: 'Programming', items: ['C', 'C++', 'Python', 'MATLAB', 'Verilog'] },
    { id: '2', label: 'Hardware', items: ['STM32', 'ESP32', 'Arduino', 'Raspberry Pi', 'FPGA'] },
    { id: '3', label: 'Tools', items: ['KiCad', 'Vivado', 'LTspice', 'Simulink', 'Git'] },
    { id: '4', label: 'Protocols', items: ['UART', 'SPI', 'I2C', 'CAN', 'MQTT'] },
  ],
  experience: [
    work('i1', { title: 'Embedded Systems Intern', org: 'Example Devices', place: 'Bengaluru', start: '2026-05', end: '2026-07', tools: 'C, STM32, FreeRTOS', bullets: ['Wrote SPI and I2C drivers for 3 sensors used in an industrial monitoring board', 'Reduced standby current from 14 mA to 3 mA by using low-power modes', 'Created a 30-step bench test that the team now follows for each new board'] }),
    work('i2', { title: 'Summer Trainee', org: 'Example Telecom Centre', place: 'Chennai', start: '2025-06', end: '2025-06', bullets: ['Measured signal strength at 25 locations and mapped 4 weak coverage areas'] }),
  ],
  projects: [
    work('p1', { title: 'Smart Irrigation Controller', tools: 'ESP32, MQTT, Python', start: '2026-01', end: '2026-04', bullets: ['Built a controller that waters plants based on soil moisture and the weather forecast', 'Reduced water use by 28% in a 6-week trial on the college farm'] }),
    work('p2', { title: 'FPGA Image Filter', tools: 'Verilog, Vivado', start: '2025-08', end: '2025-12', bullets: ['Implemented a 3x3 edge-detection filter that processes video at 60 frames per second', 'Verified the design against a Python model using 50 test images'] }),
    work('p3', { title: 'Wearable Fall Detector', tools: 'Arduino, MPU6050', start: '2025-02', end: '2025-05', bullets: ['Designed a wrist device that detects falls and sends an SMS alert within 5 seconds', 'Achieved 93% detection accuracy across 150 simulated falls'] }),
    work('p4', { title: 'Line-Following Robot', tools: 'C, PID control', start: '2024-08', end: '2024-11', bullets: ['Tuned a PID controller that completed a 12-metre track in 19 seconds'] }),
  ],
  achievements: ['Winner among 85 teams at a state-level embedded design contest, 2026', 'Second place, inter-college robotics competition, 2025', 'Merit scholarship for academic performance, 2024 and 2025'],
  certifications: ['NPTEL Embedded Systems, Elite, 86%', 'NPTEL Digital Circuits, Elite, 82%'],
  positions: ['President, Electronics Club: led 12 organisers and ran 8 workshops for 300 students', 'Placement coordinator for the ECE department, 2026 – 2027'],
};

const divya: Resume = {
  ...arjun, branch: 'civil', hasInternship: false, basics: contact('Emily Clark', '', false),
  objective: 'Second-year civil engineering student looking for a summer internship in structural design or site engineering.',
  education: [edu('be', 'B.E. Civil Engineering', 'Example College of Engineering', 'Madurai', '2025', '2029', '8.2'), school('91', '', 2025)[0]],
  skills: [{ id: '1', label: 'Software', items: ['AutoCAD', 'STAAD.Pro', 'Excel'] }, { id: '2', label: 'Practical', items: ['Surveying', 'Concrete mix testing'] }],
  projects: [work('p1', { title: 'Model Footbridge', tools: 'AutoCAD, STAAD.Pro', start: '2026-01', end: '2026-03', bullets: ['Designed a 1-metre model footbridge and prepared its AutoCAD drawings', 'Checked the design in STAAD.Pro before building it from balsa wood', 'Carried a 45 kg load in testing, 15 kg more than the target'] })],
  achievements: ['Member of the college volleyball team', 'Volunteer, green campus team: helped plant 150 trees'], certifications: [], positions: [],
};

const rahul: Resume = {
  ...arjun, branch: 'mech', basics: contact('Jake Miller', '', false),
  education: [edu('be', 'B.E. Mechanical Engineering', 'Example College of Engineering', 'Pune', '2023', '2027', '8.4'), edu('xii', 'Class XII, CBSE', 'Example Senior Secondary School', '', '', '2023', '92'), edu('x', 'Class X, CBSE', 'Example Senior Secondary School', '', '', '2021', '95')],
  skills: [{ id: '1', label: 'Design', items: ['SolidWorks', 'AutoCAD', 'CATIA'] }, { id: '2', label: 'Analysis', items: ['ANSYS', 'MATLAB'] }, { id: '3', label: 'Manufacturing', items: ['CNC programming', '3D printing', 'GD&T'] }],
  experience: [work('i1', { title: 'Production Intern', org: 'Example Auto Components Ltd.', place: 'Pune', start: '2026-05', end: '2026-07', bullets: ['Studied 4 machining stations and recorded cycle times over 3 weeks', 'Suggested a tool layout that reduced changeover time from 22 to 15 minutes'] })],
  projects: [
    work('p1', { title: 'Go-Kart Chassis Design', tools: 'SolidWorks, ANSYS', start: '2025-08', end: '2026-02', bullets: ['Designed a tubular steel chassis and tested it for front, side and rear impact in ANSYS', 'Reduced the chassis weight by 12% while keeping a safety factor above 2'] }),
    work('p2', { title: 'Solar Dryer for Farm Produce', tools: 'AutoCAD, Arduino', start: '2025-01', end: '2025-04', bullets: ['Built a low-cost dryer that holds the air between 50 and 60 °C', 'Reduced drying time for chillies from 6 days to 2 days'] }),
  ],
  achievements: ['Second place in a CAD modelling contest with 70 participants, 2025'], certifications: ['Certified SolidWorks Associate (CSWA), 2026'],
  positions: ['Vice-captain, college motorsport team: managed a budget of ₹2.5 lakh'],
};

const ananya: Resume = {
  ...arjun, branch: 'aids', basics: contact('Sarah Lee', 'Data Analyst'),
  education: [edu('be', 'B.Tech Computer Science (Data Science)', 'Example Institute of Technology', 'Hyderabad', '2023', '2027', '8.7'), school('93', '', 2023)[0]],
  skills: [{ id: '1', label: 'Languages', items: ['Python', 'SQL', 'R'] }, { id: '2', label: 'Analysis', items: ['pandas', 'scikit-learn', 'Excel'] }, { id: '3', label: 'Charts', items: ['Power BI', 'Tableau', 'Matplotlib'] }],
  experience: [
    work('i1', { title: 'Data Analyst Intern', org: 'Example Retail', place: 'Hyderabad', start: '2026-01', end: '2026-06', bullets: ['Built a Power BI dashboard that tracks daily sales across 45 stores', 'Automated a weekly stock report in Python, saving the team 6 hours each week'] }),
    work('i2', { title: 'Business Analyst Intern', org: 'Example Logistics', place: 'Remote', start: '2025-05', end: '2025-07', bullets: ['Analysed 80,000 delivery records to find the main causes of late orders', 'Recommended dispatch times that reduced late deliveries by 9% in a pilot city'] }),
    work('i3', { title: 'Research Assistant', org: 'Example College', place: 'Hyderabad', start: '2024-08', end: '2024-12', bullets: ['Cleaned survey data from 1,200 participants and prepared charts for a faculty paper'] }),
  ],
  projects: [work('p1', { title: 'Exam Result Predictor', tools: 'Python, scikit-learn', start: '2025-09', end: '2025-11', bullets: ['Trained a model on 5,000 anonymous records to flag students who may need support', 'Achieved 84% accuracy on the test data'] })],
  achievements: ['Third place among 110 teams in a national data challenge, 2026'], certifications: ['Microsoft Certified: Power BI Data Analyst Associate'],
  positions: ['Analytics lead, Entrepreneurship Cell: supported 5 student startups'],
};

/** The same resume under a name of its own, with every link to match */
const as = (r: Resume, name: string): Resume => {
  const u = name.split(' ')[0].toLowerCase(), swap = (t: string) => t.replace(/(github\.com|linkedin\.com\/in)\/[\w-]+/, `$1/${u}`);
  return { ...r, projects: r.projects.map(p => ({ ...p, link: swap(p.link) })), basics: { ...r.basics, name, email: `${u}@example.com`, linkedin: swap(r.basics.linkedin), github: swap(r.basics.github) } };
};

export const SAMPLES: Record<string, Resume> = {
  classic: arjun, modern: as(meera, 'Jane Doe'), compact: karthik, spacious: divya, campus: rahul, experience: ananya,
  jake: as(arjun, 'Jake Miller'), sourabh: as(meera, 'Vignesh Kumar'), mcdowell: as(ananya, 'Jane Doe'), awesome: as(meera, 'Aswin Raj'), margin: as(karthik, 'Ryan Cooper'),
  engineer: as(arjun, 'Vignesh Kumar'), side: as(rahul, 'Adam Brooks'), banner: as(divya, 'Olivia Reed'), timeline: ananya, ivy: as(rahul, 'Daniel Moore'),
  deedy: arjun, alta: as(meera, 'Jane Doe'), harshibar: as(ananya, 'Emily Clark'), rover: karthik, simple: rahul, blue: as(meera, 'Olivia Reed'),
  rendercv: as(karthik, 'Aswin Raj'), harvard: as(ananya, 'Jane Doe'), ink: as(meera, 'Sarah Lee'), opal: as(rahul, 'Vignesh Kumar'),
  medium: as(rahul, 'Aswin Raj'), basic: karthik, class: as(meera, 'Sarah Lee'), imprecv: as(ananya, 'Jake Miller'), matty: as(arjun, 'Ryan Cooper'),
  orange: as(meera, 'Jane Doe'), chi: as(karthik, 'Daniel Moore'), plush: arjun, moderntypst: as(arjun, 'Vignesh Kumar'), macchiato: as(meera, 'Emily Clark'),
  expressive: as(arjun, 'Jake Miller'), resumeng: as(rahul, 'Aswin Raj'), brilliant: as(ananya, 'Jane Doe'), modernpro: as(ananya, 'Daniel Moore'),
  stackoverflow: { ...as(meera, 'Vignesh Kumar'), objective: 'Computer science student looking for a frontend role after building a library search portal and working on a React dashboard.' },
  even: { ...as(rahul, 'Olivia Reed'), basics: contact('Olivia Reed', 'Mechanical Engineering Student', false) },
  markdowncv: as(karthik, 'Aswin Raj'), lapis: as(meera, 'Sarah Lee'),
  moderncv: as(arjun, 'Jake Miller'), engineeringclassic: as(rahul, 'Vignesh Kumar'), latexrows: as(ananya, 'Jane Doe'),
  latexcolumns: as(karthik, 'Adam Brooks'), sidebarleft: as(meera, 'Vignesh Kumar'), lime: as(karthik, 'Emily Clark'),
};
