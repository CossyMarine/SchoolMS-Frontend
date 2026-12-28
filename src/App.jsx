import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { routeForUser } from "./utils/routeForUser";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import ForgotPassword from "./pages/ForgotPassword";
import VerifyResetCode from "./pages/VerifyResetCode";
import ResetPassword from "./pages/ResetPassword";

import AdminDashboard from "./pages/AdminDashboard";
import ModeratorDashboard from "./pages/ModeratorDashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import LibrarianDashboard from "./pages/LibrarianDashboard";
import SportsDashboard from "./pages/SportsDashboard";
import KitchenDashboard from "./pages/KitchenDashboard";
import GateDashboard from "./pages/GateDashboard";
import SecretaryDashboard from "./pages/SecretaryDashboard";
import StudentParentPortal from "./pages/StudentParentPortal";

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500 text-sm">
      Loading…
    </div>
  );
}

function ProtectedRoute({ user, loading, allow, children }) {
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  // staff with extra access may open those dashboards too
  const extra = user.extraRoles?.some((r) => allow.includes(r));
  if (!allow.includes(user.role) && !extra) return <Navigate to={routeForUser(user)} replace />;
  return children;
}

function AppRoutes() {
  const { user, loading, refetch } = useAuth();
  const guard = (allow, page) => (
    <ProtectedRoute user={user} loading={loading} allow={allow}>{page}</ProtectedRoute>
  );

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-reset-code" element={<VerifyResetCode />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route
          path="/login"
          element={
            loading ? (
              <LoadingScreen />
            ) : user ? (
              <Navigate to={routeForUser(user)} replace />
            ) : (
              <LoginPage onAuthed={refetch} />
            )
          }
        />

        <Route path="/admin" element={guard(["admin"], <AdminDashboard />)} />
        <Route path="/moderator" element={guard(["moderator"], <ModeratorDashboard />)} />
        <Route path="/teacher" element={guard(["teacher"], <TeacherDashboard />)} />
        <Route path="/librarian" element={guard(["librarian"], <LibrarianDashboard />)} />
        <Route path="/sports" element={guard(["sports"], <SportsDashboard />)} />
        <Route path="/kitchen" element={guard(["kitchen"], <KitchenDashboard />)} />
        <Route path="/gate" element={guard(["gate"], <GateDashboard />)} />
        <Route path="/secretary" element={guard(["secretary", "admin"], <SecretaryDashboard />)} />
        <Route path="/portal" element={guard(["student", "parent"], <StudentParentPortal />)} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer position="top-right" theme="light" autoClose={3000} />
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
