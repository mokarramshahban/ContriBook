import { Loader2, Server } from 'lucide-react';

export function WakeupBanner({ wakingUp }) {
  if (!wakingUp) return null;

  return (
    <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2.5 text-amber-200 text-sm flex items-center justify-center gap-2">
      <Server className="w-4 h-4 text-amber-400 shrink-0" />
      <span>Please wait, the server is loading...</span>
      <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
    </div>
  );
}
