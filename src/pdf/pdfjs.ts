import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

export const loadPdfJs = async () => {
  const js = await import('pdfjs-dist/legacy/build/pdf.mjs');
  js.GlobalWorkerOptions.workerSrc = workerUrl;
  return js;
};

/** Start the download in the worker while the main PDF libraries load. */
export function startPdfReader() {
  let port: Worker | undefined;
  const failure = new Promise<'worker failed'>(resolve => {
    try {
      port = new Worker(workerUrl, { type: 'module' });
      port.addEventListener('error', () => resolve('worker failed'), { once: true });
    } catch { resolve('worker failed'); }
  });
  const ready = loadPdfJs().then(js => ({ js, worker: port ? js.PDFWorker.create({ port }) : undefined, failure }));
  return { ready, stop() { port?.terminate(); port = undefined; } };
}
