import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('Could not find the app root element.');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
