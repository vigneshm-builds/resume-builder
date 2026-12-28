import { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import type { Resume } from '../data/model';

export const DATA_KEY = PDFName.of('ResumeBuilderData');

export function readResumeData(doc: PDFDocument): Resume | null {
  const stream = doc.catalog.lookup(DATA_KEY);
  if (!(stream instanceof PDFRawStream)) return null;
  return JSON.parse(new TextDecoder().decode(decodePDFRawStream(stream).decode()));
}

/** Read back the data stored by makePdf, or null for any other PDF. */
export async function readPdfData(bytes: Uint8Array): Promise<Resume | null> {
  return readResumeData(await PDFDocument.load(bytes, { updateMetadata: false }));
}
