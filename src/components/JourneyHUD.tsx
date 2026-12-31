import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Ticket,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveAnnouncement } from '../audio/AudioEngine';
import { SimulatedFlightState } from '../data/flightSimulation';
import { DriveCameraMode, RoadTripTelemetry } from '../data/roadTrip';
import {
  CAMERA_MODES,
  CameraMode,
  CHAPTERS,
  ChapterMeta,
  FlightTelemetry,
} from '../types/journey';
import { FlightInfoPanel } from './FlightInfoPanel';
import { RoadTripPanel } from './RoadTripPanel';

interface JourneyHUDProps {
  currentChapter: ChapterMeta;
  chapterIndex: number;
  overallProgress: number;
  cameraMode: CameraMode;
  telemetry: FlightTelemetry | null;
  flightState: SimulatedFlightState | null;
  driveTelemetry: RoadTripTelemetry | null;
  driveCameraMode: DriveCameraMode;
  driveMusicOn: boolean;
  isPaused: boolean;
  soundOn: boolean;
  volume: number;
  activeAnnouncement: ActiveAnnouncement | null;
  departureStageLabel?: string | null;
  transitStageLabel?: string | null;
  showIntro: boolean;
  onTogglePause: () => void;
  onToggleSound: () => void;
  onVolumeChange: (v: number) => void;
  onReplayAnnouncement: () => void;
  onSelectCameraMode: (mode: CameraMode) => void;
  onSelectDriveCamera: (mode: DriveCameraMode) => void;
  onToggleDriveMusic: () => void;
  onRestartDrive: () => void;
  onRestartFlight: () => void;
  onJumpFlightPhase: (phase: 'takeoff' | 'cruise' | 'landing') => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectChapter: (idx: number) => void;
  onSkipToDoor: () => void;
  onJumpToFlight?: () => void;
  onJumpToFinale?: () => void;
  onReplay: () => void;
  onOpenBoardingPass: () => void;
}

export function JourneyHUD({
  currentChapter,
  chapterIndex,
  overallProgress,
  cameraMode,
  telemetry,
  flightState,
  driveTelemetry,
  driveCameraMode,
  driveMusicOn,
  isPaused,
  soundOn,
  volume,
  activeAnnouncement,
  departureStageLabel,
  transitStageLabel,
  showIntro,
  onTogglePause,
  onToggleSound,
  onVolumeChange,
  onReplayAnnouncement,
  onSelectCameraMode,
  onSelectDriveCamera,
  onToggleDriveMusic,
  onRestartDrive,
  onRestartFlight,
  onJumpFlightPhase,
  onPrev,
  onNext,
  onSelectChapter,
  onSkipToDoor,
  onJumpToFlight,
  onJumpToFinale,
  onReplay,
  onOpenBoardingPass,
}: JourneyHUDProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [titleVisible, setTitleVisible] = useState(true);
  const [landmarkIdx, setLandmarkIdx] = useState(0);

  useEffect(() => {
    setLandmarkIdx(0);
    if (showIntro) {
      setTitleVisible(false);
      return;
    }
    setTitleVisible(true);
    const list = currentChapter.landmarks ?? [];
    if (list.length <= 1) {
      const timer = window.setTimeout(() => setTitleVisible(false), 5800);
      return () => window.clearTimeout(timer);
    }

    // Cycle elegantly through real-world landmarks in this scene, then settle softly
    let step = 0;
    let fadeOutTimer: number | null = null;
    let swapTimer: number | null = null;
    const cycle = window.setInterval(() => {
      step += 1;
      if (step >= list.length) {
        window.clearInterval(cycle);
        fadeOutTimer = window.setTimeout(() => setTitleVisible(false), 1800);
        return;
      }
      setTitleVisible(false);
      swapTimer = window.setTimeout(() => {
        setLandmarkIdx(step);
        setTitleVisible(true);
      }, 420);
    }, 4600);

    return () => {
      window.clearInterval(cycle);
      if (fadeOutTimer !== null) window.clearTimeout(fadeOutTimer);
      if (swapTimer !== null) window.clearTimeout(swapTimer);
    };
  }, [currentChapter.id, currentChapter.landmarks, showIntro]);

  const isWorldInteractive =
    !showIntro &&
    !currentChapter.isFinale &&
    !currentChapter.hasDoor &&
    !currentChapter.isStreetView;

  const activeCityLabel = (() => {
    switch (currentChapter.id) {
      case 'ktm-street':
        return 'Kathmandu, Nepal';
      case 'ktm-airport':
        return 'Kathmandu · 2027';
      case 'flight-1':
        return `Leg ${chapterIndex + 1} · KTM → DXB`;
      case 'dubai':
        return `Leg ${chapterIndex + 1} · Dubai, UAE`;
      case 'flight-2':
        return `Leg ${chapterIndex + 1} · DXB → ORD`;
      case 'chicago':
        return `Leg ${chapterIndex + 1} · Chicago, USA`;
      case 'flight-3':
        return `Leg ${chapterIndex + 1} · ORD → FSD`;
      case 'road-trip':
        return `Leg ${chapterIndex + 1} · Sioux Falls → Vermillion`;
      case 'drive':
      case 'door':
        return `Leg ${chapterIndex + 1} · Vermillion, USA`;
      case 'celebration':
        return 'New Year 2027';
      default:
        return currentChapter.shortLabel;
    }
  })();

  const activeStageSubtitle = departureStageLabel ?? transitStageLabel ?? currentChapter.subtitle;

  return (
    <>
      {/* Minimal Cinema Top Bar (hidden during opening splash so hero stays completely unobstructed) */}
      {!showIntro && (
        <header className="fixed top-0 inset-x-0 z-30 flex items-center justify-between gap-4 sm:gap-6 px-4 sm:px-8 py-4 bg-gradient-to-b from-[#04070e]/88 via-[#04070e]/45 to-transparent pointer-events-none">
          <div className="pointer-events-auto shrink-0 flex items-center gap-2.5 min-w-0">
            <span className="font-display text-lg sm:text-2xl font-semibold tracking-wide text-white whitespace-nowrap drop-shadow">
              {activeCityLabel}
            </span>
          </div>

          <nav className="hidden md:flex items-center justify-center gap-3 lg:gap-4 min-w-0 max-w-md lg:max-w-xl px-2 text-xs font-medium text-slate-200/90 pointer-events-auto drop-shadow">
            <span className="tabular-nums text-amber-200 whitespace-nowrap shrink-0">
              Step {currentChapter.index + 1} / {CHAPTERS.length}
            </span>
            <span aria-hidden="true" className="text-white/30 shrink-0">
              ·
            </span>
            <span className="tabular-nums text-sky-300 whitespace-nowrap shrink-0">
              {Math.round(Math.min(100, Math.max(0, overallProgress * 100)))}% to Vermillion
            </span>
            <span aria-hidden="true" className="hidden lg:inline text-white/30 shrink-0">
              ·
            </span>
            <span className="hidden lg:inline truncate whitespace-nowrap">{currentChapter.shortLabel}</span>
          </nav>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 pointer-events-auto">
            <button
              type="button"
              onClick={onOpenBoardingPass}
              className="flex items-center gap-2 rounded-lg bg-[#090f1d]/88 border border-white/18 px-3 sm:px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-[#141f36] transition-colors whitespace-nowrap shrink-0"
            >
              <Ticket className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="hidden sm:inline">Itinerary</span>
            </button>

            <div className="flex items-center gap-2.5 rounded-lg bg-[#090f1d]/88 border border-white/18 px-3 py-2 shrink-0">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-100 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                {soundOn ? (
                  <Volume2 className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 shrink-0 text-slate-300" />
                )}
                <span className="hidden sm:inline">{soundOn ? 'On' : 'Off'}</span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={soundOn ? volume : 0}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  onVolumeChange(v);
                  if (!soundOn && v > 0) onToggleSound();
                }}
                aria-label="Master audio volume"
                className="hidden sm:block w-16 md:w-20 h-1 accent-amber-300 cursor-pointer"
              />
            </div>
          </div>
        </header>
      )}

      {/* Compact Cinematic Destination Title (fades in on arrival, fades out smoothly) */}
      {!showIntro &&
        currentChapter.airportName &&
        !currentChapter.isFinale &&
        !currentChapter.isStreetView && (
        <div
          className={`fixed top-[78px] sm:top-[84px] left-5 sm:left-8 z-10 pointer-events-none max-w-md transition-all duration-1000 ease-out ${
            titleVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1.5'
          }`}
        >
          <div className="rounded-xl bg-[#04070e]/74 border border-white/10 px-3.5 py-2.5 shadow-xl">
            <p className="font-display text-lg sm:text-2xl font-semibold tracking-[0.06em] text-white leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.88)]">
              {currentChapter.landmarks?.[landmarkIdx] ?? currentChapter.airportName}
            </p>
            <p className="mt-0.5 text-[10px] sm:text-[11px] font-medium tracking-[0.22em] text-amber-200/95 drop-shadow">
              {currentChapter.airportCity}
            </p>
            {(currentChapter.airlineLine || currentChapter.operatingLine) && (
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11px] drop-shadow">
                {currentChapter.airlineLine && (
                  <span className="font-mono font-semibold text-white">
                    {currentChapter.airlineLine}
                  </span>
                )}
                {currentChapter.operatingLine && (
                  <span className="font-medium text-amber-200">
                    {currentChapter.operatingLine}
                  </span>
                )}
                {currentChapter.aircraftType && (
                  <span className="text-slate-300">· {currentChapter.aircraftType}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Persistent Corner Location & Announcement Replay Control */}
      {!showIntro &&
        currentChapter.airportName &&
        !currentChapter.isFinale &&
        !currentChapter.isStreetView && (
        <div
          className={`fixed top-[80px] sm:top-[86px] left-5 sm:left-8 z-10 flex items-center gap-2.5 transition-opacity duration-700 ${
            titleVisible ? 'opacity-0 pointer-events-none' : 'opacity-85 pointer-events-auto'
          }`}
        >
          <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-slate-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            {currentChapter.shortLabel}
          </span>
          {currentChapter.announcement && (
            <button
              type="button"
              onClick={onReplayAnnouncement}
              title="Replay announcement"
              aria-label="Replay announcement"
              className="flex items-center gap-1 rounded bg-[#090f1d]/82 border border-white/15 px-2 py-0.5 text-[10px] font-medium text-amber-200 hover:bg-[#141f36] transition-colors"
            >
              <Volume2 className="w-3 h-3" />
              PA
            </button>
          )}
        </div>
      )}

      {/* Subtle Left / Right Spatial PA Speaker Cues (edges only — zero center occlusion) */}
      {!showIntro && activeAnnouncement?.side && (
        <>
          {(activeAnnouncement.side === 'left' || activeAnnouncement.side === 'both') && (
            <div className="fixed left-4 sm:left-6 top-1/2 -translate-y-1/2 z-20 pointer-events-none hidden sm:flex items-center gap-1.5 rounded-lg bg-[#070c17]/86 border border-amber-300/35 px-2.5 py-1.5 shadow-lg">
              <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-[10px] font-mono font-semibold tracking-[0.12em] uppercase text-amber-200">
                PA · L
              </span>
            </div>
          )}
          {(activeAnnouncement.side === 'right' || activeAnnouncement.side === 'both') && (
            <div className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-20 pointer-events-none hidden sm:flex items-center gap-1.5 rounded-lg bg-[#070c17]/86 border border-amber-300/35 px-2.5 py-1.5 shadow-lg">
              <span className="text-[10px] font-mono font-semibold tracking-[0.12em] uppercase text-amber-200">
                PA · R
              </span>
              <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            </div>
          )}
        </>
      )}

      {/* Live Voice PA / Dialogue Subtitle Caption (cleanly clear of bottom-left card, nav panel & dock) */}
      {!showIntro && activeAnnouncement && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 lg:left-auto lg:right-8 lg:translate-x-0 z-20 w-[min(460px,90vw)] pointer-events-none transition-all duration-300 ${
            dockCollapsed ? 'bottom-16' : 'bottom-[260px] lg:bottom-[152px]'
          }`}
        >
          <div className="rounded-xl bg-[#070c17]/92 border border-amber-200/24 px-4 py-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-amber-200/95">
                {activeAnnouncement.speaker}
              </p>
              {activeAnnouncement.side && (
                <span className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold tracking-[0.1em] uppercase text-amber-300/90">
                  <Volume2 className="w-2.5 h-2.5" />
                  {activeAnnouncement.side === 'both'
                    ? 'L + R'
                    : activeAnnouncement.side === 'left'
                      ? 'LEFT'
                      : 'RIGHT'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-100">
              {activeAnnouncement.text}
            </p>
          </div>
        </div>
      )}

      {/* Advanced Airline-Style Simulated Flight Information & Animated Route Map */}
      {!showIntro && currentChapter.isFlight && flightState && (
        <FlightInfoPanel
          state={flightState}
          onRestartFlight={onRestartFlight}
          onJumpFlightPhase={onJumpFlightPhase}
        />
      )}

      {/* Sioux Falls -> Vermillion Realistic In-Car Navigation & Camera Panel */}
      {!showIntro && currentChapter.isRoadTrip && driveTelemetry && (
        <RoadTripPanel
          telemetry={driveTelemetry}
          cameraMode={driveCameraMode}
          musicOn={driveMusicOn}
          onSelectCamera={onSelectDriveCamera}
          onToggleMusic={onToggleDriveMusic}
          onRestartDrive={onRestartDrive}
        />
      )}

      {/* Bottom-Left Chapter Caption & 3D Exploration Hint (dark scrim container, zero overlap with dock) */}
      {!showIntro && !currentChapter.isFinale && !currentChapter.isStreetView && (
        <div
          className={`fixed left-4 sm:left-8 z-20 max-w-[min(420px,92vw)] pointer-events-none transition-all duration-300 ${
            dockCollapsed ? 'bottom-16' : 'bottom-[156px] sm:bottom-[146px]'
          }`}
        >
          <div className="rounded-xl bg-[#04070e]/82 border border-white/12 px-4 py-3 shadow-2xl backdrop-blur-md">
            <p className="text-[11px] font-medium tracking-wide text-amber-200/95">
              {String(chapterIndex + 1).padStart(2, '0')}. {currentChapter.shortLabel}
            </p>
            <h1 className="mt-0.5 font-display text-xl sm:text-2xl font-semibold text-white leading-tight">
              {currentChapter.title}
            </h1>
            <p className="mt-1 text-xs text-slate-200/92 leading-snug">
              {activeStageSubtitle}
            </p>
            {isWorldInteractive && (
              <p className="mt-2 pt-1.5 border-t border-white/10 text-[10px] tracking-[0.14em] uppercase text-slate-300/85">
                Drag to rotate 360° · Scroll to zoom
              </p>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      {!showIntro && (
        <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 z-30 w-[min(980px,96vw)] flex flex-col items-center pointer-events-none">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-2 flex items-center gap-1.5 rounded-lg bg-[#080d18]/94 border border-white/18 px-3.5 py-1.5 text-[11px] font-medium text-slate-200 hover:text-white hover:bg-[#111a2e] transition-colors whitespace-nowrap shadow-lg"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Show Controls
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Hide Controls
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto w-full rounded-xl bg-[#070c17]/94 border border-white/14 px-3.5 sm:px-5 py-2.5 shadow-2xl">
              <div className="w-full h-1 rounded-full bg-white/12 overflow-hidden mb-2.5">
                <div
                  className="h-full bg-amber-300 transition-[width] duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, overallProgress * 100))}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onPrev}
                    disabled={chapterIndex === 0}
                    aria-label="Previous chapter"
                    className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePause}
                    aria-label={isPaused ? 'Resume animation' : 'Pause animation'}
                    className="p-2 rounded-lg bg-amber-300 text-[#111623] hover:bg-amber-200 transition-colors"
                  >
                    {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    disabled={chapterIndex === CHAPTERS.length - 1}
                    aria-label="Next chapter"
                    className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-1">
                  {CHAPTERS.map((ch, idx) => {
                    const active = idx === chapterIndex;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onSelectChapter(idx)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-white/16 text-amber-200'
                            : idx < chapterIndex
                              ? 'text-slate-300 hover:text-white hover:bg-white/5'
                              : 'text-slate-500 hover:text-slate-200 hover:bg-white/5'
                        }`}
                        title={ch.title}
                      >
                        {ch.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {chapterIndex < 2 && onJumpToFlight && (
                    <button
                      type="button"
                      onClick={onJumpToFlight}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-sky-300/35 bg-sky-400/10 text-[11px] font-medium text-sky-200 hover:bg-sky-400/20 transition-colors whitespace-nowrap"
                    >
                      <span>Flight</span>
                    </button>
                  )}
                  {chapterIndex < 9 ? (
                    <button
                      type="button"
                      onClick={onNext}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-amber-200/35 bg-amber-300/12 text-[11px] font-medium text-amber-200 hover:bg-amber-300/22 transition-colors whitespace-nowrap"
                    >
                      <SkipForward className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">Next Stage</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onReplay}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-amber-200/30 text-[11px] font-medium text-amber-200 hover:bg-amber-200/10 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">Replay</span>
                    </button>
                  )}
                  {chapterIndex < 9 && (
                    <button
                      type="button"
                      onClick={onJumpToFinale ?? onSkipToDoor}
                      className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                    >
                      <span>{onJumpToFinale ? 'Finale' : 'Skip to Door'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Camera Mode Switcher for Interactive 3D Airport & Flight Chapters */}
              {currentChapter.airportName &&
                !currentChapter.isFinale &&
                !currentChapter.isStreetView &&
                !currentChapter.isRoadTrip && (
                <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-medium tracking-[0.14em] uppercase text-slate-400">
                    <Camera className="w-3 h-3 text-amber-300/90" />
                    <span>Camera View</span>
                  </div>
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {CAMERA_MODES.map((m) => {
                      const active = cameraMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectCameraMode(m.id)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-amber-300/20 text-amber-200 border border-amber-300/40'
                              : 'text-slate-400 border border-transparent hover:text-slate-100 hover:bg-white/5'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
