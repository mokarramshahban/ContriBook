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

function AppRoutes() {
  const { user, loading, wakingUp } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <WakeupBanner wakingUp={wakingUp} />
      <Navbar />
      <UpdatePrompt />

      {loading ? (
        <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          <p>{wakingUp ? 'Please wait, the server is loading...' : 'Loading...'}</p>
        </div>
      ) : !user ? (
        <Routes>
          <Route path="*" element={<LoginPage />} />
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
