import { DESIGNS } from './designs';

export const filters = [
  ['all', 'All'], ['3d', '3D'], ['dark', 'Dark'], ['light', 'Light'], ['simple', 'Simple'],
  ['general', 'Not a programmer'],
] as const;
export type Filter = typeof filters[number][0];

// Choose by layout and content, independently of the light/dark categories.
const general = new Set([
  // Physical settings for architecture, exhibitions and fieldwork.
  'skyline', 'gallery', 'summit',
  // Profiles, qualifications and timelines.
  'al-folio', 'astro-sphere', 'folio-resume', 'hugo-profile', 'vcard', 'stellar', 'strata',
  // Illustrated reports, placements and project galleries.
  'cleanfolio', 'reactfolio', 'simplefolio', 'paradigm-shift', 'forty',
]);

// Keep catalogue order and saved design IDs independent of the featured shelf.
const featured = ['skyline', 'paradigm-shift', 'gallery', 'stellar', 'blocks', 'strata', 'summit', 'forty'];
// A personalised iframe downloads the full template, licences and fonts.
// Keep these as small pictures until the student opens the design.
export const onDemand = new Set(['paradigm-shift', 'stellar', 'strata', 'forty']);
const rank = (id: string) => featured.includes(id) ? featured.indexOf(id) : featured.length;
export const rack = [...DESIGNS].sort((a, b) => rank(a.id) - rank(b.id));

export function matchingDesigns(filter: Filter, search: string) {
  const needle = search.trim().toLocaleLowerCase();
  return rack.filter(design => {
    const matches = filter === 'general' ? general.has(design.id) : filter === 'all' || (design.kind ?? '3d') === filter;
    return matches && design.name.toLocaleLowerCase().includes(needle);
  });
}
