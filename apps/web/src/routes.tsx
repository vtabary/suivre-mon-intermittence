import { linkPaths, oidcFailurePath } from '@smi/schemas';
import type { RouteObject } from 'react-router';
import type { PageHandle } from '@/layout/app-layout';
import { SessionGate } from '@/layout/session-gate';
import { allowanceDetailPath } from '@/lib/allowance';
import { calendarContractsPath, calendarPath, calendarPeriodsPath } from '@/lib/calendar';
import { contractEmployerPath, contractsPath, newContractPath } from '@/lib/contracts';
import { creditedPeriodsPath } from '@/lib/credited-periods';
import { employersPath, newEmployerPath } from '@/lib/employers';
import { entitlementsPath } from '@/lib/entitlements';
import { importPath } from '@/lib/import';
import { installPath } from '@/lib/install';
import { adminPath, legalNoticeFormPath, legalNoticePath } from '@/lib/legal-notice';
import { onboardingPath } from '@/lib/onboarding';
import { forgottenPasswordPath } from '@/lib/password-resets';
import { paymentsPath } from '@/lib/payments';
import { progressDetailPath } from '@/lib/progress';
import { homeProjectionPath, projectionPath } from '@/lib/projection';
import { aboutPath, emailFormPath, menuPath, registrationPath, settingsPath } from '@/lib/session';
import { AboutPage } from '@/pages/about-page';
import { AdminPage } from '@/pages/admin-page';
import { AllowanceDetailDrawer } from '@/pages/allowance-detail-drawer';
import { CalendarPage } from '@/pages/calendar-page';
import { ContractPage } from '@/pages/contract-page';
import { ContractsPage } from '@/pages/contracts-page';
import { CreditedPeriodDrawer } from '@/pages/credited-period-drawer';
import { EmailDrawer } from '@/pages/email-drawer';
import { EmailConfirmationPage } from '@/pages/email-confirmation-page';
import { ContractEmployerDrawer, EmployerDrawer } from '@/pages/employer-drawer';
import { EmployersPage } from '@/pages/employers-page';
import { EntitlementDrawer } from '@/pages/entitlement-drawer';
import { EntitlementsPage } from '@/pages/entitlements-page';
import { ImportPage } from '@/pages/import-page';
import { ForgottenPasswordPage } from '@/pages/forgotten-password-page';
import { HomePage } from '@/pages/home-page';
import { InstallPage } from '@/pages/install-page';
import { InvitationPage } from '@/pages/invitation-page';
import { LegalNoticeDrawer } from '@/pages/legal-notice-drawer';
import { LegalNoticePage } from '@/pages/legal-notice-page';
import { MenuPage } from '@/pages/menu-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { OidcFailurePage } from '@/pages/oidc-failure-page';
import { OnboardingPage } from '@/pages/onboarding-page';
import { PasswordResetPage } from '@/pages/password-reset-page';
import { PaymentsPage } from '@/pages/payments-page';
import { ProgressDetailDrawer } from '@/pages/progress-detail-drawer';
import { ProjectionDrawer } from '@/pages/projection-drawer';
import { RegistrationPage } from '@/pages/registration-page';
import { SettingsPage } from '@/pages/settings-page';

const contractRoute = (path: string, parent: string): RouteObject => ({
  path,
  element: <ContractPage parent={parent} />,
  handle: { hasOwnBar: true } satisfies PageHandle,
  children: [{ path: contractEmployerPath, Component: ContractEmployerDrawer }],
});

export const routes: RouteObject[] = [
  { path: linkPaths.invitation, Component: InvitationPage },
  { path: linkPaths.passwordReset, Component: PasswordResetPage },
  { path: forgottenPasswordPath, Component: ForgottenPasswordPage },
  { path: oidcFailurePath, Component: OidcFailurePage },
  { path: registrationPath, Component: RegistrationPage },
  {
    Component: SessionGate,
    children: [
      // A drawer is a child of the page that it covers.
      {
        path: '/',
        Component: HomePage,
        children: [
          { path: progressDetailPath, Component: ProgressDetailDrawer },
          { path: allowanceDetailPath, Component: AllowanceDetailDrawer },
          { path: homeProjectionPath, element: <ProjectionDrawer parent="/" /> },
        ],
      },
      {
        path: `${onboardingPath}/*`,
        Component: OnboardingPage,
        handle: { isAlone: true } satisfies PageHandle,
      },
      {
        path: calendarPath,
        Component: CalendarPage,
        children: [
          {
            path: `${calendarPeriodsPath}/:id`,
            element: <CreditedPeriodDrawer parent={calendarPath} />,
          },
        ],
      },
      { path: contractsPath, Component: ContractsPage },
      // The address tells which page to come back to.
      ...[newContractPath, `${contractsPath}/:id`].map((path) =>
        contractRoute(path, contractsPath),
      ),
      ...['nouveau', ':id'].map((path) =>
        contractRoute(`${calendarContractsPath}/${path}`, calendarPath),
      ),
      { path: paymentsPath, Component: PaymentsPage },
      contractRoute(`${paymentsPath}/:id`, paymentsPath),
      {
        path: entitlementsPath,
        Component: EntitlementsPage,
        children: [
          { path: projectionPath, element: <ProjectionDrawer parent={entitlementsPath} /> },
          ...['nouveau', ':id'].map((path) => ({ path, Component: EntitlementDrawer })),
          ...['nouvelle', ':id'].map((path) => ({
            path: `${creditedPeriodsPath}/${path}`,
            element: <CreditedPeriodDrawer parent={entitlementsPath} />,
          })),
        ],
      },
      { path: importPath, Component: ImportPage },
      {
        path: employersPath,
        Component: EmployersPage,
        children: [newEmployerPath, `${employersPath}/:id`].map((path) => ({
          path,
          Component: EmployerDrawer,
        })),
      },
      {
        path: settingsPath,
        Component: SettingsPage,
        children: [{ path: emailFormPath, Component: EmailDrawer }],
      },
      { path: aboutPath, Component: AboutPage },
      { path: menuPath, Component: MenuPage },
      { path: installPath, Component: InstallPage },
      // The gate also shows this one without a session.
      { path: legalNoticePath, Component: LegalNoticePage },
      {
        path: adminPath,
        Component: AdminPage,
        children: [{ path: legalNoticeFormPath, Component: LegalNoticeDrawer }],
      },
      // Requires to be signed in: whoever only holds the link confirms nothing.
      { path: linkPaths.emailConfirmation, Component: EmailConfirmationPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
