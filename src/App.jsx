import { Routes, Route, Navigate } from "react-router-dom";
import SiteLayout from "./components/SiteLayout.jsx";
import CustomerLayout from "./components/CustomerLayout.jsx";
import RoleLayout from "./components/RoleLayout.jsx";
import ProviderLayout from "./components/ProviderLayout.jsx";
import Home from "./pages/Home.jsx";
import Auth from "./pages/Auth.jsx";
import CustomerHome from "./pages/CustomerHome.jsx";
import FindProviders from "./pages/FindProviders.jsx";
import ProviderProfile from "./pages/ProviderProfile.jsx";
import InviteProvider from "./pages/InviteProvider.jsx";
import PostJob from "./pages/PostJob.jsx";
import MyJobs from "./pages/MyJobs.jsx";
import JobDetails from "./pages/JobDetails.jsx";
import ProviderHome from "./pages/ProviderHome.jsx";
import FindJobs from "./pages/FindJobs.jsx";
import FindJobDetails from "./pages/FindJobDetails.jsx";
import ProviderJobs from "./pages/ProviderJobs.jsx";
import ProviderProfileEdit from "./pages/ProviderProfileEdit.jsx";
import ManageAvailability from "./pages/ManageAvailability.jsx";
import HelpSupport from "./pages/HelpSupport.jsx";
import OnboardingLayout from "./components/OnboardingLayout.jsx";
import CustomerOnboarding from "./pages/CustomerOnboarding.jsx";
import CustomerVerification from "./pages/CustomerVerification.jsx";
import ProviderOnboardProfile from "./pages/ProviderOnboardProfile.jsx";
import ProviderOnboardVerify from "./pages/ProviderOnboardVerify.jsx";
import ProviderOnboardAvailability from "./pages/ProviderOnboardAvailability.jsx";
import ProviderOnboardDone from "./pages/ProviderOnboardDone.jsx";
import AdminLayout from "./components/AdminLayout.jsx";
import AdminOverview from "./pages/AdminOverview.jsx";
import AdminVerifications from "./pages/AdminVerifications.jsx";
import AdminSupport from "./pages/AdminSupport.jsx";
import AdminReports from "./pages/AdminReports.jsx";
import AdminSettings from "./pages/AdminSettings.jsx";
import AdminActivity from "./pages/AdminActivity.jsx";
import Notifications from "./pages/Notifications.jsx";
import AccountSettings from "./pages/AccountSettings.jsx";
import MyReviews from "./pages/MyReviews.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import Messages from "./pages/Messages.jsx";
import LegalPage from "./pages/LegalPage.jsx";
import NotFound from "./pages/NotFound.jsx";
import Services from "./pages/Services.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import Join from "./pages/Join.jsx";
export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<Services />} />
        <Route path="/join" element={<Join />} />
        <Route path="/terms" element={<LegalPage doc="terms" />} />
        <Route path="/privacy" element={<LegalPage doc="privacy" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/login" element={<Auth />} />
      <Route path="/signup" element={<Auth />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route element={<RequireAuth roles={["customer", "provider"]} />}>
        <Route element={<RoleLayout />}>
          <Route path="/messages" element={<Messages />} />
          <Route path="/help" element={<HelpSupport />} />
          <Route path="/reviews" element={<MyReviews />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<AccountSettings />} />
        </Route>
      </Route>
      <Route element={<RequireAuth roles={["customer"]} />}>
        <Route element={<CustomerLayout />}>
          <Route path="/home" element={<CustomerHome />} />
          <Route path="/providers" element={<FindProviders />} />
          <Route path="/providers/:id" element={<ProviderProfile />} />
          <Route path="/invite/:id" element={<InviteProvider />} />
          <Route path="/post-job" element={<PostJob />} />
          <Route path="/jobs" element={<MyJobs />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/verification" element={<CustomerVerification />} />
        </Route>
      </Route>
      <Route element={<RequireAuth roles={["provider"]} />}>
        <Route element={<ProviderLayout />}>
          <Route path="/provider" element={<ProviderHome />} />
          <Route path="/provider/jobs" element={<ProviderJobs />} />
          <Route path="/provider/profile" element={<ProviderProfileEdit />} />
          <Route path="/provider/availability" element={<ManageAvailability />} />
          <Route path="/find-jobs" element={<FindJobs />} />
          <Route path="/find-jobs/:id" element={<FindJobDetails />} />
        </Route>
      </Route>
      <Route element={<RequireAuth roles={["customer"]} />}>
        <Route path="/onboarding/customer" element={<CustomerOnboarding />} />
      </Route>
      <Route element={<RequireAuth roles={["provider"]} />}>
        <Route element={<OnboardingLayout />}>
          <Route path="/onboarding/provider/profile" element={<ProviderOnboardProfile />} />
          <Route path="/onboarding/provider/verify" element={<ProviderOnboardVerify />} />
          <Route path="/onboarding/provider/availability" element={<ProviderOnboardAvailability />} />
          <Route path="/onboarding/provider/done" element={<ProviderOnboardDone />} />
        </Route>
      </Route>
      <Route element={<RequireAuth roles={["admin"]} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/verifications" element={<AdminVerifications />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/activity" element={<AdminActivity />} />
          <Route path="/admin/support" element={<AdminSupport />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/notifications" element={<Notifications />} />
          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
