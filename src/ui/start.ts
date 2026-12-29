import { newResume } from '../data/model';
import { store } from '../data/store';

/** Opens a new resume, in one template if given */
export function start(template?: string) {
  const r = { ...newResume(), ...(template ? { template, templateChosen: true } : {}) };
  store.save(r);
  location.hash = `#/edit/${r.id}/1`;
}
