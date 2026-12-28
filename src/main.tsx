import { createRoot } from 'react-dom/client';
import '@fontsource-variable/onest/wght.css';
import './ui/fonts.css';
import './ui/styles.css';
import { App } from './App';
import { UpdateNotice } from './ui/UpdateNotice';

createRoot(document.getElementById('root')!).render(<><UpdateNotice /><App /></>);
