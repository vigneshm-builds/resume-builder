import { beginText, endText, PDFDocument, PDFHexString, PDFName, setCharacterSpacing, setFontAndSize, setTextMatrix, showText, StandardFonts } from 'pdf-lib';

/** A made-up resume with the single-glyph font, code and scale used for pdfLaTeX dots. */
export async function type3Resume(kind: 'bullets' | 'body' | 'symbols' | 'vertical' = 'bullets') {
  const doc = await PDFDocument.create(), page = doc.addPage([595, 842]), context = doc.context;
  const text = await doc.embedFont(StandardFonts.TimesRoman), bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const print = (line: string, x: number, y: number, heading = false) =>
    page.drawText(line, { x, y, size: heading ? 15 : 10, font: heading ? bold : text });
  const body = kind === 'body';
  const name = body ? 'A' : kind === 'symbols' ? 'plus' : 'dot136';
  const bounds = body ? [5, 0, 44, 64] : [6, 11, 34, 39];
  const proc = body ? '5 0 m 24 64 l 44 0 l 35 0 l 30 18 l 18 18 l 13 0 l h f' :
    kind === 'symbols' ? '6 21 28 8 re 16 11 8 28 re f' : '20 11 m 27.732 11 34 17.268 34 25 c 34 32.732 27.732 39 20 39 c 12.268 39 6 32.732 6 25 c 6 17.268 12.268 11 20 11 c f';
  const font = kind === 'vertical' ? context.obj({
    Type: 'Font', Subtype: 'Type0', BaseFont: 'VerticalTest', Encoding: 'Identity-V',
    DescendantFonts: [context.register(context.obj({
      Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'VerticalTest',
      CIDSystemInfo: { Registry: PDFHexString.fromText('Adobe'), Ordering: PDFHexString.fromText('Identity'), Supplement: 0 },
      DW: 500,
    }))],
  }) : context.obj({
    Type: 'Font', Subtype: 'Type3', FontBBox: bounds, FontMatrix: [0.012, 0, 0, 0.012, 0, 0],
    Encoding: { Type: 'Encoding', Differences: [136, name] },
    CharProcs: { [name]: context.register(context.stream(`48 0 ${bounds.join(' ')} d1\n${proc}`)) },
    FirstChar: 136, LastChar: 136, Widths: [48], Resources: {},
  });
  const mark = page.node.newFontDictionary('Marker', context.register(font)), ordinary = page.node.newFontDictionary('Body', text.ref);
  print('Ira Example', 40, 790, true);
  print('ira@example.com | Portfolio projects', 40, 768);
  print('Projects', 40, 734, true);
  print('Community seed library', 40, 711, true);
  print('Student Design Studio | 2026', 40, 692);
  if (body || kind === 'vertical') {
    page.pushOperators(beginText(), setFontAndSize(mark, 10), setTextMatrix(1, 0, 0, 1, 40, 672),
      showText(PDFHexString.of(body ? '88888888' : '004100420043')), endText());
  } else if (kind === 'symbols') {
    page.pushOperators(beginText(), setFontAndSize(mark, 10), setTextMatrix(1, 0, 0, 1, 206, 692),
      showText(PDFHexString.of('88')), endText());
  } else {
    ['Built a seed tracker for the garden.', 'Counted stock and tested the new labels.', 'Shared notes with the Saturday team.'].forEach((line, i) => {
      // The Type 1 text follows the marker in the same text object. Its x depends on the marker's width.
      page.pushOperators(beginText(), setTextMatrix(1, 0, 0, 1, 47, 672 - i * 14), setFontAndSize(mark, 10),
        setCharacterSpacing(3.24), showText(PDFHexString.of('88')), setCharacterSpacing(0),
        setFontAndSize(ordinary, 10), showText(text.encodeText(line)), endText());
    });
  }
  print('Volunteer at the example garden', 40, 613, true);
  return await doc.save();
}
