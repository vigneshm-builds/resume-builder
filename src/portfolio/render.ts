import { toHref } from '../data/model';
import { coloursOf, designById, type Colours } from './designs';
import { itemFilled, type Item, type Portfolio, type SectionKey } from './model';

export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export interface Options {
  /** Where the design files are. Empty in a downloaded website. */ root: string;
  /** Shows empty places to type in, and marks what each piece of text is */ edit?: boolean;
  /** Skip animation scripts for small thumbnails. */ still?: boolean;
  /** Turns a stored picture into an address */ picture?: (id: string, data: string) => string;
}
export const iconSvg = (p: Portfolio, colours: Colours['set']) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${colours.key}"/><text x="16" y="23" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="20" fill="${colours.onkey}">${esc([...p.name][0] ?? '')}</text></svg>`;
export const siteTitle = (p: Portfolio) => [p.name, p.role].filter(Boolean).join(', ') || 'My portfolio';
export const siteDescription = (p: Portfolio) => p.about.trim() || [p.name, p.role, ...p.projects.filter(() => !p.hidden.includes('projects')).map(i => i.title)].filter(Boolean).join(' · ').slice(0, 180) || 'My portfolio';
const mail = (s: string) => /^[^\s@<>"']+@[^\s@<>"']+$/.test(s);

/** The whole page as real HTML, so it can be read without 3D, by search engines and by screen readers */
export function renderSite(p: Portfolio, { root, edit = false, still = false, picture = (_, data) => data }: Options): string {
  const design = designById(p.design), colours = coloursOf(design, p.colours).set;
  /** One piece of text. Left out when empty, unless it can be typed in. */
  const text = (tag: string, path: string, value: string, hint: string, cls = '') => {
    if (!value && !edit) return '';
    const attrs = `${cls ? ` class="${cls}"` : ''}${edit ? ` data-edit="${esc(path)}" data-hint="${esc(hint)}"` : ''}`;
    return `<${tag}${attrs}>${esc(value)}</${tag}>`;
  };
  const image = (id: string, data: string, alt: string, cls: string) => (data ? `<img class="${cls}" src="${esc(picture(id, data))}" alt="${esc(alt)}">` : '');

  const points = (s: SectionKey, i: Item, hint: string) => {
    const list = i.points.map((t, n) => ({ t, n })).filter(x => x.t || edit);
    return list.length ? `<ul class="points">${list.map(({ t, n }) => text('li', `${s}.${i.id}.points.${n}`, t, hint)).join('')}</ul>` : '';
  };
  const go = (s: SectionKey, i: Item) => (i.link ? `<p><a class="go" href="${esc(toHref(i.link))}">See ${esc(i.title || 'it')}</a></p>` : '') + (edit ? text('p', `${s}.${i.id}.link`, i.link, 'Paste a web link for this', 'edit-link') : '');
  const card = (s: SectionKey, i: Item, n: number) => `
      <article class="card" data-spot="${s}" data-index="${n}"${edit ? ` data-item="${s}.${esc(i.id)}"` : ''}>
        ${s === 'projects' ? image(i.id, i.image, i.title ? `Picture of ${i.title}` : 'Project picture', 'shot') : ''}
        ${text('h3', `${s}.${i.id}.title`, i.title, s === 'projects' ? 'Name of the project' : 'Your job title')}
        ${text('p', `${s}.${i.id}.org`, i.org, s === 'projects' ? 'Where or with whom (optional)' : 'Company or place', 'org')}
        ${text('p', `${s}.${i.id}.when`, i.when, 'When', 'when')}
        ${points(s, i, 'What you did')}
        ${text('p', `${s}.${i.id}.tools`, i.tools, 'Tools you used', 'tools')}
        ${go(s, i)}
      </article>`;
  const row = (s: SectionKey, i: Item) => `
        <li${edit ? ` data-item="${s}.${esc(i.id)}"` : ''}>
          ${text(s === 'awards' ? 'p' : 'h3', `${s}.${i.id}.title`, i.title, s === 'skills' ? 'Kind of skill' : s === 'education' ? 'Course' : 'What you achieved')}
          ${s === 'education' ? text('p', `${s}.${i.id}.org`, i.org, 'College or school', 'org') + text('p', `${s}.${i.id}.when`, i.when, 'Years', 'when') : ''}
          ${points(s, i, s === 'skills' ? 'A skill' : 'Marks or CGPA')}
        </li>`;

  const shown = p.order.filter(s => !p.hidden.includes(s)).map(s => ({ s, items: edit ? p[s] : p[s].filter(itemFilled) })).filter(x => x.items.length || edit);
  const section = ({ s, items }: (typeof shown)[number]) => {
    const head = text('h2', `titles.${s}`, p.titles[s], 'Heading');
    const adding = edit ? `<div data-add="${s}"></div>` : '';
    if (s === 'projects' || s === 'experience') return `
    <section id="${s}" class="stops ${s}">
      ${head}
      ${items.map((i, n) => card(s, i, n)).join('')}${adding}
    </section>`;
    return `
    <section id="${s}" class="stops ${s}">
      <div class="card" data-spot="${s}" data-index="0">
        ${head}
        <ul class="rows">${items.map(i => row(s, i)).join('')}
        </ul>${adding}
      </div>
    </section>`;
  };
  const contacts = [
    mail(p.email) ? [`mailto:${p.email}`, 'Email me'] : null,
    p.phone ? [`tel:${p.phone.replace(/[^\d+]/g, '')}`, p.phone] : null,
    p.linkedin ? [toHref(p.linkedin), 'LinkedIn'] : null, p.github ? [toHref(p.github), 'GitHub'] : null, p.site ? [toHref(p.site), 'Website'] : null,
  ].filter((x): x is string[] => !!x);
  const links = contacts.length ? `<ul class="links">${contacts.map(([h, t]) => `<li><a href="${esc(h)}">${esc(t)}</a></li>`).join('')}</ul>` : '';
  const filled = shown.filter(x => x.items.some(itemFilled));
  const title = siteTitle(p);
  const summary = siteDescription(p);
  // What the 3D scene needs to know. It never has to read the page.
  const data = {
    name: p.name, colours, projects: filled.find(x => x.s === 'projects')?.items.map(i => ({ title: i.title, image: i.image ? picture(i.id, i.image) : '' })) ?? [],
    experience: filled.find(x => x.s === 'experience')?.items.map(i => ({ title: i.org || i.title })) ?? [],
    skills: filled.find(x => x.s === 'skills')?.items.map(i => ({ title: i.title, items: i.points.filter(Boolean) })) ?? [],
    education: filled.find(x => x.s === 'education')?.items.map(i => ({ title: i.org || i.title })) ?? [], awards: filled.find(x => x.s === 'awards')?.items.map(i => ({ title: i.title })) ?? [],
  };
  return `<!doctype html>
<html lang="en" class="design-${design.id}" style="${Object.entries(colours).map(([k, v]) => `--${k}:${v}`).join(';')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(summary)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(summary)}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(iconSvg(p, colours))}">
<meta name="theme-color" content="${esc(colours.sky ?? colours.card)}">
${root ? `<link rel="stylesheet" href="${esc(root)}base.css">\n<link rel="stylesheet" href="${esc(root)}designs/${design.id}.css">` : '<link rel="stylesheet" href="style.css">'}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<canvas id="world" aria-hidden="true"></canvas>
<header class="site-top">
  <a class="home" href="#top">${esc(p.name || 'Portfolio')}</a>
  <nav aria-label="Sections"><ul>${filled.map(x => `<li><a href="#${x.s}">${esc(p.titles[x.s])}</a></li>`).join('')}<li><a href="#contact">Contact</a></li></ul></nav>
</header>
<main id="main" tabindex="-1">
    <section id="top" class="hero">
      <div class="intro" data-spot="top" data-index="0">
        ${image('photo', p.photo, p.name ? `Photo of ${p.name}` : 'My photo', 'photo')}
        ${text('h1', 'name', p.name, 'Your name')}
        ${text('p', 'role', p.role, 'What you do, like Mechanical engineer', 'role')}
        ${text('p', 'about', p.about, 'Two or three lines about you', 'about')}
        ${links}
      </div>
    </section>${shown.map(section).join('')}
    <section id="contact" class="stops contact">
      <div class="card" data-spot="contact" data-index="0">
        ${text('h2', 'closing', p.closing, 'Last heading')}
        ${links || (edit ? '<p class="edit-note">Add your email and links under Your links.</p>' : '')}
      </div>
    </section>
</main>
<button type="button" id="still" hidden>Pause motion</button>
<script type="application/json" id="portfolio-data">${json(data)}</script>
${still ? '' : root ? `<script src="${esc(root)}three.js"></script>\n<script src="${esc(root)}kit.js"></script>\n<script src="${esc(root)}scenes/${design.id}.js"></script>` : '<script src="three.js"></script>\n<script src="pictures.js"></script>\n<script src="scene.js"></script>'}
</body>
</html>
`;
}
