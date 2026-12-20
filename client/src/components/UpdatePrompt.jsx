import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { pingHealth } from '../api/client';

export function UpdatePrompt() {
  const initialVersionRef = useRef(null);
  const [updatingServer, setUpdatingServer] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkVersion() {
      try {
        const data = await pingHealth();
        if (!active) return;
        setUpdatingServer(false);

        if (data?.version) {
          if (!initialVersionRef.current) {
            initialVersionRef.current = data.version;
          } else if (initialVersionRef.current !== data.version) {
            setUpdateAvailable(true);
          }
        }
      } catch {
        if (active && initialVersionRef.current) {
          setUpdatingServer(true);
        }
      }
    }

    // Detect stale frontend chunks after a new deployment
    const onPreloadError = () => {
      if (active) setUpdateAvailable(true);
    };

    checkVersion();
    const timer = setInterval(checkVersion, 30000);
    window.addEventListener('focus', checkVersion);
    window.addEventListener('vite:preloadError', onPreloadError);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', checkVersion);
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, []);

  if (!updatingServer && !updateAvailable) return null;

  return (
    <div className="fixed bottom-16 sm:bottom-4 right-4 left-4 sm:left-auto z-50 max-w-sm rounded-2xl bg-slate-900 border border-emerald-500/40 shadow-2xl p-3.5 flex items-center justify-between gap-3">
      <div className="text-xs sm:text-sm text-slate-200">
        {updateAvailable ? (
          <span>
            <strong className="text-emerald-400">New update available.</strong>{' '}
            Reload to show the latest version.
          </span>
        ) : (
          <span>Loading new update, please wait...</span>
        )}
      </div>

      {updateAvailable && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reload</span>
        </button>
      )}
    </div>
  );
}
