import { useMemo } from 'react';
import type { Resume } from '../data/model';
import type { Layout } from '../engine/layout';
import { fromResume } from '../score/input';
import { plainTextFromLayout } from '../score/text';
import { ScoreView } from './ScoreView';

export function ScorePanel({ resume, layout }: { resume: Resume; layout?: Layout | null }) {
  const input = useMemo(() => fromResume(resume, layout), [resume, layout]);
  const text = useMemo(() => layout ? plainTextFromLayout(layout) : input.text, [input.text, layout]);
  return <ScoreView input={input} text={text} />;
}
