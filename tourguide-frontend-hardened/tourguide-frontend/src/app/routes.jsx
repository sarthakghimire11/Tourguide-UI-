import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute, RoleRoute } from "../features/auth/components/ProtectedRoute";
import MainLayout from "../layouts/MainLayout";

// Route-level code splitting: each page is its own chunk, loaded on demand.
// Auth
const LoginPage          = lazy(() => import("../features/auth/pages/LoginPage"));
const SignupPage         = lazy(() => import("../features/auth/pages/SignupPage"));
const VerifyOTPPage      = lazy(() => import("../features/auth/pages/VerifyOTPPage"));
const ForgotPasswordPage = lazy(() => import("../features/auth/pages/ForgotPasswordPage"));
const ResetPasswordPage  = lazy(() => import("../features/auth/pages/ResetPasswordPage"));

// Public / Tourist
const HomePage        = lazy(() => import("../features/home/pages/HomePage"));
const HotelsPage      = lazy(() => import("../features/hotels/pages/HotelsPage"));
const TransportPage   = lazy(() => import("../features/transport/pages/TransportPage"));
const RentalsPage     = lazy(() => import("../features/rentals/pages/RentalsPage"));
const GuidesPage      = lazy(() => import("../features/guides/pages/GuidesPage"));
const ItinerariesPage = lazy(() => import("../features/itineraries/pages/ItinerariesPage"));
const ContentPage     = lazy(() => import("../features/itineraries/pages/ContentPage"));
const LiveReportsPage = lazy(() => import("../features/field-reports/pages/LiveReportsPage"));
const MyBookingsPage  = lazy(() => import("../features/bookings/pages/MyBookingsPage"));

// Professional
const ProfessionalDashboardPage = lazy(() => import("../features/professional/pages/DashboardPage"));

// Admin
const AdminDashboardPage = lazy(() => import("../features/admin/pages/AdminDashboardPage"));

// Chat / Payment
const ChatPage       = lazy(() => import("../features/chat/pages/ChatPage"));
const PaymentSuccess = lazy(() => import("../features/payments/pages/PaymentPages").then(m => ({ default: m.PaymentSuccess })));
const PaymentFailure = lazy(() => import("../features/payments/pages/PaymentPages").then(m => ({ default: m.PaymentFailure })));

const PageFallback = () => (
  <div className="flex items-center justify-center h-screen">
    <div className="w-10 h-10 border-4 border-peak-200 border-t-peak-600 rounded-full animate-spin" />
  </div>
);

const PROF_ROLES = ["hotelPartner","transportPartner","rentalPartner","guidePartner"];

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
    <Routes>
      {/* Auth no layout */}
      <Route path="/signup"          element={<SignupPage />} />
      <Route path="/login"           element={<LoginPage />} />
      <Route path="/verify-otp"      element={<VerifyOTPPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password"  element={<ResetPasswordPage />} />

      {/* Payment callbacksno layout */}
      <Route path="/payment/success" element={<PaymentSuccess />} />
      <Route path="/payment/failure" element={<PaymentFailure />} />

      {/* Main layout */}
      <Route element={<MainLayout />}>
        <Route path="/"              element={<HomePage />} />
        <Route path="/hotels"        element={<HotelsPage />} />
        <Route path="/transport"     element={<TransportPage />} />
        <Route path="/rentals"       element={<RentalsPage />} />
        <Route path="/guides"        element={<GuidesPage />} />
        <Route path="/itineraries"   element={<ItinerariesPage />} />
        <Route path="/content"       element={<ContentPage />} />
        <Route path="/live-reports"  element={<LiveReportsPage />} />

        {/* Authenticated tourist */}
        <Route element={<ProtectedRoute />}>
          <Route path="/bookings"             element={<MyBookingsPage />} />
          <Route path="/chat"                 element={<ChatPage />} />
          <Route path="/chat/:conversationId" element={<ChatPage />} />
        </Route>

        {/* Professional */}
        <Route element={<RoleRoute roles={PROF_ROLES} />}>
          <Route path="/professional" element={<ProfessionalDashboardPage />} />
        </Route>

        {/* Admin */}
        <Route element={<RoleRoute roles={["admin"]} />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
