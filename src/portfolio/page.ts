import { useEffect, useMemo, useState } from 'react';
import { designById, localFontPaths, type Design } from './designs';
import type { Portfolio } from './model';
import { renderSite } from './render';

export const root = () => new URL('portfolio/', document.baseURI).href;
export const load = async (path: string) => {
  const r = await fetch(root() + path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
const imported = new Map<string, Promise<{ template: string; render: typeof import('./imported').renderImported }>>();
function loadImported(design: Design) {
  const { id } = design;
  let ready = imported.get(id);
  if (!ready) {
    const local = (file: string) => load(`imported/${id}/${file}`);
    ready = Promise.all([local('template.html'), import('./imported'), local('LICENSE.txt'), ...localFontPaths(design).map(local)])
      .then(([html, { renderImported }]) => ({ template: new TextDecoder().decode(html), render: renderImported }));
    imported.set(id, ready);
    void ready.catch(() => imported.delete(id));
  }
  return ready;
}

/** The finished page of a portfolio, empty while its design is being fetched */
export function useSite(shown: Portfolio, edit: boolean, still = false) {
  const [asset, setAsset] = useState<{ id: string; loaded?: Awaited<ReturnType<typeof loadImported>>; failed?: boolean }>();
  const [attempt, setAttempt] = useState(0), chosen = designById(shown.design);
  useEffect(() => {
    if (!chosen.upstream) return;
    let current = true;
    void loadImported(chosen).then(loaded => { if (current) setAsset({ id: chosen.id, loaded }); }, () => { if (current) setAsset({ id: chosen.id, failed: true }); });
    return () => { current = false; };
  }, [chosen, attempt]);
  const html = useMemo(() => {
    const options = { root: root(), edit, still };
    if (!chosen.upstream) return renderSite(shown, options);
    if (asset?.id === chosen.id && asset.loaded) return asset.loaded.render(shown, asset.loaded.template, options);
    return '';
  }, [shown, edit, chosen, asset, still]);
  return { html, failed: !html && asset?.id === chosen.id && !!asset.failed, retry: () => { setAsset(undefined); setAttempt(attempt + 1); } };
}
