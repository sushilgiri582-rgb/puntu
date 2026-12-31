import { FormEvent, useState } from 'react';
import { KeyRound, Lock } from 'lucide-react';
import { DOOR_CREDENTIALS, PRIVATE_DESTINATION } from '../types/journey';

interface DoorAuthModalProps {
  open: boolean;
  onUnlock: () => void;
  onCancel: () => void;
}

export function DoorAuthModal({ open, onUnlock, onCancel }: DoorAuthModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (
      username.trim().toLowerCase() === DOOR_CREDENTIALS.username.toLowerCase() &&
      password.trim() === DOOR_CREDENTIALS.password
    ) {
      setError('');
      onUnlock();
    } else {
      setError('Incorrect username or password. Please try again.');
      setShaking(true);
      window.setTimeout(() => setShaking(false), 380);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/58"
      role="dialog"
      aria-modal="true"
      aria-label="Private entrance unlock"
    >
      <form
        onSubmit={handleSubmit}
        className={`w-full max-w-sm rounded-xl bg-[#101624] border border-amber-200/25 p-7 text-slate-100 shadow-2xl transition-transform ${
          shaking ? 'translate-x-2' : 'translate-x-0'
        }`}
      >
        <div className="flex items-center gap-2.5 text-amber-300">
          <KeyRound className="w-5 h-5" />
          <span className="text-xs font-medium tracking-wide">Private Door Unlock</span>
        </div>

        <h2 className="mt-2 font-display text-3xl font-semibold text-white">Welcome Home</h2>
        <p className="mt-1 text-xs text-slate-400">
          {PRIVATE_DESTINATION.line1} · {PRIVATE_DESTINATION.line2}
        </p>

        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">Username</span>
            <input
              type="text"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              className="w-full rounded-lg bg-[#192236] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-300/70"
            />
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-300 mb-1.5">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-lg bg-[#192236] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-300/70"
            />
          </label>
        </div>

        {error && (
          <p className="mt-3 text-xs text-rose-300" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-lg border border-white/15 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors"
          >
            Back
          </button>
          <button
            type="submit"
            className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-amber-300 py-2.5 text-sm font-semibold text-[#111521] hover:bg-amber-200 transition-colors"
          >
            <Lock className="w-4 h-4" />
            Unlock Door
          </button>
        </div>
      </form>
    </div>
  );
}
