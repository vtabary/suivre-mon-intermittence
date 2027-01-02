import '@/lib/zod-config';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { startAudience } from '@/lib/audience';
import { registerServiceWorker, watchInstall } from '@/lib/install';
import { createQueryClient } from '@/lib/query-client';
import { startTheme } from '@/lib/theme';
import { routes } from '@/routes';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('The #root element is missing from index.html');

const client = createQueryClient();
const router = createBrowserRouter(routes);

startTheme();
watchInstall();
// Not in development, where the files change all the time.
if (import.meta.env.PROD) registerServiceWorker();
void startAudience(router, client);
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
