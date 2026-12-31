import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { NeonFlowerCanvas, NeonFlowerCanvasHandle } from './NeonFlowerCanvas';
import { soundEngine } from '../utils/sound';

interface Stage3FinaleProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onReplayJourney: () => void;
}

function formatDualClock(date: Date, timeZone: string): { time: string; date: string } {
  try {
    const time = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone,
    }).format(date);
    const day = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone,
    }).format(date);
    return { time, date: day };
  } catch {
    return { time: '--:--:--', date: '' };
  }
}

export function Stage3Finale({
  soundOn,
  onToggleSound,
  onReplayJourney,
}: Stage3FinaleProps) {
  const canvasRef = useRef<NeonFlowerCanvasHandle | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const ktmClock = useMemo(() => formatDualClock(now, 'Asia/Kathmandu'), [now]);
  const vermClock = useMemo(() => formatDualClock(now, 'America/Chicago'), [now]);

  const handleLaunchFireworks = () => {
    soundEngine.unlock();
    canvasRef.current?.launchVolley(5);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {/* Pure Pitch-Black Starry Neon Flower & Interactive Fireworks Canvas */}
      <NeonFlowerCanvas ref={canvasRef} />

      {/* Top Glowing Title (pointer-events-none so tapping anywhere bursts fireworks!) */}
      <header className="pointer-events-none absolute top-0 inset-x-0 z-10 flex flex-col items-center px-5 pt-[max(1.5rem,env(safe-area-inset-top))] text-center">
        <p className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.28em] text-[#27edff]/90">
          Tap anywhere for fireworks
        </p>
        <h1 className="mt-1.5 font-display text-4xl sm:text-6xl md:text-7xl font-bold tracking-wide text-white neon-title leading-[1.04]">
          Happy New Year 2027
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm font-medium tracking-[0.24em] uppercase text-amber-200/95">
          For Sanju · From Sushil
        </p>
      </header>

      {/* Dark Frosted-Glass Bottom Card: Dual Clocks + Bilingual Message + Actions */}
      <section className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-3.5 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto mx-auto max-w-2xl rounded-3xl border border-white/15 bg-black/58 backdrop-blur-xl p-4 sm:p-5 shadow-[0_16px_60px_rgba(0,0,0,0.85)]">
          {/* Real-Time Ticking Dual Clocks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-[#27edff]/25 bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#27edff] font-semibold">
                  <Clock className="w-3 h-3 shrink-0" />
                  Kathmandu
                </p>
                <p className="text-[10px] text-slate-400">Asia/Kathmandu · {ktmClock.date}</p>
              </div>
              <span className="font-mono text-sm sm:text-base font-semibold tabular-nums text-white shrink-0">
                {ktmClock.time}
              </span>
            </div>

            <div className="rounded-2xl border border-[#ff4bc8]/25 bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#ff4bc8] font-semibold">
                  <Clock className="w-3 h-3 shrink-0" />
                  Vermillion, SD
                </p>
                <p className="text-[10px] text-slate-400">America/Chicago · {vermClock.date}</p>
              </div>
              <span className="font-mono text-sm sm:text-base font-semibold tabular-nums text-white shrink-0">
                {vermClock.time}
              </span>
            </div>
          </div>

          {/* Heartfelt Bilingual Nepali & English Message Card */}
          <div className="mt-3 rounded-2xl border border-amber-200/18 bg-white/[0.03] px-4 py-3 text-center space-y-1.5">
            <p className="font-nepali text-xs sm:text-sm text-amber-100 leading-relaxed">
              नयाँ वर्ष २०२७ को धेरै-धेरै शुभकामना, सञ्जु! काठमाडौंदेखि भर्मिलियनसम्मको दूरी जति टाढा भए पनि, हाम्रा याद र माया सधैं नजिकै रहिरहोस्।
            </p>
            <p className="text-[11px] sm:text-xs text-slate-200/90 leading-relaxed">
              Happy New Year 2027, Sanju! No matter the miles or time zones between Kathmandu and Vermillion, wishing you endless joy, peace, and unforgettable moments this year. — Always, Sushil
            </p>
          </div>

          {/* Action Buttons */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleLaunchFireworks}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#27edff] via-[#a64aff] to-[#ff4bc8] px-4 py-2 text-xs sm:text-[13px] font-bold text-[#05060f] shadow-[0_0_24px_rgba(166,74,255,0.45)] hover:brightness-110 active:scale-[0.98] transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Launch Fireworks
            </button>

            <button
              type="button"
              onClick={onReplayJourney}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 py-2 text-xs sm:text-[13px] font-medium text-white hover:bg-white/15 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              Replay Journey
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 py-2 text-xs sm:text-[13px] font-medium text-white hover:bg-white/15 transition-colors"
            >
              {soundOn ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#65f5a0]" />
                  Sound On
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  Sound Off
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
