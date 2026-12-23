import type { RouteObject } from 'react-router';
import { SessionGate } from '@/layout/session-gate';
import { invitationPath } from '@/lib/invitations';
import { AdminPage } from '@/pages/admin-page';
import { HomePage } from '@/pages/home-page';
import { InvitationPage } from '@/pages/invitation-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { SettingsPage } from '@/pages/settings-page';

export const routes: RouteObject[] = [
  { path: invitationPath, Component: InvitationPage },
  {
    Component: SessionGate,
    children: [
      { path: '/', Component: HomePage },
      { path: '/reglages', Component: SettingsPage },
      { path: '/administration', Component: AdminPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
