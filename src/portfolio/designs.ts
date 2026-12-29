import { importedDesigns } from 'virtual:portfolio-designs';
import type { SectionKey } from './model';

export interface Colours { id: string; name: string; /** CSS and 3D colours, read by the design's stylesheet and scene */ set: Record<string, string> }
export interface Upstream { repo: string; revision: string; author: string }
export interface LocalFont { file: string; licence: string }
export interface Design { id: string; name: string; about: string; /** Additional local fonts */ fonts: string[]; localFonts?: LocalFont[]; order?: SectionKey[]; colours: Colours[]; upstream?: Upstream; kind?: 'dark' | 'light' | 'simple' }

/** Four colours that stand for the whole set */
export const swatch = ({ set: s }: Colours) => [s.sky, s.key, s.build ?? s.other ?? s.live ?? s.art1 ?? s.second ?? s.tent, s.ink];

export const DESIGNS: Design[] = [
  {
    id: 'skyline', name: 'Skyline', about: 'Every project is a building. The day passes from morning to night as people scroll through the city.',
    fonts: ['big-shoulders'],
    colours: [
      { id: 'coast', name: 'Coast', set: { ink: '#16233a', card: '#ffffff', key: '#cf3219', onkey: '#ffffff', sky: '#a9d3ec', low: '#fbe6cf', build: '#f2efe9', build2: '#e59a7d', ground: '#c9d3cf', tree: '#4f8a6b' } },
      { id: 'brick', name: 'Brick', set: { ink: '#2e1a1c', card: '#fffaf5', key: '#a3262f', onkey: '#ffffff', sky: '#c9d9e4', low: '#ffd9b0', build: '#c96f4f', build2: '#f0d9bd', ground: '#d5c8b8', tree: '#6e8b4e' } },
      { id: 'mint', name: 'Mint', set: { ink: '#12312f', card: '#ffffff', key: '#0f7a6c', onkey: '#ffffff', sky: '#bfe8df', low: '#fff0c9', build: '#ffffff', build2: '#7cc4b6', ground: '#cfe0d6', tree: '#2f7d62' } },
      { id: 'violet', name: 'Violet', set: { ink: '#241a45', card: '#ffffff', key: '#5b36d6', onkey: '#ffffff', sky: '#c4c1f2', low: '#ffd3df', build: '#ece8fb', build2: '#8f7fe0', ground: '#cdc9e4', tree: '#6a6fb8' } },
    ],
  },
  {
    id: 'blocks', name: 'Blocks', about: 'Hundreds of cubes spell your name, then rebuild themselves into each project. Project pictures turn into mosaics.',
    fonts: ['rubik'],
    colours: [
      { id: 'berry', name: 'Berry', set: { ink: '#3a0b22', card: '#ffffff', key: '#c81e4a', onkey: '#ffffff', sky: '#ffc2d1', other: '#ff8a5c', pale: '#fff3ea' } },
      { id: 'sunny', name: 'Sunny', set: { ink: '#1c2350', card: '#ffffff', key: '#2f49d1', onkey: '#ffffff', sky: '#ffd24a', other: '#f2f4ff', pale: '#ff6b4a' } },
      { id: 'leaf', name: 'Leaf', set: { ink: '#0f2f26', card: '#ffffff', key: '#0b7250', onkey: '#ffffff', sky: '#bfe6c8', other: '#f7c548', pale: '#f6fff4' } },
      { id: 'grape', name: 'Grape', set: { ink: '#23124a', card: '#ffffff', key: '#6a35d9', onkey: '#ffffff', sky: '#d5c8ff', other: '#ff7eb3', pale: '#ffffff' } },
    ],
  },
  {
    id: 'circuit', name: 'Circuit', about: 'A signal runs along a circuit board and switches on a chip for each part of your work.',
    fonts: ['saira'],
    colours: [
      { id: 'blue', name: 'Blue board', set: { ink: '#0d1c3f', card: '#ffffff', key: '#c2410c', onkey: '#ffffff', sky: '#1f4bb8', metal: '#d9dee8', print: '#ffffff', live: '#ff9d3c', part: '#161b2b' } },
      { id: 'red', name: 'Red board', set: { ink: '#2b0f14', card: '#ffffff', key: '#a5182c', onkey: '#ffffff', sky: '#b3202f', metal: '#ead9b4', print: '#ffffff', live: '#ffe066', part: '#1d1618' } },
      { id: 'white', name: 'White board', set: { ink: '#1b2430', card: '#ffffff', key: '#0b62c4', onkey: '#ffffff', sky: '#dfe5ea', metal: '#c49a4a', print: '#1b2430', live: '#1e8bff', part: '#22282f' } },
      { id: 'purple', name: 'Purple board', set: { ink: '#21103a', card: '#ffffff', key: '#6d28b8', onkey: '#ffffff', sky: '#54269a', metal: '#e6c776', print: '#ffffff', live: '#5ff0d0', part: '#17111f' } },
    ],
  },
  {
    id: 'gallery', name: 'Gallery', about: 'Your projects hang in a museum. A project without a picture gets a painting made from its name.',
    fonts: ['young-serif'],
    colours: [
      { id: 'prussian', name: 'Prussian', set: { ink: '#17202b', card: '#ffffff', key: '#b23a24', onkey: '#ffffff', sky: '#2c4a68', wall2: '#7d2f36', wall3: '#3c5a4c', wood: '#b98a5a', art1: '#e0a526', art2: '#2e6f95', art3: '#d98a7a', onwall: '#ffffff' } },
      { id: 'plaster', name: 'Plaster', set: { ink: '#22262b', card: '#ffffff', key: '#1f5fa8', onkey: '#ffffff', sky: '#dcdedd', wall2: '#cfd8dc', wall3: '#e2d9d2', wood: '#a98764', art1: '#e2572f', art2: '#f0b429', art3: '#2f7f79', onwall: '#22262b' } },
      { id: 'plum', name: 'Plum', set: { ink: '#2a1626', card: '#ffffff', key: '#8c2f5d', onkey: '#ffffff', sky: '#5a2a4c', wall2: '#2f3c63', wall3: '#7a4030', wood: '#9c6f4d', art1: '#f09a4a', art2: '#5b8dbf', art3: '#e6c9b0', onwall: '#ffffff' } },
    ],
  },
  {
    id: 'summit', name: 'Summit', about: 'A path climbs a mountain. Each part of your work is a stop on the way, and people reach you at the top.',
    fonts: ['barlow-condensed'],
    colours: [
      { id: 'morning', name: 'Morning', set: { ink: '#1d2a35', card: '#ffffff', key: '#c0341d', onkey: '#ffffff', sky: '#7fbbe6', low: '#e4f0f4', grass: '#7fae5e', rock: '#8b8a92', pine: '#2f6b4a', trail: '#dcc298', tent: '#f2b134', dawn: '#ff9e7d' } },
      { id: 'autumn', name: 'Autumn', set: { ink: '#33201a', card: '#ffffff', key: '#8f3d12', onkey: '#ffffff', sky: '#a9c6d8', low: '#f7e6d0', grass: '#c99a45', rock: '#8d7f7a', pine: '#b5552b', trail: '#ecd9b4', tent: '#2f7f86', dawn: '#ff8f63' } },
      { id: 'winter', name: 'Winter', set: { ink: '#182544', card: '#ffffff', key: '#2450b8', onkey: '#ffffff', sky: '#9fb9e8', low: '#eef2fb', grass: '#d5e0ec', rock: '#7c86a3', pine: '#3d6478', trail: '#b8c6da', tent: '#e8593b', dawn: '#f7a8c4' } },
    ],
  },
  {
    id: 'desk', name: 'Desk', about: 'A room at night. Projects are on the screens, every skill is a book on the shelf, and the lamp really switches off.',
    fonts: ['gabarito'],
    colours: [
      { id: 'teal', name: 'Teal room', set: { ink: '#152a33', card: '#ffffff', key: '#c43d20', onkey: '#ffffff', sky: '#2f7f86', second: '#f2b63c', wood: '#c08a5a', rug: '#e58a6b' } },
      { id: 'indigo', name: 'Indigo room', set: { ink: '#1b1c46', card: '#ffffff', key: '#c2255c', onkey: '#ffffff', sky: '#4a4fa8', second: '#3fb8a9', wood: '#a8754f', rug: '#8f86e0' } },
      { id: 'clay', name: 'Clay room', set: { ink: '#33201d', card: '#ffffff', key: '#1f6f63', onkey: '#ffffff', sky: '#c8694f', second: '#f0c25a', wood: '#8f5f42', rug: '#f0d8c0' } },
    ],
  },
  ...importedDesigns,
];
export const previewPath = (design: Design) => design.upstream ? `imported/${design.id}/preview.webp` : `previews/${design.id}.webp`;
export const localFontPaths = (design: Design) => (design.localFonts ?? []).flatMap(font => [font.file, font.licence]);
export const licencePage = 'portfolio/licences.html';
export const designById = (id: string): Design => DESIGNS.find(d => d.id === id) ?? DESIGNS[0];
export const coloursOf = (d: Design, id: string): Colours => d.colours.find(c => c.id === id) ?? d.colours[0];
