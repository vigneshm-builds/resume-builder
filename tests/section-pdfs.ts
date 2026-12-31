import { PDFDocument, PDFHexString, StandardFonts, rgb } from 'pdf-lib';

const styles = [
  { face: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, size: 10, gap: 13, headingSize: 11, caps: true, rule: false },
  { face: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold, size: 11, gap: 15, headingSize: 12, caps: false, rule: false },
  { face: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold, size: 10, gap: 11, headingSize: 10, caps: true, rule: true },
  { face: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, size: 10, gap: 14, headingSize: 12, caps: false, rule: true },
];

/** Fictional content. Four sets of font, spacing and rule choices model common export styles. */
export type SectionCase = [course: string, work: string, project: string, last: string, job: string, workSample: string];
export const early: SectionCase[] = [
  ['Mechanical Engineering', 'Experiences', 'Projects / Open-Source', 'References', 'Workshop Assistant', 'Bench Test Fixture'],
  ['Civil Engineering', 'Work History', 'Academic Projects', 'Declaration', 'Site Survey Assistant', 'Rainwater Survey'],
  ['Computer Science', 'Professional Experience', 'Project Work', 'Certifications and Courses', 'Software Intern', 'Book Catalogue'],
  ['Electrical Engineering', 'Internships', 'Projects & Research', 'Personal Details', 'Lab Assistant', 'Relay Board'],
  ['Chemistry', 'Industrial Training', 'Research and Projects', 'Publications', 'Quality Assistant', 'Water Test Log'],
  ['Nursing', 'Clinical Postings', 'Academic Projects', 'Extra-curricular Activities', 'Placement Student', 'Handwashing Survey'],
  ['Education', 'Teaching Practice', 'Projects | Academic Projects', 'Positions of Responsibility', 'Classroom Assistant', 'Reading Games'],
  ['Law', 'Moot Courts', 'Projects / Research', 'References', 'Moot Team Member', 'Case Index'],
  ['Economics', 'Experience & Internships', 'Academic Projects', 'Training and Certifications', 'Data Assistant', 'Bus Fare Survey'],
  ['History', 'Work Experience | Internships', 'Projects and Publications', 'Activities', 'Archive Assistant', 'Map Catalogue'],
  ['Commerce', 'Employment History', 'Projects', 'Achievements', 'Accounts Trainee', 'Receipts Workbook'],
  ['Business', 'Relevant Experience', 'Projects & Open Source', 'Courses', 'Office Assistant', 'Meeting Planner'],
  ['Biology', 'Research Experience', 'Projects', 'References', 'Field Assistant', 'Pond Species List'],
  ['Physics', 'Professional Experiences', 'Academic Projects', 'Personal Details', 'Observatory Assistant', 'Light Meter'],
  ['Pharmacy', 'Practical Training', 'Projects / Open Source', 'Certifications', 'Dispensary Trainee', 'Stock Register'],
  ['Design', 'Internship Experience', 'Selected Projects', 'Awards', 'Studio Assistant', 'Type Specimen'],
  ['Psychology', 'Field Placements', 'Research Projects', 'Publications', 'Peer Support Volunteer', 'Study Habits Survey'],
  ['Mathematics', 'Experience', 'Projects and Research', 'References', 'Maths Tutor', 'Graph Colouring Tool'],
  ['Architecture', 'Professional Practice', 'Projects / Coursework', 'Declaration', 'Drawing Assistant', 'Library Plan'],
  ['Social Work', 'Field Work', 'Academic Projects', 'Extracurricular Activities', 'Community Volunteer', 'Food Pantry List'],
];

/** Added after the heading rules were written. Titles with heading words test false positives. */
export const late: SectionCase[] = [
  ['Dentistry', 'Clinical Rotations', 'Research Projects', 'Licences', 'Dental Clinic Assistant', 'Patient Follow-up Log'],
  ['Geography', 'Field Work & Internships', 'Selected Projects', 'Personal Details', 'Map Room Assistant', 'River Map Project'],
  ['Electronics', 'Apprenticeships', 'Technical Projects / Open-Source Contributions', 'Certificates', 'Electronics Trainee', 'Volunteer Radio Project'],
  ['Public Health', 'Practical Training', 'Projects | Research', 'Publications', 'Health Survey Assistant', 'Field Work Map'],
  ['English', 'Teaching Experience', 'Independent Projects', 'Interests', 'Teaching Intern', 'Volunteer Reading Group'],
  ['Media Studies', 'Relevant Experiences', 'Course Projects', 'Awards & Honours', 'Media Assistant', 'Awards Night Poster'],
  ['Political Science', 'Volunteer Work', 'Capstone Projects', 'Additional Information', 'Elections Volunteer', 'Leadership Survey Project'],
  ['Microbiology', 'Work History / Industrial Training', 'Research & Projects', 'Declaration', 'Laboratory Trainee', 'Training Guide Revision'],
  ['Computer Applications', 'Employment', 'Academic Projects | Publications', 'Courses and Certificates', 'Help Desk Intern', 'Internship Portal'],
  ['Hospitality', 'Professional Practice', 'Personal Projects', 'Co-curricular Activities', 'Reception Trainee', 'College Open Day'],
];

export async function fictionalPdf(spec: SectionCase, index: number, role = '') {
  const [course, work, project, last, job, workSample] = spec;
  const style = styles[index % styles.length], doc = await PDFDocument.create(), page = doc.addPage([595, 842]);
  const body = await doc.embedFont(style.face), bold = await doc.embedFont(style.bold);
  let y = 790;
  const line = (text: string, font = body, size = style.size, x = 42) => page.drawText(text, { x, y, font, size });
  const next = (text: string, font = body, x = 42) => { y -= style.gap; line(text, font, style.size, x); };
  const heading = (text: string, tight = false) => {
    y -= tight ? style.gap : style.gap + 4;
    line(style.caps ? text.toUpperCase() : text, bold, style.headingSize);
    if (style.rule) page.drawLine({ start: { x: 42, y: y - 3 }, end: { x: 540, y: y - 3 }, thickness: 0.5, color: rgb(0.3, 0.3, 0.3) });
  };
  const entry = (title: string, date: string, detail: string) => {
    next(title, bold);
    line(date, body, style.size, 460);
    next('• ' + detail, body, 48);
  };
  line(index % 2 ? 'Jane Miller' : 'Aswin', bold, 19);
  if (role) next(role);
  next('student@example.com');
  y -= style.gap;
  const linked = (text: string, x: number, url: string) => {
    // Draw the icon separately from its label, as some exporters do.
    page.drawCircle({ x: x + 6, y: y + 9, size: 1, color: rgb(0.3, 0.3, 0.3) });
    line(text, body, style.size, x);
    const annotation = doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y - 2, x + body.widthOfTextAtSize(text, style.size), y + 11],
      Border: [0, 0, 0], A: { S: 'URI', URI: PDFHexString.fromText(url) } });
    page.node.addAnnot(doc.context.register(annotation));
  };
  // The printed spaces between the separate links are narrower than a normal glyph gap.
  linked('LinkedIn', 42, 'https://www.linkedin.com/in/fictional-student');
  linked('GitHub', 42.5 + body.widthOfTextAtSize('LinkedIn', style.size), 'https://github.com/fictional-student');
  heading('Education');
  next('B.A. ' + course, bold);
  next('Example College');
  next('2022 - 2026');
  heading(work, index % 2 === 0);
  entry(job, 'Jun 2025', 'Prepared a checklist in Excel for the team.');
  heading(project);
  entry(workSample, 'Jan 2026', 'Recorded observations in Microsoft Word.');
  heading(last);
  next('Details available on request.');
  return doc.save();
}
