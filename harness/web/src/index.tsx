import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './App.css';
import HarnessPortal from './HarnessPortal';

const rootEl = document.getElementById('root');
if (rootEl) {
  const root = createRoot(rootEl);
  root.render(
    <StrictMode>
      <HarnessPortal />
    </StrictMode>,
  );
}
