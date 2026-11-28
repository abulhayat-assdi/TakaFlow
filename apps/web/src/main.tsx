import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/noto-sans-bengali/bengali-400.css';
import '@fontsource/noto-sans-bengali/bengali-600.css';
import '@fontsource/noto-sans-bengali/bengali-700.css';
import '../../../packages/ui/src/tokens.css';
import './styles.css';

import './admin/admin.css';
const Application =
  import.meta.env.VITE_APP_MODE === 'live' ||
  Boolean(
    import.meta.env.VITE_SUPABASE_URL &&
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  )
    ? lazy(() => import('./live/LiveApp'))
    : lazy(() => import('./PreviewApp'));
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Application />
    </Suspense>
  </StrictMode>,
);

if (
  import.meta.env.VITE_APP_MODE === 'live' &&
  import.meta.env.PROD &&
  location.protocol === 'https:' &&
  location.hostname !== 'localhost' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/offline-sw.js')
      .catch(() => undefined);
  });
}
