import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { UpdatePrompt } from './components/UpdatePrompt';
import { WakeupBanner } from './components/WakeupBanner';
import { LoginPage } from './pages/LoginPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { RoomsPage } from './pages/RoomsPage';
import { RoomDashboardPage } from './pages/RoomDashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { SuperAdminPage } from './pages/SuperAdminPage';

function AppRoutes() {
  const { user, loading, wakingUp } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <WakeupBanner wakingUp={wakingUp} />
      <Navbar />
      <UpdatePrompt />

      {loading ? (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-pulse">
          <div className="space-y-2">
            <div className="h-7 w-48 rounded-lg bg-slate-800" />
            <div className="h-4 w-72 rounded bg-slate-900" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-slate-900/70 border border-slate-800"
              />
            ))}
          </div>
        </main>
      ) : !user ? (
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : user.isSuperAdmin ? (
        <Routes>
          <Route path="/" element={<SuperAdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : user.mustChangePassword ? (
        <Routes>
          <Route path="*" element={<ChangePasswordPage />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<RoomsPage />} />
          <Route path="/rooms/:roomId" element={<RoomDashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
