import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, LogOut, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RecoveryKeyModal } from './RecoveryKeyModal';

export function Navbar() {
  const { user, logout } = useAuth();
  const [showKeyModal, setShowKeyModal] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/25 transition">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-lg text-white">ContriBook</span>
            </div>
          </Link>

          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-slate-200">{user.name}</p>
                <p className="text-xs text-slate-400">{user.email}</p>
              </div>
              <button
                onClick={() => setShowKeyModal(true)}
                title="Download 16-character Secret Recovery Key"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-emerald-300 hover:text-emerald-200 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span className="hidden xs:inline sm:inline">Secret Key</span>
              </button>
              <button
                onClick={() => {
                  if (window.confirm('Are you sure you want to logout?')) {
                    logout();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </header>
      {showKeyModal && <RecoveryKeyModal onClose={() => setShowKeyModal(false)} />}
    </>
  );
}
