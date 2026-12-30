import { branchById } from './branches';
import { EXTRA_KINDS, PROJECT_KINDS, WORK_KINDS, type ExtraKind, type Kind } from './prompts';

/** Faint examples in empty boxes, matched to the course. Never printed unless the student types them. */
interface Local { dept: string; exam: string; contest: string; paper: string; club: string; made: [string, string]; checked: [string, string]; learned: [string, string] }
const l = (dept: string, exam: string, contest: string, paper: string, club: string, made: [string, string], checked: [string, string], learned: [string, string]): Local => ({ dept: `the ${dept} department`, exam, contest, paper, club, made, checked, learned });

const LOCAL: Record<string, Local> = {
  cse: l('Computer Science', 'GATE', 'Smart India Hackathon', 'Faster Search for Student Records', 'Coding Club', ['daily sales dashboard', 'the sales team'], ['login and payment pages', 'broken links'], ['the release process', 'follow how code reaches users']),
  aids: l('AI and Data Science', 'GATE', 'a Kaggle student contest', 'Predicting Bus Delays from Past Trips', 'Data Science Club', ['customer churn report', 'the marketing team'], ['labels on 2,000 images', 'incorrect tags'], ['the data pipeline', 'follow how raw data is cleaned']),
  cyber: l('Cyber Security', 'GATE', 'a college capture the flag contest', 'Spotting Phishing Emails', 'Cyber Security Club', ['alert summary tool', 'the security team'], ['the company website', 'accessibility issues'], ['the incident response process', 'see how alerts are handled']),
  ece: l('Electronics', 'GATE', 'Smart India Hackathon', 'Low-Cost Soil Sensor', 'IEEE Student Branch', ['sensor test board', 'the hardware team'], ['circuit boards on 2 lines', 'soldering faults'], ['the board assembly line', 'follow each test stage']),
  eee: l('Electrical', 'GATE', 'a state energy-saving contest', 'Power Loss in Campus Lighting', 'Energy Club', ['motor control panel', 'the maintenance team'], ['transformer oil samples', 'moisture'], ['a 110 kV substation', 'understand protection relays']),
  instr: l('Instrumentation', 'GATE', 'a national robotics contest', 'Line Following with Two Sensors', 'Robotics Club', ['temperature logging unit', 'the process team'], ['pressure gauges', 'reading errors'], ['the plant control room', 'understand control loops']),
  mech: l('Mechanical', 'GATE', 'a national go-kart contest', 'Heat Loss in Small Radiators', 'SAE Club', ['drilling fixture', 'the machine shop'], ['machined parts on 2 lines', 'surface defects'], ['the engine assembly line', 'understand each station']),
  auto: l('Automobile', 'GATE', 'a national go-kart contest', 'Drag on a Small Car Body', 'SAE Club', ['brake test fixture', 'the service team'], ['brake pads', 'uneven wear'], ['the engine overhaul process', 'understand each stage']),
  civil: l('Civil', 'GATE', 'a model bridge contest', 'Fly Ash in Paving Blocks', 'Civil Engineering Association', ['bar bending schedule', 'the site engineer'], ['concrete cubes', 'their strength'], ['the piling work', 'understand soil reports']),
  arch: l('Architecture', 'GATE', 'a NASA India student contest', 'Shade in Old Street Markets', 'Design Club', ['3D model of a clinic', 'the client meeting'], ['working drawings', 'missing dimensions'], ['the approval process', 'understand building rules']),
  chem: l('Chemical', 'GATE', 'a state poster contest', 'Cleaning Dye Water with Husk', 'Chemical Engineering Association', ['daily flow sheet', 'the shift engineer'], ['cooling water samples', 'pH and hardness'], ['the distillation unit', 'understand its controls']),
  bio: l('Biotechnology', 'GATE', 'a national poster contest', 'Plant Extracts Against Mould', 'Biotech Club', ['sample tracking sheet', 'the lab team'], ['culture plates', 'contamination'], ['the PCR lab', 'understand each step of a test']),
  agri: l('Agriculture', 'ICAR JRF', 'a state agri quiz', 'Drip Watering for Tomato', 'Farm Club', ['crop calendar', '20 local farmers'], ['seed samples', 'germination'], ['the food packing unit', 'understand grading']),
  bca: l('Computer Applications', 'NIMCET', 'a college hackathon', 'A Simple Library Search', 'Coding Club', ['staff leave form', 'the HR team'], ['login and billing pages', 'broken links'], ['the support desk process', 'follow how issues are closed']),
  science: l('Science', 'IIT JAM', 'a state science quiz', 'Patterns in Local Rainfall', 'Science Club', ['lab record sheet', 'the research team'], ['water samples', 'dissolved salts'], ['the testing lab', 'understand its instruments']),
  commerce: l('Commerce', 'CA Foundation', 'a commerce quiz', 'UPI Use in Small Shops', 'Commerce Association', ['expense tracker', 'the accounts team'], ['purchase bills', 'missing GST details'], ['the audit process', 'understand vouching']),
  bba: l('Management', 'CAT', 'a business plan contest', 'Why Students Switch Brands', 'Management Club', ['sales tracker', 'the area manager'], ['stock at 6 shops', 'missing items'], ['the supply process', 'understand how orders move']),
  mba: l('Management', 'UGC NET', 'a national case study contest', 'Staff Turnover in Small Firms', 'Marketing Club', ['lead tracker', 'the sales head'], ['dealer records', 'late payments'], ['the hiring process', 'understand how people are chosen']),
  arts: l('Humanities', 'UGC NET', 'a state essay contest', 'Folk Songs of One District', 'Literary Club', ['reading list', 'a community library'], ['interview notes', 'missing details'], ['the work of an NGO', 'understand how it reaches villages']),
  media: l('Media', 'UGC NET', 'a student short film contest', 'How Students Read News', 'Film Club', ['set of 12 reels', 'a local brand'], ['edited videos', 'sound and caption errors'], ['the newsroom', 'understand how a story is approved']),
  design: l('Design', 'CEED', 'a national poster contest', 'Reuse of Waste Fabric', 'Design Club', ['festive catalogue', 'a clothing brand'], ['sample garments', 'stitching faults'], ['the print unit', 'understand colour matching']),
  pharm: l('Pharmacy', 'GPAT', 'a national pharmacy quiz', 'Herbal Gel for Minor Burns', 'Pharmacy Association', ['stock expiry list', 'the store manager'], ['tablet batches', 'weight and hardness'], ['the tablet coating line', 'understand quality checks']),
  health: l('Nursing', 'NORCET', 'a health awareness contest', 'Hand Washing in One Ward', 'Red Cross Unit', ['patient diet chart', 'the nurse in charge'], ['emergency trolleys', 'missing items'], ['the intensive care unit', 'understand patient monitoring']),
  law: l('Law', 'AIBE', 'a national moot court contest', 'Tenant Rights in Small Towns', 'Moot Court Society', ['case summary file', 'the senior advocate'], ['rent agreements', 'missing clauses'], ['district court hearings', 'understand civil procedure']),
  edu: l('Education', 'CTET', 'a teaching aid contest', 'Stories for Early Readers', 'Reading Club', ['set of flash cards', 'Class III'], ['unit test papers', 'common mistakes'], ['a senior teacher’s classes', 'understand classroom control']),
  hotel: l('Hotel Management', 'NCHM JEE', 'a student cooking contest', 'Food Waste in a Buffet', 'Hospitality Club', ['banquet checklist', 'the events team'], ['guest rooms', 'missing supplies'], ['the front office', 'understand check-in']),
  other: l('college', 'UGC NET', 'an inter-college quiz', 'How Students Spend Weekends', 'Cultural Club', ['daily task tracker', 'the office team'], ['customer records', 'missing details'], ['the work of each team', 'understand how the office runs']),
};
LOCAL.other.dept = 'the class';
const local = (branch: string) => LOCAL[branchById(branch).id];

/** Internship kinds with examples from the student's own field */
export const workKinds = (branch: string): Kind[] => WORK_KINDS.map(k => {
  const b = branchById(branch);
  if (k.id === 'fixed') {
    const [what, who] = local(b.id).made;
    return { ...k, what: [k.what[0], what], purpose: ['Who benefited?', who, 'for'], part: 'the final review' };
  }
  if (k.id === 'reports') {
    const [, who] = local(b.id).made;
    return { ...k, what: [k.what[0], 'progress notes'], purpose: [k.purpose[0], who, 'for'], part: 'the summary' };
  }
  if (k.id === 'made') {
    const [what, who] = local(b.id).made;
    return { ...k, action: 'Created', what: [k.what[0], what], purpose: ['Who was it for?', who, 'for'], part: 'the first draft' };
  }
  if (k.id === 'checked') {
    const [what, why] = local(b.id).checked;
    return { ...k, action: 'Checked', what: [k.what[0], what], purpose: [k.purpose[0], why, 'for'], part: 'the checklist' };
  }
  if (k.id === 'learned') {
    const [what, why] = local(b.id).learned;
    return { ...k, what: [k.what[0], what], purpose: ['What did you want to understand?', why, 'to'] };
  }
  if (k.id === 'site' && !['civil', 'arch'].includes(b.id)) {
    return { ...k, action: 'Studied', what: ['What did you observe?', local(b.id).learned[0]], purpose: ['Why?', local(b.id).learned[1], 'to'] };
  }
  return k;
});

const technicalOnly = new Set(['coding']);
export const extraKinds = (branch: string, section: ExtraKind['section']): ExtraKind[] => {
  const b = branchById(branch), x = local(branch), cert = b.certs.find(c => !/qualified/i.test(c)) ?? 'Basic Computer Course', swap: Record<string, string> = {
    'rank.where': x.dept, 'exam.exam': x.exam, 'contest.event': x.contest, 'paper.title': x.paper, 'role.club': x.club,
    'cert.name': cert, 'cert.by': /NPTEL/.test(cert) ? 'IIT Madras' : 'the training institute', 'cert.score': 'Grade A',
  };
  return EXTRA_KINDS.filter(k => k.section === section && (b.technical || !technicalOnly.has(k.id)))
    .map(k => ({ ...k, fields: k.fields.map(([key, label, ex]) => [key, label, swap[`${k.id}.${key}`] ?? ex]) }));
};

const titled = (s: string) => s.replace(/(^|\s)(?!(?:of|on|for|in|and|at|to|the|a)\s)\p{Ll}/gu, c => c.toUpperCase());
const DESK_STUDY = new Set(['commerce', 'bba', 'mba', 'arts', 'media', 'design', 'law', 'edu', 'hotel', 'other']);
/** Project kinds; subjects without a laboratory get a study they could really do */
export const projectKinds = (branch: string): Kind[] => PROJECT_KINDS.map(k => (k.id === 'research' && DESK_STUDY.has(branchById(branch).id)
  ? { ...k, what: [k.what[0], 'cost of living near the campus'], purpose: [k.purpose[0], 'plan a student budget', 'to'], part: 'the price list', results: [['found', 'rent takes half the budget'], ['handled', 'prices from 40 shops'], ['presented', 'the class and 2 teachers']] } : k));
export const projectName = (kind: string | undefined, branch: string) => (kind === 'research' || kind === 'lab' ? local(branch).paper : titled((PROJECT_KINDS.find(k => k.id === kind) ?? PROJECT_KINDS[0]).what[1]));
export const degreeExample = (branch: string) => branchById(branch).degrees[0] ?? 'B.A. Economics';
export const roleExample = (branch: string) => branchById(branch).roles[0] ?? 'Office Assistant';
export const objectiveExample = (branch: string) => {
  const d = branchById(branch).degrees[0], role = roleExample(branch);
  return `Final-year ${d ? `${d} ` : ''}student looking for a first job as ${/^[aeiou]/i.test(role) ? 'an' : 'a'} ${role}.`;
};
