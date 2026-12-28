import type { Layout, Op } from '../engine/layout';

/** Walk the same drawing order used by the PDF, including tables and page breaks. */
export function plainTextFromLayout(layout: Layout): string {
  return layout.pages.map(page => {
    const lines: string[] = [];
    let previous: Extract<Op, { t: 'text' }> | undefined;
    for (const op of page.ops) {
      if (op.t !== 'text') continue;
      if (previous?.y === op.y) {
        const gap = op.x - (previous.x + previous.w);
        lines[lines.length - 1] += (gap > 1 ? ' ' : '') + op.text;
      } else {
        lines.push(op.text);
      }
      previous = op;
    }
    return lines.map(line => line.trimEnd()).join('\n');
  }).join('\n\n');
}
