import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { MasterMechanicProvider } from "@/components/mechanic/MasterMechanicProvider";
import { isPhoneApp } from "@/lib/phoneApp";
import { useNavigate } from "react-router-dom";
import { GtagRouteTracker } from "@/components/GtagRouteTracker";
import Index from "./pages/Index";

import TechAgreementSign from "./pages/TechAgreementSign";
import TechnicianJoin from "./pages/TechnicianJoin";
import AdminTechAgreements from "./pages/admin/AdminTechAgreements";
import WarrantyPolicy from "./pages/WarrantyPolicy";
import { PrivacyPolicy, TermsOfService } from "./pages/LegalPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Login from "./pages/Login";
import { Navigate } from "react-router-dom";
import ProtectedRoute from "./components/admin/ProtectedRoute";
import AdminPhoneApp from "./pages/admin/AdminPhoneApp";
import ServiceCategory from "./pages/ServiceCategory";
import ServicesIndex from "./pages/ServicesIndex";
import CityPage from "./pages/CityPage";
import ServiceAreas from "./pages/ServiceAreas";
import LeeCounty from "./pages/LeeCounty";
import SouthFlorida from "./pages/SouthFlorida";
import LocalLanding from "./pages/LocalLanding";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import BlogTag from "./pages/BlogTag";
import AboutPage from "./pages/AboutPage";
import Reviews from "./pages/Reviews";
import ReviewLanding from "./pages/ReviewLanding";
import ContactPage from "./pages/ContactPage";
import AppLauncher from "./pages/AppLauncher";
import InstallApp from "./pages/InstallApp";

import PortalDashboard from "./pages/portal/PortalDashboard";
import PortalOnboarding from "./pages/portal/PortalOnboarding";
import PortalMaintenance from "./pages/portal/PortalMaintenance";
import MembershipSignup from "./pages/portal/MembershipSignup";
import PortalVehicles from "./pages/portal/PortalVehicles";
import PortalMembership from "./pages/portal/PortalMembership";
import PortalAppointments from "./pages/portal/PortalAppointments";
import PortalServiceHistory from "./pages/portal/PortalServiceHistory";
import PortalInvoices from "./pages/portal/PortalInvoices";
import FinancingPayments from "./pages/FinancingPayments";
import FinancingContract from "./pages/FinancingContract";
import JosePaymentOptions from "./pages/JosePaymentOptions";
import PortalInvoiceDetail from "./pages/portal/PortalInvoiceDetail";
import PortalEstimates from "./pages/portal/PortalEstimates";
import FinishEnrollment from "./pages/FinishEnrollment";
import PortalRepairOrders from "./pages/portal/PortalRepairOrders";
import CustomerProtectedRoute from "./components/portal/CustomerProtectedRoute";
import NotFound from "./pages/NotFound";
import MileageUpdate from "./pages/MileageUpdate";
import TechDashboard from "./pages/tech/TechDashboard";
import TechJobs from "./pages/tech/TechJobs";
import TechCustomers from "./pages/tech/TechCustomers";
import TechHistory from "./pages/tech/TechHistory";


import TechInspections from "./pages/tech/TechInspections";
import TechChecklists from "./pages/tech/TechChecklists";
import PortalChecklists from "./pages/portal/PortalChecklists";
import PortalVehicleHealth from "./pages/portal/PortalVehicleHealth";
import PortalInspections from "./pages/portal/PortalInspections";
import TechProtectedRoute from "./components/tech/TechProtectedRoute";
import EstimateApproval from "./pages/EstimateApproval";
import InspectionReport from "./pages/InspectionReport";
import SetPassword from "./pages/SetPassword";
import SharedCustomerSummary from "./pages/SharedCustomerSummary";
import MmarCare from "./pages/MmarCare";
import GarageAce from "./pages/GarageAce";
import WhyGarageAce from "./pages/WhyGarageAce";
import Fleet from "./pages/Fleet";
import FleetRegister from "./pages/FleetRegister";
import PortalFleet from "./pages/portal/PortalFleet";
import Book from "./pages/Book";
import AppointmentConfirmation from "./pages/AppointmentConfirmation";
import NativeBoot from "./components/NativeBoot";
import NotificationSettings from "./pages/NotificationSettings";
import NotificationsPage from "./pages/Notifications";
import BusinessCard from "./pages/BusinessCard";
import PullToRefresh from "./components/PullToRefresh";
import { captureAttribution } from "@/lib/gtag";
import { useAppBadgeSync } from "@/hooks/useAppBadgeSync";
import { useWebPushRegistration } from "@/hooks/useWebPushRegistration";

const AppBadgeSync = () => {
  useAppBadgeSync();
  useWebPushRegistration();
  return null;
};

// Keeps the MMAR Phone home-screen app on the Phone page after sign-in.
const PhoneAppGuard = () => {
  const { user, isAdmin, isLoading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (isLoading || !user || !isAdmin || !isPhoneApp()) return;
    if (['/', '/app', '/admin', '/admin/dashboard', '/login'].includes(pathname)) navigate('/admin/phone', { replace: true });
  }, [isLoading, user, isAdmin, pathname, navigate]);
  return null;
};

const AdminRedirect = () => {
  const { search, hash } = useLocation();
  return <Navigate to={`/admin/dashboard${search}${hash}`} replace />;
};

const queryClient = new QueryClient();

if (typeof window !== "undefined") captureAttribution();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <NativeBoot />
          <PullToRefresh />
          <GtagRouteTracker />
          <AppBadgeSync />
          <PhoneAppGuard />
          <MasterMechanicProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/tech-agreement/:token" element={<TechAgreementSign />} />
            <Route path="/tech/join/:token" element={<TechnicianJoin />} />
            <Route path="/admin/tech-agreements" element={<ProtectedRoute><AdminTechAgreements /></ProtectedRoute>} />
            <Route path="/warranty-policy" element={<WarrantyPolicy />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/services" element={<ServicesIndex />} />
            <Route path="/services/:slug" element={<ServiceCategory />} />
            <Route path="/service-areas" element={<ServiceAreas />} />
            <Route path="/lee-county-fl" element={<LeeCounty />} />
            <Route path="/south-florida" element={<SouthFlorida />} />
            <Route path="/areas/:city" element={<CityPage />} />
            <Route path="/reviews" element={<Reviews />} />
            <Route path="/review" element={<ReviewLanding />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/app" element={<AppLauncher />} />
            <Route path="/install" element={<InstallApp />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/tag/:tag" element={<BlogTag />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/admin/login" element={<Navigate to="/login" replace />} />
            <Route path="/memberships" element={<Navigate to="/mmar-care" replace />} />
            <Route path="/memberships/*" element={<Navigate to="/mmar-care" replace />} />
            <Route path="/mmar-care" element={<MmarCare />} />
            <Route path="/fleet" element={<Fleet />} />
            <Route path="/fleet/register" element={<FleetRegister />} />
            <Route path="/garage-ace" element={<GarageAce />} />
            <Route path="/why-garage-ace" element={<WhyGarageAce />} />
            <Route path="/portal/login" element={<Navigate to="/login" replace />} />
            <Route path="/portal/signup" element={<Navigate to="/login?tab=signup" replace />} />
            <Route path="/portal/membership-signup" element={<MembershipSignup />} />
            <Route path="/portal/onboarding" element={<CustomerProtectedRoute><PortalOnboarding /></CustomerProtectedRoute>} />
            <Route path="/portal/dashboard" element={<CustomerProtectedRoute><PortalDashboard /></CustomerProtectedRoute>} />
            <Route path="/portal/fleet" element={<CustomerProtectedRoute><PortalFleet /></CustomerProtectedRoute>} />
            <Route path="/portal/vehicles" element={<CustomerProtectedRoute><PortalVehicles /></CustomerProtectedRoute>} />
            <Route path="/portal/maintenance" element={<CustomerProtectedRoute><PortalMaintenance /></CustomerProtectedRoute>} />
            <Route path="/portal/membership" element={<CustomerProtectedRoute><PortalMembership /></CustomerProtectedRoute>} />
            <Route path="/portal/appointments" element={<CustomerProtectedRoute><PortalAppointments /></CustomerProtectedRoute>} />
            <Route path="/portal/service-history" element={<CustomerProtectedRoute><PortalServiceHistory /></CustomerProtectedRoute>} />
            <Route path="/financing-contract" element={<FinancingContract />} />
            <Route path="/pay/jose" element={<JosePaymentOptions />} />
            <Route path="/portal/financing" element={<CustomerProtectedRoute><FinancingPayments /></CustomerProtectedRoute>} />
            <Route path="/admin/financing" element={<ProtectedRoute><FinancingPayments adminView /></ProtectedRoute>} />
            <Route path="/portal/invoices" element={<CustomerProtectedRoute><PortalInvoices /></CustomerProtectedRoute>} />
            <Route path="/portal/invoices/:id" element={<CustomerProtectedRoute><PortalInvoiceDetail /></CustomerProtectedRoute>} />
            <Route path="/portal/estimates" element={<CustomerProtectedRoute><PortalEstimates /></CustomerProtectedRoute>} />
            <Route path="/portal/repair-orders" element={<CustomerProtectedRoute><PortalRepairOrders /></CustomerProtectedRoute>} />
            <Route path="/portal/vehicle-health" element={<CustomerProtectedRoute><PortalVehicleHealth /></CustomerProtectedRoute>} />
            <Route path="/portal/inspections" element={<CustomerProtectedRoute><PortalInspections /></CustomerProtectedRoute>} />
            <Route path="/settings/notifications" element={<NotificationSettings />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/admin" element={<AdminRedirect />} />
            <Route path="/admin/phone" element={<ProtectedRoute><AdminPhoneApp /></ProtectedRoute>} />
            <Route

              path="/admin/dashboard"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="/m/:token" element={<MileageUpdate />} />
            <Route path="/tech" element={<TechProtectedRoute><TechDashboard /></TechProtectedRoute>} />
            <Route path="/tech/jobs" element={<TechProtectedRoute><TechJobs /></TechProtectedRoute>} />
            <Route path="/tech/customers" element={<TechProtectedRoute><TechCustomers /></TechProtectedRoute>} />
            <Route path="/tech/history" element={<TechProtectedRoute><TechHistory /></TechProtectedRoute>} />
            
            <Route path="/tech/inspections" element={<TechProtectedRoute><TechInspections /></TechProtectedRoute>} />
            <Route path="/tech/checklists" element={<Navigate to="/tech/inspections?tab=checklists" replace />} />
            <Route path="/tech/checklists/:id" element={<TechProtectedRoute><TechChecklists /></TechProtectedRoute>} />
            <Route path="/portal/checklists" element={<CustomerProtectedRoute><PortalChecklists /></CustomerProtectedRoute>} />
            <Route path="/portal/checklists/:id" element={<CustomerProtectedRoute><PortalChecklists /></CustomerProtectedRoute>} />
            <Route path="/estimate/:token" element={<EstimateApproval />} />
            <Route path="/enroll/:token" element={<FinishEnrollment />} />
            <Route path="/inspection/:token" element={<InspectionReport />} />
            <Route path="/staff/login" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/set-password" element={<SetPassword />} />
            <Route path="/share/:token" element={<SharedCustomerSummary />} />
            <Route path="/book" element={<Book />} />
            <Route path="/card" element={<BusinessCard />} />
            <Route path="/appointments/:token" element={<AppointmentConfirmation />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="/:landingSlug" element={<LocalLanding />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </MasterMechanicProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
