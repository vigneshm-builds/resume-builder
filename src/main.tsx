import { createRoot } from 'react-dom/client';
import '@fontsource-variable/onest/wght.css';
import './ui/styles.css';
import { App } from './App';
import { recover } from './data/fresh';
import { UpdateNotice } from './ui/UpdateNotice';

// Older browsers without the FontFace API use the original CSS preview fonts.
if (typeof FontFace === 'undefined' || !document.fonts) void import('./ui/fonts.css');

// Titles that receive focus show it only after someone has used the keyboard to move.
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.dataset.keys = ''; }, true);
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);

// Any part of the app that can no longer be fetched
addEventListener('vite:preloadError', () => { void recover(); });

if (!('loadFailed' in document.documentElement.dataset)) createRoot(document.getElementById('root')!).render(<><UpdateNotice /><App /></>);
