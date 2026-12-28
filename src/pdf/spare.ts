import type { Spare } from './write';
import { paddedFontkit } from '../engine/pdf';
import { readFontFromWeb, type ReadFont } from '../engine/fonts';

/** Spare fonts from our own files, for letters an uploaded PDF does not have */
export const spareWith = (read: ReadFont): Spare => async (doc, file) => {
  doc.registerFontkit(paddedFontkit);
  return doc.embedFont(await read(file), { subset: true, features: { liga: false, clig: false, kern: false, dlig: false } });
};
export const spare = spareWith(readFontFromWeb);
