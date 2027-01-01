import { useEffect, useState } from 'react';

export function SaveMessage({ status, success = 'Saved on this device', waiting = 'Saving changes…' }: {
  status: 'saved' | 'saving' | 'full' | 'blocked' | 'idle'; success?: string; waiting?: string;
}) {
  const [announced, setAnnounced] = useState('');
  useEffect(() => {
    // Keep the last save announcement in place while typing. Announce a save again after recovery.
    if (status === 'saved') setAnnounced(success);
    else if (status === 'full' || status === 'blocked' || status === 'idle') setAnnounced('');
  }, [status, success]);
  const visible = status === 'idle' ? '' : status === 'saved' ? success : status === 'saving' ? waiting : 'Kept in this tab';
  return <p className="bar-saved"><span aria-hidden="true">{visible}</span><span className="sr" role="status">{announced}</span></p>;
}
