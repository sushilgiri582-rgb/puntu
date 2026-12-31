import { FormEvent, useState } from 'react';
import { Eye, EyeOff, HelpCircle, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { LOGIN_CONFIG } from '../data/scenes';
import { soundEngine } from '../utils/sound';

interface Stage2LoginProps {
  onSuccess: () => void;
  onReplayFlight: () => void;
}

export function Stage2Login({ onSuccess, onReplayFlight }: Stage2LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    const p = password.trim().toLowerCase();

    if (
      u === LOGIN_CONFIG.username.toLowerCase() &&
      p === LOGIN_CONFIG.password.toLowerCase()
    ) {
      setErrorMsg('');
      soundEngine.unlock();
      soundEngine.playUnlockChord();
      onSuccess();
      return;
    }

    setErrorMsg(
      'अरे होइन नि, फेरि प्रयास गर! Oops — check both first names and try again.',
    );
    setShakeKey((k) => k + 1);
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_20%_18%,#1e3a8a_0%,#0f1f4b_38%,#060b1d_76%,#03050c_100%)] px-4 py-8">
      {/* Animated Soft Royal-Blue / Gold / Violet Bokeh Lights */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="anim-bokeh-a absolute -top-24 -left-16 h-72 w-72 sm:h-96 sm:w-96 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="anim-bokeh-b absolute top-1/4 -right-20 h-80 w-80 sm:h-[420px] sm:w-[420px] rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="anim-bokeh-a absolute -bottom-24 left-1/3 h-72 w-72 sm:h-96 sm:w-96 rounded-full bg-amber-300/15 blur-3xl" />
        <div className="anim-bokeh-b absolute bottom-12 right-1/4 h-48 w-48 rounded-full bg-fuchsia-500/15 blur-3xl" />
      </div>

      {/* Frosted-Glass Login Card */}
      <div
        key={shakeKey}
        className={`relative z-10 w-full max-w-md rounded-3xl border border-white/20 bg-white/[0.08] backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_80px_rgba(2,6,23,0.75)] ${
          errorMsg ? 'anim-shake' : 'anim-fade-up'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200/30 bg-amber-300/15 text-amber-200 shadow-inner">
            <Lock className="w-5 h-5" />
          </div>

          <h1 className="mt-4 font-display text-3xl sm:text-4xl font-semibold text-white tracking-wide">
            {LOGIN_CONFIG.title}
          </h1>
          <p className="mt-1.5 text-xs sm:text-[13px] text-blue-100/80 leading-relaxed max-w-xs">
            {LOGIN_CONFIG.subtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="surprise-username"
              className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-100/85 mb-1.5"
            >
              Username
            </label>
            <input
              id="surprise-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="First name"
              autoComplete="off"
              className="w-full rounded-xl border border-white/20 bg-[#07112b]/55 px-4 py-3 text-sm text-white placeholder-blue-200/40 outline-none focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/25 transition-all"
            />
          </div>

          <div>
            <label
              htmlFor="surprise-password"
              className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-100/85 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="surprise-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="First name"
                autoComplete="off"
                className="w-full rounded-xl border border-white/20 bg-[#07112b]/55 pl-4 pr-11 py-3 text-sm text-white placeholder-blue-200/40 outline-none focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/25 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-200/70 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border border-rose-300/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100 font-nepali leading-relaxed"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-200 to-yellow-300 px-5 py-3.5 text-sm font-bold text-[#0b132b] shadow-[0_10px_30px_rgba(252,211,77,0.3)] hover:brightness-105 active:scale-[0.99] transition-all"
          >
            <Sparkles className="w-4 h-4" />
            Unlock New Year 2027
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1.5 text-blue-200/80 hover:text-amber-200 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Need a hint?
          </button>

          <button
            type="button"
            onClick={onReplayFlight}
            className="inline-flex items-center gap-1.5 text-blue-200/80 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay Flight
          </button>
        </div>

        {showHint && (
          <div className="mt-3 rounded-xl border border-sky-200/20 bg-sky-400/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-sky-100 leading-relaxed">
            Use first names only (case-insensitive): <strong className="text-amber-200">Username</strong> is who this surprise is for, and <strong className="text-amber-200">Password</strong> is who created it for you.
          </div>
        )}
      </div>
    </div>
  );
}
