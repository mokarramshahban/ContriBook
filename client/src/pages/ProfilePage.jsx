import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Pencil,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RecoveryKeyModal } from '../components/RecoveryKeyModal';

export function ProfilePage() {
  const { user, updateProfile, changePassword, logout } = useAuth();

  // Profile details state
  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Password state
  const [editingPassword, setEditingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passSaving, setPassSaving] = useState(false);
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  // Recovery key modal
  const [showKeyModal, setShowKeyModal] = useState(false);

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    setProfileSaving(true);
    try {
      await updateProfile(name.trim(), email.trim());
      setProfileMsg('Profile updated successfully.');
      setEditingProfile(false);
    } catch (err) {
      setProfileErr(err.message);
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPassErr('');
    setPassMsg('');

    if (newPassword !== confirmPassword) {
      setPassErr('New passwords do not match');
      return;
    }

    setPassSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg('Password changed successfully.');
      setEditingPassword(false);
    } catch (err) {
      setPassErr(err.message);
    } finally {
      setPassSaving(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-5">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-400 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Rooms</span>
        </Link>
        <h1 className="text-2xl font-bold text-white">Account &amp; Profile</h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage your name, email, password, and secret recovery key.
        </p>
      </div>

      {/* Profile Details */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="font-semibold text-white">Profile Details</h2>
          </div>
          {!editingProfile && (
            <button
              type="button"
              onClick={() => {
                setName(user?.name || '');
                setEmail(user?.email || '');
                setProfileErr('');
                setProfileMsg('');
                setEditingProfile(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}
        </div>

        {profileMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{profileMsg}</span>
          </div>
        )}
        {profileErr && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {profileErr}
          </div>
        )}

        {!editingProfile ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <p className="text-xs text-slate-400">Full Name</p>
              <p className="font-medium text-white mt-0.5">{user?.name}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <p className="text-xs text-slate-400">Email Address</p>
              <p className="font-medium text-white mt-0.5 break-all">{user?.email}</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingProfile(false);
                  setProfileErr('');
                }}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={profileSaving}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                {profileSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Change Password */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-sky-400 shrink-0" />
            <h2 className="font-semibold text-white">Password</h2>
          </div>
          {!editingPassword ? (
            <button
              type="button"
              onClick={() => {
                setPassErr('');
                setPassMsg('');
                setEditingPassword(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Change</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-400 cursor-pointer"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPasswords ? 'Hide' : 'Show'}</span>
            </button>
          )}
        </div>

        {passMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{passMsg}</span>
          </div>
        )}
        {passErr && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {passErr}
          </div>
        )}

        {!editingPassword ? (
          <p className="text-xs text-slate-400">
            Update your account password anytime.
          </p>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Current Password
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  New Password
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">
                  Confirm New
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingPassword(false);
                  setPassErr('');
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={passSaving}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                {passSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Secret Recovery Key */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="font-semibold text-white">16-Char Secret Key</h2>
            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium whitespace-nowrap ${
                user?.hasRecoveryKey
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {user?.hasRecoveryKey ? 'Active' : 'Not generated'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Used to reset your password on the Sign In screen if you ever forget it.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyModal(true)}
          className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 shrink-0 cursor-pointer self-start sm:self-center"
        >
          {user?.hasRecoveryKey ? 'Regenerate Key' : 'Generate & Download Key'}
        </button>
      </section>

      {/* Sign Out */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-white">Session</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Signed in as {user?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Are you sure you want to logout?')) {
              logout();
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 shrink-0 cursor-pointer self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </section>

      {showKeyModal && <RecoveryKeyModal onClose={() => setShowKeyModal(false)} />}
    </main>
  );
}
