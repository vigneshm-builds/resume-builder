import { createRoot } from 'react-dom/client';
import '@fontsource-variable/onest/wght.css';
import './ui/fonts.css';
import './ui/styles.css';
import { App } from './App';
import { recover } from './data/fresh';
import { UpdateNotice } from './ui/UpdateNotice';

// Any part of the app that can no longer be fetched
addEventListener('vite:preloadError', () => { void recover(); });

createRoot(document.getElementById('root')!).render(<><UpdateNotice /><App /></>);
