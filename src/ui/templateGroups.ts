/** Which roles each template suits, for the buttons above the templates */
export const GROUPS = { any: 'Any branch', tech: 'Engineering', formal: 'Business', design: 'Colourful' };
export type Group = keyof typeof GROUPS;
const MEMBERS: Record<Group, string> = {
  any: 'classic compact spacious campus experience margin side timeline rover rendercv opal medium resumeng even markdowncv',
  tech: 'jake sourabh mcdowell engineer deedy harshibar blue basic class matty chi plush moderntypst expressive stackoverflow engineeringclassic latexcolumns',
  formal: 'banner ivy simple harvard ink imprecv modernpro lapis',
  design: 'modern awesome alta orange macchiato brilliant moderncv latexrows sidebarleft lime',
};
const byId = new Map(Object.entries(MEMBERS).flatMap(([g, ids]) => ids.split(' ').map(id => [id, g as Group] as const)));
export const groupOf = (id: string) => byId.get(id);
