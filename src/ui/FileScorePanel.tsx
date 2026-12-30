import { useMemo } from 'react';
import type { Page } from '../pdf/read';
import { fromPage } from '../score/fromPage';
import { ScoreView, type FixAction } from './ScoreView';

export function FileScorePanel({ onFix, page, overflowLines }: { onFix: FixAction; page: Page; overflowLines?: number }) {
  const parsed = useMemo(() => fromPage(page), [page]);
  const input = useMemo(() => ({
    ...parsed,
    reading: { ...parsed.reading, overflowLines: overflowLines ?? parsed.reading.overflowLines },
  }), [parsed, overflowLines]);
  return <ScoreView onFix={onFix} input={input} text={input.text} source="pdf" />;
}
