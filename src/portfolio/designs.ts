export interface Colours { id: string; name: string; /** CSS and 3D colours, read by the design's stylesheet and scene */ set: Record<string, string> }
export interface Design { id: string; name: string; about: string; /** Besides Figtree, which every design uses */ fonts: string[]; colours: Colours[] }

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
];
export const designById = (id: string): Design => DESIGNS.find(d => d.id === id) ?? DESIGNS[0];
export const coloursOf = (d: Design, id: string): Colours => d.colours.find(c => c.id === id) ?? d.colours[0];
