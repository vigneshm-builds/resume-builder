import { SAMPLES } from '../data/samples';

/** The made-up student each template is shown with */
export const sampleOf = (id: string) => ({ ...SAMPLES[id], id: `s-${id}` });
