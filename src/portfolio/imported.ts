import { toHref } from '../data/model';
import { coloursOf, designById } from './designs';
import { itemFilled, type Item, type Portfolio, type SectionKey } from './model';
import { esc, type Options } from './render';

const parts = new Map<string, Map<string, string>>();
// Contact icons drawn for Resume Builder. They use no external assets.
const icon = (href: string) => {
  const path = href.startsWith('mailto:') ? 'M2 4h16v12H2zM2 5l8 6 8-6'
    : href.startsWith('tel:') ? 'M6 2H3v3a13 13 0 0 0 12 12h3v-3l-4-2-2 2a10 10 0 0 1-6-6l2-2z'
    : 'M8 12l4-4m-2-2 2-2a3 3 0 0 1 4 4l-2 2m-4 4-2 2a3 3 0 0 1-4-4l2-2';
  return `<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
};

/** Fill the small HTML fragments copied from a licensed design. Only our data enters the slots. */
export function renderImported(p: Portfolio, source: string, { root, edit = false, picture = (_, data) => data }: Options): string {
  const design = designById(p.design);
  let fragments = parts.get(source);
  if (!fragments) {
    fragments = new Map([...source.matchAll(/<template id="([\w-]+)">([\s\S]*?)<\/template>/g)].map(([, id, markup]) => [id, markup]));
    parts.set(source, fragments);
  }
  const hasContactIcons = fragments.get('contact-link')?.includes('{{ICON}}');
  const fill = (id: string, slots: Record<string, string> = {}) => {
    const markup = fragments.get(id);
    if (!markup) throw new Error(`Missing portfolio fragment ${id}`);
    return markup.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
      if (!Object.hasOwn(slots, key)) throw new Error(`Unknown slot "${key}" in portfolio fragment "${id}".`);
      return slots[key];
    });
  };
  const field = (path: string, value: string, hint: string) => edit
    ? ` data-edit="${esc(path)}" data-hint="${esc(hint)}"`
    : value ? '' : ' hidden';
  const nav = (href: string, value: string) => fill('nav', { HREF: esc(href), LABEL: esc(value) });
  const link = (href: string, label: string, fragment = 'link') =>
    fill(fragment, { HREF: esc(href), LABEL: esc(label), ICON: hasContactIcons && fragment === 'contact-link' ? icon(href) : '' });
  const contacts: [string, string][] = [];
  if (/^[^\s@<>"']+@[^\s@<>"']+$/.test(p.email)) contacts.push([`mailto:${p.email}`, 'Email me']);
  if (p.phone) contacts.push([`tel:${p.phone.replace(/[^\d+]/g, '')}`, p.phone]);
  for (const [value, label] of [[p.linkedin, 'LinkedIn'], [p.github, 'GitHub'], [p.site, 'Website']]) {
    if (value) contacts.push([toHref(value), label]);
  }
  const links = contacts.map(([href, label]) => link(href, label, fragments.has('contact-link') ? 'contact-link' : 'link')).join('');
  const image = (id: string, data: string, alt: string, fragment: string) => data
    ? fill(fragment, { SRC: esc(picture(id, data)), ALT: esc(alt) })
    : '';
  const item = (section: SectionKey, i: Item, index: number) => {
    const path = `${section}.${i.id}`, values = { title: i.title, org: i.org, when: i.when, tools: i.tools, link: i.link };
    const hints = { title: 'Title', org: 'Company or place', when: 'When', tools: 'Tools you used', link: 'Paste a web link for this' };
    const text: Record<string, string> = {};
    const work = section === 'projects' || section === 'experience';
    for (const k of Object.keys(values) as (keyof typeof values)[]) {
      text[k.toUpperCase()] = esc(values[k]);
      const optional = k === 'tools' || k === 'link';
      text[`${k.toUpperCase()}_FIELD`] = (optional && !work) || (k === 'link' && !edit) ? ' hidden' : field(`${path}.${k}`, values[k], hints[k]);
    }
    const point = section === 'skills' && fragments.has('skill-point') ? 'skill-point' : 'point';
    const points = i.points.map((value, n) => edit || value ? fill(point, {
      VALUE: esc(value), FIELD: field(`${path}.points.${n}`, value, section === 'skills' ? 'A skill' : 'What you did'),
    }) : '').join('');
    const tools = work && !edit && fragments.has('tool')
      ? i.tools.split(/[,;|]/).map(tool => tool.trim()).filter(Boolean).map(tool => fill('tool', { VALUE: esc(tool) })).join('')
      : '';
    const project = section === 'projects';
    const projectImage = project ? image(i.id, i.image, i.title || 'Project picture', 'project-photo') : '';
    const projectPanel = project && !projectImage && i.title && fragments.has('project-panel')
      ? fill('project-panel', { TITLE: esc(i.title) }) : '';
    return fill(project ? 'project' : section === 'skills' && fragments.has('skill') ? 'skill' : 'item', {
      ...text, ITEM: edit ? ` data-item="${esc(path)}"` : '', N: String(index + 1).padStart(2, '0'),
      POINTS: points, POINTS_HIDDEN: points ? '' : ' hidden', SKILL_POINTS: point === 'skill-point' ? ' skill-chips' : '',
      TOOLS_CHIPS: tools, TOOLS_CHIPS_HIDDEN: tools ? '' : ' hidden',
      TOOLS_EDITOR: work && edit ? text.TOOLS_FIELD : ' hidden', TOOLS_EDIT_VALUE: edit ? text.TOOLS : '',
      PICTURE: projectImage || projectPanel,
      GO: work && i.link ? link(toHref(i.link), project ? 'View project' : 'Open link', project && fragments.has('project-link') ? 'project-link' : 'link') : '',
    });
  };
  const sections = p.order.filter(s => !p.hidden.includes(s)).flatMap(s => {
    const items = edit ? p[s] : p[s].filter(itemFilled);
    return items.length || edit ? [{ s, items }] : [];
  });
  const body = sections.map(({ s, items }, n) => fill(s === 'projects' ? 'projects' : s === 'skills' && fragments.has('skills') ? 'skills' : 'section', {
    ID: s, N: String(n + 2).padStart(2, '0'), TITLE: esc(p.titles[s]), TITLE_FIELD: field(`titles.${s}`, p.titles[s], 'Heading'),
    ITEMS: items.map((i, index) => item(s, i, index)).join(''),
    ADD: edit ? `<div data-add="${s}"></div>` : '',
  })).join('');
  const title = p.name || 'My portfolio', colours = coloursOf(design, p.colours).set;
  const showAbout = p.about || edit || (p.photo && !hasContactIcons);
  const showProjects = sections.some(({ s }) => s === 'projects');
  return fill('page', {
    TITLE: esc(title), SUMMARY: esc(p.about || title),
    COLOURS: esc(Object.entries(colours).map(([k, v]) => `--${k}:${v}`).join(';')),
    CSS: esc(root ? `${root}imported/${design.id}/style.css` : 'style.css'),
    NAME: esc(edit ? p.name : title), NAME_FIELD: field('name', title, 'Your name'),
    ROLE: esc(p.role), ROLE_FIELD: field('role', p.role, 'What you do'),
    ABOUT: esc(p.about), ABOUT_FIELD: field('about', p.about, 'Two or three lines about you'),
    ABOUT_HIDDEN: showAbout ? '' : ' hidden',
    HERO_HREF: showAbout ? '#about' : showProjects ? '#projects' : '#contact',
    HERO_LABEL: showAbout ? 'About me' : showProjects ? 'See projects' : 'Get in touch',
    CLOSING: esc(p.closing), CLOSING_FIELD: field('closing', p.closing, 'Contact heading'),
    PHOTO: image('photo', p.photo, p.name ? `Photo of ${p.name}` : 'Portfolio photo', 'photo'),
    SECTIONS: body, LINKS: links,
    NAV: [showAbout ? nav('#about', 'About') : '', ...sections.map(({ s }) => nav(`#${s}`, p.titles[s])), nav('#contact', 'Contact')].join(''),
    CREDIT: esc(`Design by ${design.upstream!.author}${hasContactIcons ? ' · Contact icons by Resume Builder' : ''}`),
  });
}
