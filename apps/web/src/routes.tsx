import type { RouteObject } from 'react-router';
import { SessionGate } from '@/layout/session-gate';
import { HomePage } from '@/pages/home-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { SettingsPage } from '@/pages/settings-page';

export const routes: RouteObject[] = [
  {
    Component: SessionGate,
    children: [
      { path: '/', Component: HomePage },
      { path: '/reglages', Component: SettingsPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
