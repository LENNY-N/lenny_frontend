import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  AdminCategoriesSettingsPage,
  AdminJobsOperationsPage,
  AdminOverviewPage,
  AdminPostingFeeMetricsPage,
  AdminSupportModerationPage,
  AdminUsersAccountsPage,
  AdminVerificationsPage,
} from '@/features/admin';
import { AuthPage } from '@/features/auth';
import { useAuthSession } from '@/features/auth/AuthContext';
import { BookingDetailPage } from '@/features/bookings';
import {
  AccountSettingsPage,
  ConversationsMessagesPage,
  HelpSupportPage,
  SharedNotificationsPage,
} from '@/features/communication';
import { CustomerHomePage } from '@/features/customer';
import {
  ProviderComparePage,
  ProviderDirectoryPage,
  ProviderPublicProfilePage,
  PublicHomepagePage,
} from '@/features/marketplace';
import {
  CustomerOnboardingPage,
  ProviderAvailabilitySetupPage,
  ProviderProfileSetupPage,
  ProviderVerificationSetupPage,
  SetupCompletePendingPage,
} from '@/features/onboarding';
import { CustomerJobsPage, CustomerRequestDetailPage } from '@/features/proposals';
import {
  ProviderAvailabilitySchedulePage,
  ProviderHomePage,
  ProviderInvitationDetailPage,
  ProviderJobDetailPage,
  ProviderJobsFeedPage,
  ProviderProfileSettingsPage,
  ProviderProposalsInvitationsPage,
} from '@/features/provider';
import {
  CustomerInviteProviderPage,
  CustomerPostingFeePage,
  CustomerPostJobPage,
} from '@/features/requests';
import { ErrorBoundary } from './ErrorBoundary';
import { RequireRole } from './guards/RequireRole';
import { AppProviders } from './Providers';
import { AdminShell } from './shells/AdminShell';
import { ParticipantShell } from './shells/ParticipantShell';
import { PublicShell } from './shells/PublicShell';

function AdaptiveSupportShell() {
  const { session } = useAuthSession();
  const isActive = session.isAuthenticated && session.user?.status === 'ACTIVE';
  if (isActive && session.user?.roles.includes('ADMIN')) {
    return <AdminShell />;
  }
  if (
    isActive &&
    (session.user?.roles.includes('CUSTOMER') || session.user?.roles.includes('SERVICE_PROVIDER'))
  ) {
    return <ParticipantShell />;
  }
  return <PublicShell />;
}

function AdaptiveNotificationsShell() {
  const { session } = useAuthSession();
  if (session.user?.roles.includes('ADMIN')) {
    return <AdminShell />;
  }
  return <ParticipantShell />;
}

/**
 * Top-level Web router covering all Public, Customer, Service Provider, and Admin Web routes.
 * Screen slices are mounted incrementally after Phase 1 against docs/screens/INDEX.md.
 */
export function AppRouter() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ErrorBoundary>
        <AppProviders>
          <Routes>
            {/* Public Web */}
            <Route element={<PublicShell />}>
              <Route path="/" element={<PublicHomepagePage />} />
              <Route path="/providers" element={<ProviderDirectoryPage />} />
              <Route path="/providers/compare" element={<ProviderComparePage />} />
              <Route path="/providers/:providerId" element={<ProviderPublicProfilePage />} />
            </Route>

            {/* Shared Support Route (Public or Active Authenticated Shell) */}
            <Route element={<AdaptiveSupportShell />}>
              <Route path="/support" element={<HelpSupportPage />} />
            </Route>

            {/* Authentication Web */}
            <Route path="/auth/login" element={<AuthPage mode="login" />} />
            <Route path="/auth/signup" element={<AuthPage mode="signup" />} />
            <Route path="/auth/link-google" element={<AuthPage mode="link-google" />} />

            {/* Customer Web */}
            <Route
              element={
                <RequireRole allowedRoles={['CUSTOMER']}>
                  <ParticipantShell />
                </RequireRole>
              }
            >
              <Route path="/customer" element={<CustomerHomePage />} />
              <Route
                path="/customer/onboarding"
                element={<Navigate to="/customer/onboarding/profile" replace />}
              />
              <Route
                path="/customer/onboarding/profile"
                element={<CustomerOnboardingPage step="profile" />}
              />
              <Route
                path="/customer/onboarding/verification"
                element={<CustomerOnboardingPage step="verification" />}
              />
              <Route
                path="/customer/requests/invite/:providerId"
                element={<CustomerInviteProviderPage />}
              />
              <Route
                path="/customer/requests/new"
                element={<CustomerPostJobPage mode="create" />}
              />
              <Route
                path="/customer/requests/:requestId/edit"
                element={<CustomerPostJobPage mode="edit" />}
              />
              <Route
                path="/customer/requests/:requestId/posting-fee"
                element={<CustomerPostingFeePage />}
              />
              <Route
                path="/customer/requests/:requestId"
                element={<CustomerRequestDetailPage />}
              />
              <Route path="/customer/jobs" element={<CustomerJobsPage />} />
              <Route
                path="/customer/bookings/:bookingId"
                element={<BookingDetailPage role="CUSTOMER" />}
              />
            </Route>

            {/* Service Provider Web */}
            <Route
              element={
                <RequireRole allowedRoles={['SERVICE_PROVIDER']}>
                  <ParticipantShell />
                </RequireRole>
              }
            >
              <Route path="/provider" element={<ProviderHomePage />} />
              <Route path="/provider/jobs" element={<ProviderJobsFeedPage />} />
              <Route path="/provider/jobs/:requestId" element={<ProviderJobDetailPage />} />
              <Route path="/provider/proposals" element={<ProviderProposalsInvitationsPage />} />
              <Route
                path="/provider/invitations/:invitationId"
                element={<ProviderInvitationDetailPage />}
              />
              <Route path="/provider/profile" element={<ProviderProfileSettingsPage />} />
              <Route path="/provider/availability" element={<ProviderAvailabilitySchedulePage />} />
              <Route
                path="/provider/onboarding"
                element={<Navigate to="/provider/onboarding/profile" replace />}
              />
              <Route
                path="/provider/onboarding/profile"
                element={<ProviderProfileSetupPage />}
              />
              <Route
                path="/provider/onboarding/verification"
                element={<ProviderVerificationSetupPage />}
              />
              <Route
                path="/provider/onboarding/availability"
                element={<ProviderAvailabilitySetupPage />}
              />
              <Route
                path="/provider/bookings/:bookingId"
                element={<BookingDetailPage role="SERVICE_PROVIDER" />}
              />
            </Route>

            {/* Shared Authenticated Participant Routes */}
            <Route
              element={
                <RequireRole allowedRoles={['CUSTOMER', 'SERVICE_PROVIDER']}>
                  <ParticipantShell />
                </RequireRole>
              }
            >
              <Route
                path="/onboarding/complete"
                element={<SetupCompletePendingPage />}
              />
              <Route path="/messages" element={<ConversationsMessagesPage />} />
              <Route
                path="/messages/:conversationId"
                element={<ConversationsMessagesPage />}
              />
              <Route path="/settings" element={<AccountSettingsPage />} />
            </Route>

            <Route
              element={
                <RequireRole allowedRoles={['CUSTOMER', 'SERVICE_PROVIDER', 'ADMIN']}>
                  <AdaptiveNotificationsShell />
                </RequireRole>
              }
            >
              <Route path="/notifications" element={<SharedNotificationsPage />} />
            </Route>

            {/* Admin Web */}
            <Route
              element={
                <RequireRole allowedRoles={['ADMIN']}>
                  <AdminShell />
                </RequireRole>
              }
            >
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route
                path="/admin/verifications/:verificationId?"
                element={<AdminVerificationsPage />}
              />
              <Route path="/admin/jobs" element={<AdminJobsOperationsPage />} />
              <Route path="/admin/users" element={<AdminUsersAccountsPage />} />
              <Route path="/admin/payments" element={<AdminPostingFeeMetricsPage />} />
              <Route path="/admin/support" element={<AdminSupportModerationPage />} />
              <Route path="/admin/settings" element={<AdminCategoriesSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppProviders>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
