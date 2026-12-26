import { linkPaths, oidcFailurePath } from '@smi/schemas';
import type { RouteObject } from 'react-router';
import { SessionGate } from '@/layout/session-gate';
import { calendarPath } from '@/lib/calendar';
import { contractsPath, newContractPath } from '@/lib/contracts';
import { creditedPeriodsPath } from '@/lib/credited-periods';
import { entitlementsPath } from '@/lib/entitlements';
import { exportPath } from '@/lib/export';
import { forgottenPasswordPath } from '@/lib/password-resets';
import { paymentsPath } from '@/lib/payments';
import { registrationPath } from '@/lib/session';
import { AdminPage } from '@/pages/admin-page';
import { CalendarPage } from '@/pages/calendar-page';
import { ContractPage } from '@/pages/contract-page';
import { ContractsPage } from '@/pages/contracts-page';
import { CreditedPeriodsPage } from '@/pages/credited-periods-page';
import { EmailConfirmationPage } from '@/pages/email-confirmation-page';
import { EmployersPage } from '@/pages/employers-page';
import { EntitlementsPage } from '@/pages/entitlements-page';
import { ExportPage } from '@/pages/export-page';
import { ForgottenPasswordPage } from '@/pages/forgotten-password-page';
import { HomePage } from '@/pages/home-page';
import { InvitationPage } from '@/pages/invitation-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { OidcFailurePage } from '@/pages/oidc-failure-page';
import { PasswordResetPage } from '@/pages/password-reset-page';
import { PaymentsPage } from '@/pages/payments-page';
import { RegistrationPage } from '@/pages/registration-page';
import { SettingsPage } from '@/pages/settings-page';

export const routes: RouteObject[] = [
  { path: linkPaths.invitation, Component: InvitationPage },
  { path: linkPaths.passwordReset, Component: PasswordResetPage },
  { path: forgottenPasswordPath, Component: ForgottenPasswordPage },
  { path: oidcFailurePath, Component: OidcFailurePage },
  { path: registrationPath, Component: RegistrationPage },
  {
    Component: SessionGate,
    children: [
      { path: '/', Component: HomePage },
      { path: calendarPath, Component: CalendarPage },
      { path: contractsPath, Component: ContractsPage },
      { path: newContractPath, Component: ContractPage },
      { path: paymentsPath, Component: PaymentsPage },
      { path: creditedPeriodsPath, Component: CreditedPeriodsPage },
      { path: entitlementsPath, Component: EntitlementsPage },
      { path: exportPath, Component: ExportPage },
      { path: `${contractsPath}/:id`, Component: ContractPage },
      { path: '/employeurs', Component: EmployersPage },
      { path: '/reglages', Component: SettingsPage },
      { path: '/administration', Component: AdminPage },
      // Requires to be signed in: whoever only holds the link confirms nothing.
      { path: linkPaths.emailConfirmation, Component: EmailConfirmationPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
