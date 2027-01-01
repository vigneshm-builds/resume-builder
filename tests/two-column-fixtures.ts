import { PDFDocument, PDFName, PDFString, StandardFonts, rgb, type PDFPage } from 'pdf-lib';

export const jobs = [
  { title: 'Lab Assistant', org: 'Example Labs', start: '2024', end: '2025', bullets: ['Recorded sensor readings each hour and wrote a short report for the lab team.'] },
  { title: 'Junior Tester', org: 'Example Works', start: '2023', end: '2024', bullets: ['Checked the controls on six test boards and logged each change before lunch.', 'Updated the record with notes from the second set of checks.'] },
];
export const projects = [
  { title: 'Garden Map', tools: 'Python', start: '2024', end: '2025', bullets: ['Drew a map of each garden bed and checked the labels with the site manager.'] },
  { title: 'Library Search', tools: 'JavaScript', start: '2023', end: '2024', bullets: ['Made a search screen for books and tested the filters with sample records.'] },
];
export const schools = [
  { school: 'Example College', degree: 'B.Sc. Physics', start: '2021', end: '2024', bullets: ['Wrote a report comparing the mass and volume of three samples from the lab.'] },
  { school: 'Example School', degree: 'Class XII', start: '2019', end: '2021', bullets: ['Prepared a set of notes explaining the charts for the school science fair.'] },
];

export const layouts = [
  { name: 'narrow left column', split: 220 },
  { name: 'narrow right column', split: 410 },
  { name: 'even columns', split: 318 },
  { name: 'coloured panel', split: 220, panel: true },
  { name: 'full-width header', split: 318, header: true },
  { name: 'full-width section below the columns', split: 318, footer: true },
  { name: 'two pages with both columns continuing', split: 318, pages: true },
  { name: 'one column with dates at the right', split: 0 },
];

export async function fixture({ split, panel, header, footer, pages }: typeof layouts[number]) {
  const doc = await PDFDocument.create(), face = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([612, 792]);
  const write = (text: string, x: number, y: number, size = 10, heading = false) => page.drawText(text, { x, y, size, font: heading ? bold : face });
  const marks = new Map<PDFPage, ReturnType<typeof doc.context.register>[]>();
  const address = 'https://www.linkedin.com/in/aswin-example';
  const linkedIn = (x: number, y: number) => {
    const text = 'linkedin.com/in/aswin-example';
    write(text, x, y);
    const link = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y - 2, x + face.widthOfTextAtSize(text, 10), y + 10],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of(address) } }));
    marks.set(page, [...(marks.get(page) ?? []), link]);
  };
  if (panel) page.drawRectangle({ x: 26, y: 100, width: split - 38, height: 591, color: rgb(.89, .9, .92) });
  write('Aswin Walker', header ? 236 : 44, 752, 23, true);
  write('aswin@example.com | +1 202 555 0123', header ? 105 : 44, 728);
  linkedIn(header ? 349 : 44, header ? 728 : 712);
  const top = 686;
  const lane = (x: number, right: number, y: number) => ({ x, right, y });
  const left = lane(44, split ? split - 22 : 564, top), right = split ? lane(split, 564, top) : left;
  type Lane = ReturnType<typeof lane>;
  const heading = (col: Lane, text: string) => { write(text, col.x, col.y, 12, true); col.y -= 19; };
  const dot = (col: Lane, text: string) => {
    const max = Math.min(225, col.right - col.x - 16), lines: string[] = [];
    for (const word of text.split(' ')) {
      const line = lines.at(-1), next = line ? line + ' ' + word : word;
      if (line && face.widthOfTextAtSize(next, 10) <= max) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    if (lines.length < 2 || lines.length > 3) throw Error('Expected a bullet to wrap onto two or three lines.');
    // Bullet and text are separate PDF objects, with continuation lines aligned under the words.
    write('•', col.x + 5, col.y);
    for (const line of lines) { write(line, col.x + 15, col.y); col.y -= 13; }
  };
  const headerLine = (col: Lane, title: string, next: string, start: string, end: string) => {
    const dates = `${start} – ${end}`;
    write(title, col.x, col.y, 10, true);
    write(dates, col.right - face.widthOfTextAtSize(dates, 10), col.y);
    col.y -= 14;
    write(next, col.x, col.y);
    col.y -= 14;
  };
  const job = (entry: typeof jobs[number], omitLast = false) => {
    headerLine(left, entry.title, entry.org, entry.start, entry.end);
    for (const text of omitLast ? entry.bullets.slice(0, -1) : entry.bullets) dot(left, text);
    left.y -= 12;
  };
  const project = (entry: typeof projects[number]) => {
    headerLine(right, entry.title, entry.tools, entry.start, entry.end);
    for (const text of entry.bullets) dot(right, text);
    right.y -= 12;
  };
  const education = () => {
    heading(left, 'Education');
    for (const entry of schools) {
      headerLine(left, entry.school, entry.degree, entry.start, entry.end);
      for (const text of entry.bullets) dot(left, text);
      left.y -= 12;
    }
  };
  const skills = () => {
    heading(right, 'Skills');
    write('Languages: Python, Java', right.x, right.y); right.y -= 16;
    write('Tools: Excel, Git', right.x, right.y); right.y -= 16;
  };
  heading(left, 'Experience');
  job(jobs[0]); job(jobs[1], pages);
  if (!pages) education();
  heading(right, 'Projects');
  project(projects[0]);
  if (pages) {
    page = doc.addPage([612, 792]);
    write('Aswin Walker', 44, 752, 18, true);
    write('Page 2 of 2', 490, 752);
    left.y = right.y = 720;
    dot(left, jobs[1].bullets[1]); left.y -= 14;
    education();
  }
  project(projects[1]); skills();
  if (footer) {
    const bottom = lane(44, 564, Math.min(left.y, right.y) - 24);
    heading(bottom, 'Achievements');
    write('Won a team prize for explaining the design of a five-room greenhouse to visitors.', bottom.x, bottom.y);
  }
  for (const [sheet, refs] of marks) sheet.node.set(PDFName.of('Annots'), doc.context.obj(refs));
  return doc.save();
}
