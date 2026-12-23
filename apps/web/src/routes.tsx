import type { RouteObject } from 'react-router';
import { AppLayout } from '@/layout/app-layout';
import { HomePage } from '@/pages/home-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { SettingsPage } from '@/pages/settings-page';

export const routes: RouteObject[] = [
  {
    Component: AppLayout,
    children: [
      { path: '/', Component: HomePage },
      { path: '/reglages', Component: SettingsPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
