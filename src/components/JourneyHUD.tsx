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

  return (
    <>
      {/* Minimal Cinema Top Bar */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 pointer-events-none">
        <div className="pointer-events-auto">
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-white whitespace-nowrap drop-shadow">
            Kathmandu · 2027
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-slate-200/90 pointer-events-auto drop-shadow">
          <span className="tabular-nums text-amber-200 whitespace-nowrap">
            {currentChapter.index + 1} / {CHAPTERS.length}
          </span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span className="whitespace-nowrap">{currentChapter.shortLabel}</span>
          {currentChapter.airlineLine && (
            <>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              <span className="font-mono text-white whitespace-nowrap">
                {currentChapter.airlineLine}
              </span>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onOpenBoardingPass}
            className="flex items-center gap-1.5 rounded-lg bg-[#090f1d]/85 border border-white/18 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-[#141f36] transition-colors whitespace-nowrap shrink-0"
          >
            <Ticket className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Itinerary</span>
          </button>

          <div className="flex items-center gap-2 rounded-lg bg-[#090f1d]/88 border border-white/18 px-2.5 py-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-100 hover:text-amber-200 transition-colors whitespace-nowrap"
            >
              {soundOn ? (
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-300" />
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
              className="w-16 sm:w-20 h-1 accent-amber-300 cursor-pointer"
            />
          </div>
        </div>
      </header>

      {/* Compact Cinematic Destination Title (fades in on arrival, fades out smoothly) */}
      {!showIntro &&
        currentChapter.airportName &&
        !currentChapter.isFinale &&
        !currentChapter.isStreetView && (
        <div
          className={`fixed top-[66px] left-5 sm:left-8 z-10 pointer-events-none max-w-md transition-all duration-1000 ease-out ${
            titleVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1.5'
          }`}
        >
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
      )}

      {/* Subtle Persistent Corner Location & Announcement Replay Control */}
      {!showIntro &&
        currentChapter.airportName &&
        !currentChapter.isFinale &&
        !currentChapter.isStreetView && (
        <div
          className={`fixed top-[68px] left-5 sm:left-8 z-10 flex items-center gap-2.5 transition-opacity duration-700 ${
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

      {/* Live Voice PA Announcement Caption (visible only while speaking) */}
      {!showIntro && activeAnnouncement && (
        <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-20 w-[min(620px,90vw)] pointer-events-none transition-opacity duration-500">
          <div className="rounded-lg bg-[#070c17]/90 border border-amber-200/22 px-4 py-2 text-center shadow-lg">
            <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-amber-200/90">
              {activeAnnouncement.speaker}
            </p>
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

      {/* Subtle Bottom-Left Chapter Caption & 3D Exploration Hint */}
      {!showIntro && !currentChapter.isFinale && !currentChapter.isStreetView && (
        <div className="fixed bottom-32 left-5 sm:left-8 z-10 max-w-md pointer-events-none">
          <p className="text-[11px] font-medium tracking-wide text-amber-200/90 drop-shadow">
            {String(chapterIndex + 1).padStart(2, '0')}. {currentChapter.shortLabel}
          </p>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-semibold text-white leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
            {currentChapter.title}
          </h1>
          <p className="mt-1 text-xs text-slate-200/90 leading-snug drop-shadow">
            {currentChapter.subtitle}
          </p>
          {isWorldInteractive && (
            <p className="mt-1.5 text-[10px] tracking-[0.14em] uppercase text-slate-300/80 drop-shadow">
              Drag to rotate 360° · Scroll to zoom
            </p>
          )}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      {!showIntro && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(980px,96vw)] flex flex-col items-center pointer-events-none">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-t-md bg-[#080d18]/92 border border-b-0 border-white/15 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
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
                  {chapterIndex < 9 ? (
                    <button
                      type="button"
                      onClick={onSkipToDoor}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                    >
                      <SkipForward className="w-3 h-3" />
                      <span className="hidden sm:inline">Skip to Door</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onReplay}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-amber-200/30 text-[11px] font-medium text-amber-200 hover:bg-amber-200/10 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span className="hidden sm:inline">Replay</span>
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
