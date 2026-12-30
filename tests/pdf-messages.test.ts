import { expect, it } from 'vitest';
import { loadDocument } from '../src/pdf/read';
import { pdfProblem } from '../src/ui/Upload';

it('gives different next steps for a damaged PDF and another kind of file', async () => {
  for (const [body, reason] of [['%PDF-1.7 broken', 'damaged'], ['hello', 'not a PDF']]) {
    const message = await loadDocument(new TextEncoder().encode(body)).then(() => '', pdfProblem);
    expect(message).toContain(reason);
  }
});
