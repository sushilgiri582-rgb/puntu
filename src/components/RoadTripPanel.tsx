import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CornerUpRight,
  Music,
  Navigation,
  RotateCcw,
  VolumeX,
} from 'lucide-react';
import {
  DRIVE_CAMERA_MODES,
  DriveCameraMode,
  ROAD_TRIP_CAST,
  RoadTripTelemetry,
} from '../data/roadTrip';

interface RoadTripPanelProps {
  telemetry: RoadTripTelemetry;
  cameraMode: DriveCameraMode;
  musicOn: boolean;
  onSelectCamera: (mode: DriveCameraMode) => void;
  onToggleMusic: () => void;
  onRestartDrive: () => void;
}

export function RoadTripPanel({
  telemetry,
  cameraMode,
  musicOn,
  onSelectCamera,
  onToggleMusic,
  onRestartDrive,
}: RoadTripPanelProps) {
  const [expanded, setExpanded] = useState(true);

  const activeName =
    telemetry.activeSpeaker === 'gps'
      ? 'Car GPS'
      : telemetry.activeSpeaker
        ? ROAD_TRIP_CAST[telemetry.activeSpeaker].name
        : null;

  return (
    <aside
      aria-label="In-car road trip navigation and camera panel"
      className="fixed top-[76px] sm:top-[82px] right-4 sm:right-7 z-20 w-[min(336px,92vw)] pointer-events-auto"
    >
      <div className="rounded-xl bg-[#070d1a]/92 border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        {/* Top Strip */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-[#0b1325]/95">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold tracking-wider text-white truncate">
                FSD → Vermillion
              </span>
              {telemetry.blinker !== 'none' && (
                <span className="rounded border border-emerald-400/40 bg-emerald-400/15 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-emerald-300 uppercase">
                  {telemetry.blinker === 'left' ? '← Signal' : 'Signal →'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[10px] tracking-[0.09em] text-amber-200/85 uppercase truncate">
              {telemetry.roadName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-white/12 transition-colors shrink-0"
          >
            {expanded ? (
              <>
                Hide <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                Nav <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>
        </div>

        {/* Always-Visible Speed / ETA / Next Turn Strip */}
        <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-white/8 text-[11px] font-mono tabular-nums">
          <span className="text-white font-semibold">
            {telemetry.speedMph} mph <span className="text-slate-400 font-normal">({telemetry.speedKmh} km/h)</span>
          </span>
          <span className="text-sky-200">
            {telemetry.etaMinutes}m · {telemetry.distanceRemainingMi} mi
          </span>
        </div>

        {expanded && (
          <div className="px-3.5 py-3 space-y-3">
            {/* Next GPS Maneuver Card */}
            <div className="rounded-lg bg-[#053328]/85 border border-emerald-400/25 px-3 py-2 flex items-start gap-2.5">
              <CornerUpRight className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold text-emerald-100">
                  In {telemetry.nextDistLabel}
                </p>
                <p className="text-[11px] text-emerald-50/90 leading-snug">
                  {telemetry.nextInstruction}
                </p>
              </div>
            </div>

            {/* Cast / Speaking Indicator */}
            <div className="flex items-center justify-between gap-2 text-[10px] border-b border-white/10 pb-2">
              <div className="flex items-center gap-1.5 text-slate-300">
                <Navigation className="w-3 h-3 text-amber-300" />
                <span>
                  {activeName ? (
                    <>
                      Speaking: <span className="text-amber-200 font-semibold">{activeName}</span>
                    </>
                  ) : (
                    'David · Maya · Sam · Priya'
                  )}
                </span>
              </div>
              <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                {telemetry.isInterior ? 'Cabin Audio' : 'Exterior'}
              </span>
            </div>

            {/* 5 Smooth Car Camera Views */}
            <div>
              <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                <Camera className="w-3 h-3 text-amber-300" />
                <span>Car Camera View</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {DRIVE_CAMERA_MODES.map((m) => {
                  const active = cameraMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectCamera(m.id)}
                      className={`rounded-md px-2 py-1.5 text-[10px] font-medium whitespace-nowrap transition-colors border ${
                        active
                          ? 'bg-amber-300/20 text-amber-200 border-amber-300/45'
                          : 'bg-white/[0.04] text-slate-300 border-white/8 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Infotainment Soft Music Toggle & Replay */}
            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[10px]">
              <button
                type="button"
                onClick={onToggleMusic}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium transition-colors ${
                  musicOn
                    ? 'border-amber-300/35 bg-amber-300/12 text-amber-200'
                    : 'border-white/12 bg-white/5 text-slate-400 hover:text-slate-200'
                }`}
              >
                {musicOn ? <Music className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                {musicOn ? 'Radio On' : 'Radio Off'}
              </button>
              <button
                type="button"
                onClick={onRestartDrive}
                className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-medium transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Restart Drive
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
