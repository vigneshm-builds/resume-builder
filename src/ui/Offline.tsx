import { useEffect, useRef, useState } from 'react';
import { useUpdateHold } from './fields';

export function Offline() {
  const [size, setSize] = useState(''), [busy, setBusy] = useState(false), [status, setStatus] = useState('');
  const port = useRef<MessagePort | null>(null);
  useUpdateHold(busy ? 'Wait for the offline copy to finish.' : undefined);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = event => setSize((event.data / 1e6).toFixed(1) + ' MB');
    void navigator.serviceWorker.ready.then(reg => reg.active?.postMessage({ type: 'SIZE' }, [channel.port2]));
    return () => { channel.port1.close(); port.current?.close(); };
  }, []);
  if (!size) return <h2>Using the app</h2>;
  function save() {
    const worker = navigator.serviceWorker.controller;
    const problem = 'Could not save everything. Check your connection and free space, then try again.';
    if (!worker) { setStatus(problem); return; }
    setBusy(true);
    const channel = new MessageChannel();
    port.current = channel.port1;
    channel.port1.onmessage = ({ data }) => {
      if (data.done) { setStatus(`Saving ${data.done} of ${data.total} files…`); return; }
      setStatus(data.saved ? 'All designs and tools are ready offline on this device.' : problem);
      setBusy(false);
      channel.port1.close();
    };
    worker.postMessage({ type: 'SAVE_ALL' }, [channel.port2]);
  }
  return <div className="offline">
    <button className="link" type="button" disabled={busy} onClick={save}>Save everything for offline use ({size})</button>
    <span role="status">{status}</span>
  </div>;
}
