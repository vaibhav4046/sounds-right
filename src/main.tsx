import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/pixelify-sans/500.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/landing.css';
import './ui/styles/game.css';
import './ui/styles/extras.css';
import './ui/styles/royale.css';
import { applyPrefs, loadPrefs } from './ui/a11y/prefs';
import { App } from './ui/App';

applyPrefs(loadPrefs());

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
