import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/schibsted-grotesk';
import './index.css';
import Layout from './components/Layout';

export function render(page: ReactNode) {
  const root = document.getElementById('root')!;
  const app = <StrictMode><Layout>{page}</Layout></StrictMode>;
  // The build fills the root with the finished page. The dev server leaves it empty.
  if (root.hasChildNodes()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
