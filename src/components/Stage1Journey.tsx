import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SCENE_DURATION_MS, SCENES } from '../data/scenes';
import { soundEngine } from '../utils/sound';

interface Stage1JourneyProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onSkipToLogin: () => void;
  onKnockUnlock: () => void;
}

function formatZoneTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone,
    }).format(date);
  } catch {
    return '--:--:--';
  }
}

export function Stage1Journey({
  soundOn,
  onToggleSound,
  onSkipToLogin,
  onKnockUnlock,
}: Stage1JourneyProps) {
  const [started, setStarted] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [knocking, setKnocking] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeScene = SCENES[sceneIdx];

  // Real-time ticking clock for the shifting timezone badge
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Gentle auto-advance every 7 seconds when playing (stops on Scene 8 doorstep)
  useEffect(() => {
    if (!started || paused || sceneIdx >= SCENES.length - 1) return;
    const timer = window.setTimeout(() => {
      setSceneIdx((prev) => Math.min(SCENES.length - 1, prev + 1));
    }, SCENE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [started, paused, sceneIdx]);

  // Subtle chime on scene change when sound is enabled
  useEffect(() => {
    if (!started || !soundOn) return;
    soundEngine.playSceneChime(sceneIdx);
  }, [sceneIdx, started, soundOn]);

  // Subtle glowing floating particle overlay
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.9 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.15 - Math.random() * 0.34,
      a: 0.2 + Math.random() * 0.55,
      hue: Math.random() > 0.45 ? '255, 224, 150' : '125, 211, 252',
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -8) {
          p.y = canvas.height + 8;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -8) p.x = canvas.width + 8;
        if (p.x > canvas.width + 8) p.x = -8;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${p.a})`;
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    };
    draw();

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const liveClock = useMemo(
    () => formatZoneTime(now, activeScene.timezone),
    [now, activeScene.timezone],
  );

  const handleBegin = () => {
    soundEngine.unlock();
    soundEngine.playSceneChime(0);
    setStarted(true);
    setSceneIdx(0);
    setPaused(false);
  };

  const handleKnock = () => {
    if (knocking) return;
    setKnocking(true);
    soundEngine.unlock();
    soundEngine.playKnock();
    window.setTimeout(() => {
      setKnocking(false);
      onKnockUnlock();
    }, 680);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#04070e]">
      {/* Stacked Crossfading Scene Backgrounds with Ken Burns zoom/pan (or custom videoUrl) */}
      {SCENES.map((scene, idx) => {
        const isActive = idx === sceneIdx;
        return (
          <div
            key={scene.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out ${
              isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {scene.videoUrl ? (
              <video
                src={scene.videoUrl}
                autoPlay
                loop
                muted
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                key={`${scene.id}-${isActive ? 'on' : 'off'}`}
                src={scene.imageUrl}
                alt={scene.title}
                className={`h-full w-full object-cover will-change-transform ${
                  isActive && started ? scene.kenBurns : 'scale-105'
                }`}
              />
            )}
          </div>
        );
      })}

      {/* Floating Ambient Particles */}
      <canvas
        ref={particleCanvasRef}
        className="pointer-events-none absolute inset-0 z-[2]"
      />

      {/* Soft Cinematic Top & Bottom Gradient Scrims */}
      <div className="pointer-events-none absolute inset-0 z-[3] bg-[linear-gradient(to_bottom,rgba(4,7,14,0.68)_0%,rgba(4,7,14,0.12)_28%,rgba(4,7,14,0.16)_60%,rgba(4,7,14,0.86)_100%)]" />

      {/* Opening Splash Screen */}
      {!started ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center bg-[#040814]/45 backdrop-blur-[3px]">
          <div className="max-w-xl anim-fade-up">
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.28em] text-amber-200/95">
              New Year 2027 · For Sanju from Sushil
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-6xl font-semibold leading-[1.06] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
              From Kathmandu to Vermillion
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-md mx-auto">
              Follow every mile, midnight cloud, and shifting clock — from Nepal all the way to your doorstep in South Dakota.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleBegin}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-amber-300 px-7 py-3.5 text-sm font-semibold text-[#0b1020] shadow-[0_0_32px_rgba(252,211,77,0.45)] hover:bg-amber-200 active:scale-[0.98] transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                Begin the Journey
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 backdrop-blur-md px-5 py-3 text-sm font-medium text-white hover:bg-white/15 transition-colors"
              >
                {soundOn ? (
                  <>
                    <Volume2 className="w-4 h-4 text-amber-200" />
                    Sound On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-slate-300" />
                    Sound Off
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Top Bar: Location Pill Badge + Live Shifting Timezone Clock */}
          <header className="absolute top-0 inset-x-0 z-10 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#070d1b]/65 backdrop-blur-md px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-white shadow-lg">
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate max-w-[190px] sm:max-w-none">
                {activeScene.locationBadge}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/25 bg-[#071126]/70 backdrop-blur-md px-3 py-1.5 text-[11px] font-mono tabular-nums text-sky-100 shadow-lg">
                <Clock className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>{liveClock}</span>
                <span className="text-sky-300/90 font-semibold">{activeScene.tzLabel}</span>
                <span className="hidden sm:inline text-slate-400">({activeScene.tzOffset})</span>
              </div>

              <button
                type="button"
                onClick={onSkipToLogin}
                className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#070d1b]/65 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-slate-100 hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                <span className="hidden sm:inline">Skip to Login</span>
                <span className="sm:hidden">Skip</span>
                <SkipForward className="w-3 h-3 text-amber-300" />
              </button>
            </div>
          </header>

          {/* Bottom Dynamic Caption Card + Playback Controls */}
          <div className="absolute inset-x-0 bottom-0 z-10 px-4 sm:px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto max-w-2xl space-y-3">
              {/* Subtitle / Caption Glass Card */}
              <div
                key={activeScene.id}
                className="anim-fade-up rounded-2xl border border-white/18 bg-[#070e1d]/68 backdrop-blur-xl p-4 sm:p-5 shadow-2xl"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-200/90">
                    Stop {activeScene.id} of {SCENES.length}
                  </span>
                  <span className="text-[11px] font-mono text-sky-200/90">
                    {activeScene.tzLabel} · {activeScene.tzOffset}
                  </span>
                </div>

                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-white leading-tight">
                  {activeScene.title}
                </h2>
                <p className="mt-1 text-xs sm:text-sm font-medium text-amber-100/95">
                  {activeScene.flightLine}
                </p>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-300">
                  {activeScene.detailLine}
                </p>
                <p className="mt-2.5 text-xs sm:text-sm italic text-slate-200/90 leading-relaxed">
                  “{activeScene.caption}”
                </p>

                {activeScene.isDoorstep && (
                  <button
                    type="button"
                    onClick={handleKnock}
                    className={`mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-amber-300 px-7 py-3 text-sm font-bold text-[#0b1020] hover:bg-amber-200 active:scale-[0.98] transition-all anim-knock-glow ${
                      knocking ? 'scale-95' : ''
                    }`}
                  >
                    {knocking ? 'Knocking...' : 'Knock & Unlock →'}
                  </button>
                )}
              </div>

              {/* Compact Progress Bar + Controls Bar */}
              <div className="rounded-full border border-white/15 bg-[#060c1a]/75 backdrop-blur-lg px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSceneIdx((p) => Math.max(0, p - 1))}
                    disabled={sceneIdx === 0}
                    aria-label="Previous scene"
                    className="p-1.5 rounded-full text-slate-200 hover:bg-white/12 disabled:opacity-30 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    aria-label={paused ? 'Resume sequence' : 'Pause sequence'}
                    className="p-1.5 rounded-full bg-amber-300 text-[#0c1222] hover:bg-amber-200 transition-colors"
                  >
                    {paused ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSceneIdx((p) => Math.min(SCENES.length - 1, p + 1))}
                    disabled={sceneIdx === SCENES.length - 1}
                    aria-label="Next scene"
                    className="p-1.5 rounded-full text-slate-200 hover:bg-white/12 disabled:opacity-30 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Clickable Progress Dots */}
                <div className="flex items-center gap-1.5 overflow-x-auto px-1">
                  {SCENES.map((s, i) => {
                    const active = i === sceneIdx;
                    const done = i < sceneIdx;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSceneIdx(i)}
                        aria-label={`Jump to stop ${s.id}: ${s.title}`}
                        className={`relative h-2 rounded-full transition-all overflow-hidden ${
                          active ? 'w-7 sm:w-9 bg-white/25' : done ? 'w-2.5 bg-amber-300/80' : 'w-2 bg-white/25 hover:bg-white/45'
                        }`}
                      >
                        {active && (
                          <span
                            key={`prog-${sceneIdx}-${paused ? 'p' : 'r'}`}
                            className={`block h-full bg-amber-300 ${
                              !paused && sceneIdx < SCENES.length - 1 ? 'anim-progress-fill' : 'w-full'
                            }`}
                            style={{ animationDuration: `${SCENE_DURATION_MS}ms` }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
                  className="p-1.5 rounded-full text-slate-200 hover:bg-white/12 transition-colors shrink-0"
                >
                  {soundOn ? (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
