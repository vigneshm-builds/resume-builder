import { toHref } from '../data/model';
import { coloursOf, designById } from './designs';
import { itemFilled, type Item, type Portfolio, type SectionKey } from './model';
import { esc, siteTitle, siteDescription, type Options } from './render';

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
  const link = (href: string, label: string, fragment = 'link', value = label) =>
    fill(fragment, { HREF: esc(href), LABEL: esc(label), VALUE: esc(value), ADDRESS: esc(href.replace(/^(https?:\/\/|mailto:|tel:)/, '')), ICON: hasContactIcons && fragment === 'contact-link' ? icon(href) : '' });
  const contacts: [string, string, string?][] = [];
  const email = /^[^\s@<>"']+@[^\s@<>"']+$/.test(p.email) ? p.email : '';
  if (email) contacts.push([`mailto:${email}`, 'Email me', email]);
  if (p.phone) contacts.push([`tel:${p.phone.replace(/[^\d+]/g, '')}`, p.phone]);
  for (const [value, label] of [[p.linkedin, 'LinkedIn'], [p.github, 'GitHub'], [p.site, 'Website']]) {
    if (value) contacts.push([toHref(value), label]);
  }
  const contactFragment = fragments.has('contact-link') ? 'contact-link' : 'link';
  const contactLink = ([href, label, value]: typeof contacts[number]) => link(href, label, contactFragment, value);
  const links = contacts.map(contactLink).join('');
  const socialLinks = contacts.filter(([href]) => !/^(mailto|tel):/.test(href)).map(contactLink).join('');
  const image = (id: string, data: string, alt: string, fragment: string) => data
    ? fill(fragment, { SRC: esc(picture(id, data)), ALT: esc(alt) })
    : '';
  const item = (section: SectionKey, i: Item, index: number, fragment: string) => {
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
    return fill(fragment, {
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
  const numbered = (n: number) => String(n).padStart(2, '0');
  const bySection = (key: string, section: SectionKey, fallback: string) => {
    const fragment = `${key}-${section}`;
    return fragments.has(fragment) ? fragment : fallback;
  };
  const body = sections.map(({ s, items }, n) => {
    const project = s === 'projects';
    const featuredCount = project && fragments.has('featured-project') ? 3 : 0;
    const itemFragment = project ? 'project' : s === 'skills' && fragments.has('skill') ? 'skill' : bySection('item', s, 'item');
    const markup = fill(project ? 'projects' : s === 'skills' && fragments.has('skills') ? 'skills' : bySection('section', s, 'section'), {
      ID: s, N: numbered(n + 2), TITLE: esc(p.titles[s]), TITLE_FIELD: field(`titles.${s}`, p.titles[s], 'Heading'),
      FEATURED: items.slice(0, featuredCount).map((i, index) => item(s, i, index, 'featured-project')).join(''),
      ITEMS: items.slice(featuredCount).map((i, index) => item(s, i, index + featuredCount, itemFragment)).join(''),
      OTHER_PROJECTS_HIDDEN: items.length > featuredCount ? '' : ' hidden',
      ADD: edit ? `<div data-add="${s}"></div>` : '',
    });
    return { s, markup };
  });
  const title = p.name || 'My portfolio', colours = coloursOf(design, p.colours).set;
  const showAbout = p.about || edit || (p.photo && !hasContactIcons) || fragments.has('nav-about');
  const aboutTitle = p.aboutTitle ?? 'About me';
  const intro = p.intro ?? fragments.get('default-intro')?.trim() ?? '';
  const workLink = p.workLink ?? 'View my work';
  const showProjects = sections.some(({ s }) => s === 'projects');
  const showContact = links || edit || !fragments.get('page')?.includes('{{CONTACT_HIDDEN}}');
  const navSections = [
    ...(showAbout ? [{ id: 'about', label: p.aboutTitle || 'About' }] : []),
    ...sections.map(({ s }) => ({ id: s, label: p.titles[s] })),
    ...(showContact ? [{ id: 'contact', label: 'Contact' }] : []),
  ];
  const navigation = (fragment: string) => navSections.map(({ id, label }, n) =>
    fill(id === 'about' && fragment === 'nav' && fragments.has('nav-about') ? 'nav-about' : fragment, { ID: id, HREF: '#' + id, LABEL: esc(label), N: numbered(n + 1),
      NAV_LABEL: esc(id === 'contact' ? p.closing || label : label),
      NAV_FIELD: field(id === 'contact' ? 'closing' : id === 'about' ? 'aboutTitle' : 'titles.' + id, label, 'Navigation label') })).join('');
  /** Section names a design puts in its side column, listed in its own `side` fragment */
  const side = (fragments.get('side') ?? '').split(/\s+/);
  const column = (inSide: boolean) => body.filter(({ s }) => s !== 'projects' && side.includes(s) === inSide).map(({ markup }) => markup).join('');
  const words = p.name.trim().split(/\s+/).filter(Boolean);
  const initials = [words[0], ...words.slice(1).slice(-1)].map(word => [...(word ?? '')][0] ?? '').join('').toUpperCase();
  return fill('page', {
    TITLE: esc(siteTitle(p)), SUMMARY: esc(siteDescription(p)),
    COLOURS: esc(Object.entries(colours).map(([k, v]) => `--${k}:${v}`).join(';')),
    CSS: esc(root ? `${root}imported/${design.id}/style.css` : 'style.css'),
    NAME: esc(edit ? p.name : title), NAME_FIELD: field('name', title, 'Your name'),
    ACCENT_NAME: edit || words.length < 2 ? esc(title) : esc(words.slice(0, -1).join(' ')) + ' <span>' + esc(words.at(-1)!) + '</span>',
    INITIALS: esc(initials), INITIALS_HIDDEN: initials ? '' : ' hidden', GREETING_HIDDEN: p.name || edit ? '' : ' hidden',
    ROLE: esc(p.role), ROLE_FIELD: !edit && !p.role.trim() ? ' hidden' : field('role', p.role, 'What you do'),
    ROLE_CONTACT_HIDDEN: !edit && !p.role.trim() && !email ? ' hidden' : '',
    INTRO: esc(intro), INTRO_FIELD: field('intro', intro, 'Greeting'),
    ABOUT_TITLE: esc(aboutTitle), ABOUT_TITLE_FIELD: field('aboutTitle', aboutTitle, 'About heading'),
    WORK_LINK: showAbout && showProjects && (workLink || edit) && fragments.has('work-link')
      ? fill('work-link', { LABEL: esc(workLink), FIELD: field('workLink', workLink, 'Project link label') }) : '',
    PROJECTS_HIDDEN: showProjects ? '' : ' hidden',
    ABOUT_EXCERPT: esc(p.about.match(/^.*?[.!?](?:\s|$)/)?.[0].trim() ?? p.about),
    ABOUT: esc(p.about), ABOUT_FIELD: field('about', p.about, 'Two or three lines about you'),
    ABOUT_HIDDEN: showAbout ? '' : ' hidden',
    HERO_HREF: showAbout ? '#about' : showProjects ? '#projects' : '#contact',
    HERO_LABEL: esc(showAbout ? aboutTitle || 'About me' : showProjects ? 'See projects' : 'Get in touch'),
    HERO_LINK_HIDDEN: showAbout || showProjects || showContact ? '' : ' hidden',
    CLOSING: esc(p.closing), CLOSING_FIELD: field('closing', p.closing, 'Contact heading'),
    PHOTO: image('photo', p.photo, p.name ? `Photo of ${p.name}` : 'Portfolio photo', 'photo'),
    SECTIONS: body.map(({ markup }) => markup).join(''),
    PROJECTS: body.find(({ s }) => s === 'projects')?.markup ?? '',
    OTHER_SECTIONS: body.filter(({ s }) => s !== 'projects').map(({ markup }) => markup).join(''),
    SIDE_SECTIONS: column(true), MAIN_SECTIONS: column(false),
    LINKS: links, CONTACT_HIDDEN: showContact ? '' : ' hidden',
    EMAIL: esc(email), EMAIL_HREF: email ? esc(`mailto:${email}`) : '',
    EMAIL_HIDDEN: email ? '' : ' hidden',
    SOCIAL_LINKS: socialLinks, SOCIAL_LINKS_HIDDEN: socialLinks ? '' : ' hidden',
    NAV: navigation('nav'), ALT_NAV: fragments.has('alt-nav') ? navigation('alt-nav') : '',
    CREDIT: esc(`Design by ${design.upstream!.author}${hasContactIcons ? ' · Contact icons by Resume Builder' : ''}`),
  }).replace('</head>', root ? '</head>' : '<link rel="icon" href="icon.svg"></head>');
}
