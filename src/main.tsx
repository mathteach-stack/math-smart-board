import './lib/polyfills';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/vazirmatn/800.css';
import 'katex/dist/katex.min.css';
import './styles.css';
import App from './App';

// PWA: the production build is precached and works offline after the first load.
// Service workers cannot be registered from file://, so skip it for the standalone file.
if (location.protocol !== 'file:') {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
