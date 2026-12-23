import type { RouteObject } from 'react-router';
import { SessionGate } from '@/layout/session-gate';
import { invitationPath } from '@/lib/invitations';
import { oidcFailurePath } from '@/lib/oidc';
import { passwordResetPath } from '@/lib/password-resets';
import { registrationPath } from '@/lib/session';
import { AdminPage } from '@/pages/admin-page';
import { HomePage } from '@/pages/home-page';
import { InvitationPage } from '@/pages/invitation-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { OidcFailurePage } from '@/pages/oidc-failure-page';
import { PasswordResetPage } from '@/pages/password-reset-page';
import { RegistrationPage } from '@/pages/registration-page';
import { SettingsPage } from '@/pages/settings-page';

export const routes: RouteObject[] = [
  { path: invitationPath, Component: InvitationPage },
  { path: passwordResetPath, Component: PasswordResetPage },
  { path: oidcFailurePath, Component: OidcFailurePage },
  { path: registrationPath, Component: RegistrationPage },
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
