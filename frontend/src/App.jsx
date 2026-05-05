// App.jsx – Root Router
// ======================
// Defines all routes and wraps the app in AuthProvider + Toaster.

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage   from './pages/LandingPage';
import AuthPage      from './pages/AuthPage';
import DashboardLayout from './pages/dashboard/DashboardLayout';
import HomeFeed        from './pages/dashboard/HomeFeed';
import UploadPage      from './pages/dashboard/UploadPage';
import ResultPage      from './pages/dashboard/ResultPage';
import CreatePostPage  from './pages/dashboard/CreatePostPage';
import ProfilePage     from './pages/dashboard/ProfilePage';
import MapPage         from './pages/dashboard/MapPage';

// ── Protected Route wrapper ───────────────────────────────────
function ProtectedRoute({ children }) {
  const { currentUser } = useAuth();
  return currentUser ? children : <Navigate to="/login" replace />;
}

// ── Routes ────────────────────────────────────────────────────
function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/"      element={<LandingPage />} />
      <Route path="/login" element={<AuthPage />} />

      {/* Protected Dashboard */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index              element={<HomeFeed />} />
        <Route path="upload"      element={<UploadPage />} />
        <Route path="result"      element={<ResultPage />} />
        <Route path="create-post" element={<CreatePostPage />} />
        <Route path="profile"     element={<ProfilePage />} />
        <Route path="map"         element={<MapPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1a6b3a',
              color: '#fff',
              borderRadius: '12px',
              fontFamily: 'Inter, sans-serif',
            },
          }}
        />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
