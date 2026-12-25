import { createRoot } from 'react-dom/client';
import './i18n';
import App from './App.tsx';
import { ThemeProvider } from './components/ThemeProvider.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
);
