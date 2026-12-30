import { uid, type Resume } from './model';

export interface Selection {
  order: number[];
  hidden: number[];
}
export type Choices = Record<string, Selection>;

export function selection(length: number): Selection {
  return { order: Array.from({ length }, (_, i) => i), hidden: [] };
}

export function jobVersion(original: Resume, name: string, advert: string, choices: Choices): Resume {
  const copy = structuredClone(original);
  function choose<T>(key: string, values: T[]) {
    const chosen = choices[key] ?? selection(values.length);
    return chosen.order.filter(i => !chosen.hidden.includes(i)).map(i => values[i]);
  }
  for (const field of ['projects', 'experience'] as const) {
    copy[field] = choose(field, copy[field]).map(w => ({ ...w, bullets: choose(field + w.id, w.bullets) }));
  }
  copy.skills = choose('skills', copy.skills).map(g => ({ ...g, items: choose('skills' + g.id, g.items) }));
  return { ...copy, id: uid(), updatedAt: Date.now(), job: { name: name.trim(), advert: advert.trim() } };
}

// A suggestion only. Preserve the student's order among entries with equal relevance.
export function relevance(text: string, advert: string) {
  const terms = new Set(advert.toLowerCase().match(/[\p{L}\d+#]{2,}/gu));
  const words = new Set(text.toLowerCase().match(/[\p{L}\d+#]{2,}/gu));
  return [...words].filter(w => terms.has(w) && !/^(the|and|to|of|for|with|in|an|on|or|as|at|by|is|it|from|using)$/.test(w)).length;
}
