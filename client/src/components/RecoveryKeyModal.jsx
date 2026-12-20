import { useState } from 'react';
import { Check, Copy, Download, KeyRound, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function RecoveryKeyModal({ onClose }) {
  const { user, generateRecoveryKey } = useAuth();
  const [recoveryKey, setRecoveryKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerate() {
    setError('');
    setLoading(true);
    try {
      const key = await generateRecoveryKey();
      setRecoveryKey(key);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    const content = [
      'ContriBook Secret Recovery Key',
      '==============================',
      `Account: ${user?.name} (${user?.email})`,
      `Secret Key: ${recoveryKey}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Keep this key safe. Use it with your email on the Forgot Password screen to reset your password.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contribook-recovery-key.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(recoveryKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-400" />
            <h2 className="font-semibold text-white">Secret Recovery Key</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {error}
            </div>
          )}

          {!recoveryKey ? (
            <>
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-300 space-y-1.5">
                <p>
                  Generate a random <strong>16-character Secret Key</strong> to reset your password anytime without needing an admin or email.
                </p>
                {user?.hasRecoveryKey && (
                  <p className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Generating a new key replaces your previous recovery key.</span>
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? 'Generating...'
                    : user?.hasRecoveryKey
                    ? 'Regenerate 16-Char Key'
                    : 'Generate 16-Char Key'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
                <p className="text-xs text-emerald-300 font-medium">
                  Save or download this key now — it will not be shown again:
                </p>
                <p className="text-lg font-mono font-bold tracking-wider text-white bg-slate-950 py-2.5 px-3 rounded-lg border border-slate-800 select-all">
                  {recoveryKey}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download .txt</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
