import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  LogOut,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';
import { playNotificationSound } from '../utils/sound';

const READ_KEY = 'contribook_read_notifications';
const SOUND_KEY = 'contribook_notification_sound';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
    } catch {
      return new Set();
    }
  });
  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem(SOUND_KEY) !== 'false';
  });

  const knownIdsRef = useRef(new Set());
  const initialLoadRef = useRef(true);
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!user || user.isSuperAdmin) return;
    try {
      const data = await apiRequest('/api/notifications');
      const items = data.notifications || [];
      setNotifications(items);

      const newItems = items.filter(
        (n) => !knownIdsRef.current.has(n.id) && !readIds.has(n.id)
      );

      if (!initialLoadRef.current && newItems.length > 0) {
        if (soundEnabled) {
          playNotificationSound();
        }
        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          const first = newItems[0];
          new Notification(first.title, { body: first.message });
        }
      }

      knownIdsRef.current = new Set(items.map((n) => n.id));
      initialLoadRef.current = false;
    } catch {
      // Ignore transient poll errors
    }
  }, [user, readIds, soundEnabled]);

  useEffect(() => {
    if (!user || user.isSuperAdmin) {
      setNotifications([]);
      initialLoadRef.current = true;
      knownIdsRef.current = new Set();
      return;
    }
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 20000);
    window.addEventListener('focus', fetchNotifications);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', fetchNotifications);
    };
  }, [user, fetchNotifications]);

  useEffect(() => {
    function handleOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  function persistRead(nextSet) {
    setReadIds(nextSet);
    localStorage.setItem(READ_KEY, JSON.stringify([...nextSet].slice(-100)));
  }

  function markAllRead() {
    const next = new Set(readIds);
    notifications.forEach((n) => next.add(n.id));
    persistRead(next);
  }

  function handleNotificationClick(item) {
    const next = new Set(readIds);
    next.add(item.id);
    persistRead(next);
    setShowNotifs(false);
    navigate(`/rooms/${item.roomId}`);
  }

  function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    localStorage.setItem(SOUND_KEY, String(next));
    if (next) playNotificationSound();
  }

  function handleEnableBrowserAlerts() {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }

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

          {user && user.isSuperAdmin ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Super Admin</span>
              </span>
              <button
                type="button"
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
          ) : user && (
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Notification Bell */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifs((prev) => !prev);
                    handleEnableBrowserAlerts();
                  }}
                  aria-label="Notifications"
                  className="relative p-2 rounded-lg text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifs && (
                  <div className="fixed inset-x-3 top-[4.25rem] sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        Notifications
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={toggleSound}
                          title={soundEnabled ? 'Mute notification sound' : 'Unmute notification sound'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          {soundEnabled ? (
                            <Volume2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <VolumeX className="w-4 h-4" />
                          )}
                        </button>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>Mark all read</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          No recent notifications yet.
                        </div>
                      ) : (
                        notifications.map((item) => {
                          const isUnread = !readIds.has(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleNotificationClick(item)}
                              className={`w-full text-left px-4 py-3 hover:bg-slate-800/60 transition cursor-pointer ${
                                isUnread ? 'bg-emerald-500/5' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  className={`text-xs font-semibold ${
                                    isUnread ? 'text-white' : 'text-slate-300'
                                  }`}
                                >
                                  {item.title}
                                </p>
                                {isUnread && (
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-1" />
                                )}
                              </div>
                              <p className="text-xs text-slate-400 mt-0.5">
                                {item.message} · {formatDate(item.createdAt)}
                              </p>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/profile"
                title="Profile & Settings"
                aria-label="Profile & Settings"
                className="inline-flex items-center gap-2 p-2 sm:px-3 sm:py-1.5 rounded-lg text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition"
              >
                <User className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline text-sm font-medium">
                  {user.name}
                </span>
              </Link>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
