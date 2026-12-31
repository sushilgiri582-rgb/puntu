import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ArrowRight, DoorOpen, MapPin, Plane, Volume2, VolumeX } from 'lucide-react';
import { ActiveAnnouncement, AudioEngine, SpeechRole } from './audio/AudioEngine';
import { BoardingPassModal } from './components/BoardingPassModal';
import { JourneyHUD } from './components/JourneyHUD';
import { Stage2Login } from './components/Stage2Login';
import { Stage3Finale } from './components/Stage3Finale';
import { StreetViewExperience } from './components/StreetViewExperience';
import {
  computeFlightState,
  evaluateFlightMilestone,
  formatDurationCompact,
  isFlightChapterId,
  SimulatedFlightState,
} from './data/flightSimulation';
import {
  DriveCameraMode,
  ROAD_TRIP_CUES,
  RoadTripSpeakerRole,
  RoadTripTelemetry,
} from './data/roadTrip';
import { FlightWorldEngine } from './scene3d/FlightWorldEngine';
import { CameraMode, CHAPTERS, FlightTelemetry } from './types/journey';
import { soundEngine } from './utils/sound';

type AppStage = 'journey' | 'login' | 'finale';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function isRoadTripRole(role: SpeechRole | null): role is RoadTripSpeakerRole {
  return (
    role === 'driver' ||
    role === 'passenger1' ||
    role === 'passenger2' ||
    role === 'passenger3' ||
    role === 'gps'
  );
}

export default function App() {
  const [stage, setStage] = useState<AppStage>('journey');
  const [showIntro, setShowIntro] = useState(true);
  const [mapsUnavailable, setMapsUnavailable] = useState(!MAPS_API_KEY);

  // Start directly in the interactive 3D Kathmandu airport scene when Maps key isn't configured
  const [chapterIndex, setChapterIndex] = useState(() => (MAPS_API_KEY ? 0 : 1));
  const [isPaused, setIsPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [volume, setVolume] = useState(0.72);
  const [cameraMode, setCameraMode] = useState<CameraMode>('auto');
  const [driveCameraMode, setDriveCameraMode] = useState<DriveCameraMode>('dashboard');
  const [driveMusicOn, setDriveMusicOn] = useState(true);
  const [telemetry, setTelemetry] = useState<FlightTelemetry | null>(null);
  const [flightState, setFlightState] = useState<SimulatedFlightState | null>(null);
  const [driveTelemetry, setDriveTelemetry] = useState<RoadTripTelemetry | null>(null);
  const [activeAnnouncement, setActiveAnnouncement] = useState<ActiveAnnouncement | null>(null);
  const [boardingPassOpen, setBoardingPassOpen] = useState(false);
  const [knocking, setKnocking] = useState(false);
  const [departureStageLabel, setDepartureStageLabel] = useState<string | null>(null);
  const [departurePaCue, setDeparturePaCue] = useState<ActiveAnnouncement | null>(null);
  const [tiaProgress, setTiaProgress] = useState(0);
  const [transitStageLabel, setTransitStageLabel] = useState<string | null>(null);
  const [transitPaCue, setTransitPaCue] = useState<ActiveAnnouncement | null>(null);
  const [transitProgress, setTransitProgress] = useState(0);
  const [roadCaptionCue, setRoadCaptionCue] = useState<ActiveAnnouncement | null>(null);
  const [flightCaptionCue, setFlightCaptionCue] = useState<ActiveAnnouncement | null>(null);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FlightWorldEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const chapterIndexRef = useRef(chapterIndex);
  const stageRef = useRef<AppStage>(stage);
  const isPausedRef = useRef(isPaused);
  const mapsUnavailableRef = useRef(mapsUnavailable);
  const firedFlightKeysRef = useRef<Set<string>>(new Set());
  const firedDriveKeysRef = useRef<Set<string>>(new Set());

  chapterIndexRef.current = chapterIndex;
  stageRef.current = stage;
  isPausedRef.current = isPaused;
  mapsUnavailableRef.current = mapsUnavailable;

  const currentChapter = CHAPTERS[chapterIndex] ?? CHAPTERS[1];

  const overallProgress = useMemo(() => {
    const denom = Math.max(1, CHAPTERS.length - 1);
    const base = chapterIndex / denom;
    if (currentChapter.id === 'ktm-airport') {
      return Math.min(1, (chapterIndex + tiaProgress) / denom);
    }
    if (currentChapter.id === 'dubai' || currentChapter.id === 'chicago') {
      return Math.min(1, (chapterIndex + transitProgress) / denom);
    }
    if (currentChapter.isFlight && telemetry) {
      return Math.min(1, (chapterIndex + telemetry.progress) / denom);
    }
    if (currentChapter.isRoadTrip && driveTelemetry) {
      return Math.min(1, (chapterIndex + driveTelemetry.progress) / denom);
    }
    return Math.min(1, Math.max(0, base));
  }, [
    chapterIndex,
    currentChapter.id,
    currentChapter.isFlight,
    currentChapter.isRoadTrip,
    tiaProgress,
    transitProgress,
    telemetry,
    driveTelemetry,
  ]);

  // Listen for Google Maps quota/auth failures so the app stays gracefully usable
  useEffect(() => {
    const onQuota = () => setMapsUnavailable(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Create persistent AudioEngine + FlightWorldEngine once
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const audio = new AudioEngine({
      onAnnouncementChange: (ann) => setActiveAnnouncement(ann),
      onSpeakerChange: (role) => {
        engineRef.current?.setDriveSpeaker(isRoadTripRole(role) ? role : null);
      },
    });
    audioRef.current = audio;

    const engine = new FlightWorldEngine(container, {
      onTelemetry: (t) => {
        setTelemetry(t);
        const ch = CHAPTERS[chapterIndexRef.current];
        if (!ch || !isFlightChapterId(ch.id)) return;
        const sim = computeFlightState(ch.id, t);
        setFlightState(sim);
        audio.setFlightTelemetry(t);

        // Strict phase guard: cancel early landmark & prior-leg cues on descent/approach, and cancel all ETA/cruise cues immediately at touchdown!
        if (sim.status === 'LANDING' || sim.progress >= 0.87) {
          audio.cancelQueuedAnnouncements([
            'lm-',
            'alt-',
            'cruise-',
            'comfort',
            'eta-',
            'approach',
            'dxb-approach-eta',
          ]);
          setFlightCaptionCue(null);
        } else if (sim.status === 'DESCENDING' || sim.status === 'APPROACH') {
          audio.cancelQueuedAnnouncements(['lm-pashupatinath', 'lm-everest-live']);
          if (ch.id === 'flight-1' && sim.progress >= 0.675 && sim.progress < 0.855) {
            setFlightCaptionCue({
              speaker: 'Captain · Dubai Approach',
              text: `Approaching Dubai (DXB): ${sim.distanceRemainingKm.toLocaleString()} km and approx. ${formatDurationCompact(sim.remainingMin)} remaining.`,
            });
          } else if (ch.id === 'flight-2' && sim.progress >= 0.67 && sim.progress < 0.86) {
            setFlightCaptionCue({
              speaker: "Captain · Chicago O'Hare Approach",
              text: `Approaching Chicago (ORD): ${sim.distanceRemainingKm.toLocaleString()} km and approx. ${formatDurationCompact(sim.remainingMin)} remaining · ETA ${sim.etaLocalClock} ${sim.destTzLabel}.`,
            });
          } else if (ch.id === 'flight-3' && sim.progress >= 0.67 && sim.progress < 0.86) {
            setFlightCaptionCue({
              speaker: 'Captain · Sioux Falls Approach',
              text: `Approaching Sioux Falls (FSD): ${sim.distanceRemainingKm.toLocaleString()} km and approx. ${formatDurationCompact(sim.remainingMin)} remaining · ETA ${sim.etaLocalClock} ${sim.destTzLabel}.`,
            });
          } else {
            setFlightCaptionCue(null);
          }
        } else if (ch.id === 'flight-1') {
          if (sim.progress >= 0.415 && sim.progress < 0.53) {
            const approxAlt = Math.max(1200, Math.round(sim.altitudeFt / 100) * 100);
            setFlightCaptionCue({
              speaker: 'Captain · Pashupatinath Orbit',
              text: `Ladies and gentlemen, we are now passing over Pashupatinath Temple at ${approxAlt.toLocaleString()} feet.`,
            });
          } else if (sim.progress >= 0.56 && sim.progress < 0.67) {
            const approxAlt = Math.max(29000, Math.round(sim.altitudeFt / 100) * 100);
            setFlightCaptionCue({
              speaker: 'Captain · Mount Everest Orbit',
              text: `Ladies and gentlemen, we are now passing Mount Everest at ${approxAlt.toLocaleString()} feet — one of the greatest sights in Nepal.`,
            });
          } else {
            setFlightCaptionCue(null);
          }
        } else {
          setFlightCaptionCue(null);
        }

        // Only lock landmark one-shot keys once audio is actually enabled (never poison muted runs!)
        const isNepalLandmarkWindow =
          ch.id === 'flight-1' &&
          ((sim.progress >= 0.415 && sim.progress < 0.53) ||
            (sim.progress >= 0.56 && sim.progress < 0.67));
        const cue = evaluateFlightMilestone(
          sim,
          isNepalLandmarkWindow && !audio.isEnabled()
            ? new Set(firedFlightKeysRef.current)
            : firedFlightKeysRef.current,
        );
        if (cue) {
          if (cue.key === 'lm-pashupatinath' || cue.key === 'lm-everest-live') {
            audio.announcePriority(cue.key, cue.speaker, cue.role, cue.text, {
              englishOnly: true,
            });
          } else if (cue.key === 'dxb-approach-eta') {
            audio.announcePriority(cue.key, cue.speaker, cue.role, cue.text);
          } else {
            audio.queueFlightMilestone(cue.key, cue.speaker, cue.role, cue.text);
          }
        }
      },
      onDriveTelemetry: (dt) => {
        setDriveTelemetry(dt);
        audio.setCarTelemetry(dt);

        if (dt.progress < 0.02 && firedDriveKeysRef.current.size > 0) {
          firedDriveKeysRef.current.clear();
          setRoadCaptionCue(null);
        }
        // Keep short dialogue subtitle cues visible cleanly even when master sound is muted!
        let activeCue: ActiveAnnouncement | null = null;
        for (let i = ROAD_TRIP_CUES.length - 1; i >= 0; i--) {
          const cue = ROAD_TRIP_CUES[i];
          if (dt.progress >= cue.atProgress && dt.progress < cue.atProgress + 0.075) {
            activeCue = { speaker: cue.speaker, text: cue.text };
            break;
          }
        }
        setRoadCaptionCue(activeCue);
        for (const cue of ROAD_TRIP_CUES) {
          if (dt.progress >= cue.atProgress && !firedDriveKeysRef.current.has(cue.id)) {
            firedDriveKeysRef.current.add(cue.id);
            audio.queueFlightMilestone(`road-${cue.id}`, cue.speaker, cue.role, cue.text);
          }
        }
      },
      onDepartureStage: (status) => {
        if (!status) {
          audio.stopTerminalPa();
          setDepartureStageLabel(null);
          setDeparturePaCue(null);
          setTiaProgress(0);
          return;
        }
        setDepartureStageLabel(status.label);
        setTiaProgress(status.progress);
        if (status.subStepIndex >= 13) {
          // Stop all terminal PA cues cleanly once apron shuttle transfer begins
          audio.stopTerminalPa();
          setDeparturePaCue(null);
        } else if (status.paCue) {
          setDeparturePaCue({
            speaker: status.paCue.speaker,
            text: status.paCue.text,
            side: status.paCue.side,
          });
          audio.playTerminalPaAnnouncement(
            status.paCue.key,
            status.paCue.speaker,
            status.paCue.text,
            status.paCue.side,
          );
        } else {
          setDeparturePaCue(null);
        }
      },
      onTransitStage: (status) => {
        if (!status) {
          audio.stopTerminalPa();
          setTransitStageLabel(null);
          setTransitPaCue(null);
          setTransitProgress(0);
          return;
        }
        setTransitStageLabel(status.label);
        setTransitProgress(status.progress);
        if (status.subStepIndex >= 6) {
          // Stop all DXB/ORD terminal PA cues cleanly once apron shuttle departs
          audio.stopTerminalPa();
          setTransitPaCue(null);
        } else if (status.paCue) {
          setTransitPaCue({
            speaker: status.paCue.speaker,
            text: status.paCue.text,
            side: status.paCue.side,
          });
          audio.playTerminalPaAnnouncement(
            status.paCue.key,
            status.paCue.speaker,
            status.paCue.text,
            status.paCue.side,
          );
        } else {
          setTransitPaCue(null);
        }
      },
      onChapterComplete: (finishedId) => {
        // Non-blocking continuous auto-play: never stalls on audio or loops forever!
        if (isPausedRef.current || stageRef.current !== 'journey') return;
        const currIdx = CHAPTERS.findIndex((c) => c.id === finishedId);
        if (currIdx < 0) return;
        let nextIdx = currIdx + 1;
        // Skip unavailable Street View straight into the next 3D scene (e.g. road-trip -> entrance door)
        while (
          nextIdx < CHAPTERS.length - 1 &&
          CHAPTERS[nextIdx].isStreetView &&
          mapsUnavailableRef.current
        ) {
          nextIdx += 1;
        }
        const target = CHAPTERS[nextIdx];
        if (!target) return;
        if (target.isFinale) {
          setChapterIndex(nextIdx);
          setStage('finale');
        } else {
          setChapterIndex(nextIdx);
        }
      },
      onFireworkBurst: () => {
        audio.playFireworkBurst(0.75);
      },
      onDoorOpened: () => {
        if (stageRef.current === 'journey') {
          setStage('login');
        }
      },
    });
    engineRef.current = engine;

    const initialChapter = CHAPTERS[chapterIndexRef.current] ?? CHAPTERS[1];
    engine.setChapter(initialChapter.id);

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Sync active chapter to 3D engine & audio engine
  useEffect(() => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;

    firedFlightKeysRef.current.clear();
    firedDriveKeysRef.current.clear();
    audio.resetFlightMilestones();
    setTelemetry(null);
    setFlightState(null);
    setDriveTelemetry(null);
    if (currentChapter.id !== 'ktm-airport') {
      setDepartureStageLabel(null);
      setDeparturePaCue(null);
      setTiaProgress(0);
    }
    if (
      currentChapter.id !== 'dubai' &&
      currentChapter.id !== 'chicago' &&
      currentChapter.id !== 'door'
    ) {
      setTransitStageLabel(null);
      setTransitPaCue(null);
      setTransitProgress(0);
    }
    if (currentChapter.id !== 'road-trip') {
      setRoadCaptionCue(null);
    }
    if (!currentChapter.isFlight) {
      setFlightCaptionCue(null);
    }

    engine.setChapter(currentChapter.id);
    if (!showIntro && stage === 'journey') {
      audio.setChapter(currentChapter.id);
    }

    if (currentChapter.id === 'door') {
      engine.resetDoor();
      setKnocking(false);
    }

    if (currentChapter.isFinale && stage === 'journey') {
      setStage('finale');
    }
  }, [currentChapter.id, currentChapter.isFinale, showIntro, stage]);

  // Sync camera, pause, and car music state to engines
  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    engineRef.current?.setDriveCameraMode(driveCameraMode);
  }, [driveCameraMode]);

  useEffect(() => {
    engineRef.current?.setDriveMusicOn(driveMusicOn);
    audioRef.current?.setCarMusicEnabled(driveMusicOn);
  }, [driveMusicOn]);

  useEffect(() => {
    engineRef.current?.setPaused(isPaused || stage !== 'journey');
  }, [isPaused, stage]);

  const handleToggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      audioRef.current?.setEnabled(next);
      if (next && !showIntro && stage === 'journey') {
        audioRef.current?.setChapter(currentChapter.id);
      }
      return next;
    });
  }, [currentChapter.id, showIntro, stage]);

  const handleVolumeChange = useCallback((v: number) => {
    setVolume(v);
    audioRef.current?.setVolume(v);
  }, []);

  const handleBeginJourney = useCallback(() => {
    audioRef.current?.unlock();
    soundEngine.unlock();
    setShowIntro(false);
    if (soundOn) {
      audioRef.current?.setEnabled(true);
      audioRef.current?.setChapter(currentChapter.id);
    }
  }, [currentChapter.id, soundOn]);

  const handleSelectChapter = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    const target = CHAPTERS[clamped];
    if (target.isFinale) {
      setChapterIndex(clamped);
      setStage('finale');
      return;
    }
    setStage('journey');
    setChapterIndex(clamped);
  }, []);

  const handlePrev = useCallback(() => {
    setChapterIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleNext = useCallback(() => {
    setChapterIndex((i) => Math.min(CHAPTERS.length - 1, i + 1));
  }, []);

  const handleRestartFlight = useCallback(() => {
    firedFlightKeysRef.current.clear();
    setFlightCaptionCue(null);
    audioRef.current?.resetFlightMilestones();
    engineRef.current?.restartFlight();
  }, []);

  const handleJumpFlightPhase = useCallback((phase: 'takeoff' | 'cruise' | 'landing') => {
    firedFlightKeysRef.current.clear();
    setFlightCaptionCue(null);
    audioRef.current?.cancelQueuedAnnouncements(['lm-pashupatinath', 'lm-everest-live', 'dxb-approach-eta']);
    audioRef.current?.resetFlightMilestones();
    engineRef.current?.jumpToFlightPhase(phase);
  }, []);

  const handleRestartDrive = useCallback(() => {
    firedDriveKeysRef.current.clear();
    audioRef.current?.resetFlightMilestones();
    engineRef.current?.restartRoadTrip();
  }, []);

  const handleSkipToDoor = useCallback(() => {
    const doorIdx = CHAPTERS.findIndex((c) => c.hasDoor);
    if (doorIdx >= 0) {
      setStage('journey');
      setChapterIndex(doorIdx);
    }
  }, []);

  const handleJumpToFlight = useCallback(() => {
    const flightIdx = CHAPTERS.findIndex((c) => c.id === 'flight-1');
    if (flightIdx >= 0) {
      setStage('journey');
      setChapterIndex(flightIdx);
    }
  }, []);

  const handleJumpToFinale = useCallback(() => {
    const finaleIdx = CHAPTERS.findIndex((c) => c.isFinale);
    if (finaleIdx >= 0) setChapterIndex(finaleIdx);
    setStage('finale');
  }, []);

  const handleKnockDoor = useCallback(() => {
    if (knocking) return;
    setKnocking(true);
    audioRef.current?.playDoorKnock();
    soundEngine.playKnock();
    engineRef.current?.triggerKnock();
    window.setTimeout(() => {
      audioRef.current?.playDoorOpen();
      engineRef.current?.openDoorAndReveal();
      setStage('login');
      setKnocking(false);
    }, 950);
  }, [knocking]);

  const handleReplayJourney = useCallback(() => {
    firedFlightKeysRef.current.clear();
    firedDriveKeysRef.current.clear();
    audioRef.current?.resetFlightMilestones();
    setChapterIndex(mapsUnavailable ? 1 : 0);
    setShowIntro(false);
    setIsPaused(false);
    setStage('journey');
  }, [mapsUnavailable]);

  const streetViewActive =
    stage === 'journey' && !showIntro && Boolean(currentChapter.isStreetView) && !mapsUnavailable;

  const streetViewFallbackActive =
    stage === 'journey' && !showIntro && Boolean(currentChapter.isStreetView) && mapsUnavailable;

  const journeyContent = (
    <main className="relative h-full w-full overflow-hidden bg-[#04070e]">
      {/* Persistent Interactive 3D Three.js World Canvas */}
      <div
        ref={canvasContainerRef}
        className={`absolute inset-0 transition-opacity duration-700 ${
          stage === 'journey' && !streetViewActive && !streetViewFallbackActive
            ? 'opacity-100'
            : 'opacity-20 pointer-events-none'
        }`}
      />

      {/* Official Google Street View Overlay (active only when Google Maps key is available) */}
      {streetViewActive && (
        <div className="fixed inset-0 z-10">
          <StreetViewExperience
            mode={currentChapter.id === 'ktm-street' ? 'kathmandu' : 'vermillion'}
            active={streetViewActive}
            paused={isPaused}
            onTogglePause={() => setIsPaused((p) => !p)}
            onContinue={handleNext}
            onContinueLabel={
              currentChapter.id === 'ktm-street'
                ? 'Continue to Tribhuvan Airport'
                : 'Continue to Entrance Door'
            }
          />
        </div>
      )}

      {/* Normal-flow notice block when Google Maps key isn't configured */}
      {streetViewFallbackActive && (
        <div className="relative z-20 flex h-full w-full flex-col overflow-y-auto bg-gradient-to-b from-[#060c1a]/75 via-[#070f21]/65 to-[#04070e]/90 backdrop-blur-sm">
          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 pt-28 pb-48 sm:px-6 sm:pt-32 sm:pb-52">
            <div className="flex w-full flex-col items-center gap-5 rounded-2xl border border-amber-200/20 bg-[#0b1324]/92 p-7 sm:p-8 text-center shadow-2xl">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-300/15 border border-amber-300/30 text-amber-200">
                <MapPin className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-2">
                <h2 className="font-display text-3xl font-semibold leading-tight text-white">
                  {currentChapter.id === 'ktm-street'
                    ? 'Kathmandu, Nepal'
                    : 'Vermillion, South Dakota'}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {currentChapter.id === 'ktm-street'
                    ? 'Interactive Google Street View requires a Maps API key in this environment. Continue directly into the 3D Tribhuvan International Airport scene.'
                    : 'Interactive Google Street View requires a Maps API key in this environment. Continue directly to the 3D entrance door.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-300 px-6 py-3 text-sm font-semibold text-[#0d121f] hover:bg-amber-200 transition-colors cursor-pointer"
              >
                <span>
                  {currentChapter.id === 'ktm-street'
                    ? 'Enter 3D Kathmandu Airport'
                    : 'Go to Entrance Door'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Vertical-Stack Opening Splash over the live 3D world */}
      {stage === 'journey' && showIntro && (
        <div className="relative z-30 flex h-full w-full flex-col overflow-y-auto bg-[radial-gradient(circle_at_center,rgba(4,7,14,0.28)_0%,rgba(4,7,14,0.78)_100%)]">
          <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 sm:gap-8 px-6 py-16 sm:py-20 text-center">
            <div className="inline-flex items-center gap-2.5 text-xs font-medium tracking-[0.24em] uppercase text-amber-200/95 drop-shadow">
              <Plane className="w-3.5 h-3.5 shrink-0" />
              <span>New Year 2027 · Interactive 3D Journey</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold leading-[1.08] tracking-tight text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.85)]">
              From Kathmandu to Vermillion
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-slate-200/92 leading-relaxed drop-shadow">
              Explore the interactive 3D airports, live flights through Dubai and Chicago, the
              winter SUV drive through South Dakota, and the New Year 2027 surprise waiting inside.
            </p>

            <div className="flex w-full flex-col items-center gap-5 pt-2">
              <div className="flex w-full max-w-md flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 sm:gap-4">
                <button
                  type="button"
                  onClick={handleBeginJourney}
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-amber-300 px-8 py-3.5 text-sm font-semibold text-[#0d121f] shadow-[0_0_32px_rgba(252,211,77,0.45)] hover:bg-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Begin 3D Journey</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-[#090f1d]/75 backdrop-blur-md px-6 py-3.5 text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {soundOn ? (
                    <>
                      <Volume2 className="w-4 h-4 shrink-0 text-amber-300" />
                      <span>Sound On</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-4 h-4 shrink-0 text-slate-300" />
                      <span>Sound Off</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setStage('login')}
                className="px-3 py-1.5 text-xs font-medium text-slate-200/90 hover:text-amber-200 underline underline-offset-4 transition-colors cursor-pointer"
              >
                Skip to Login
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Knock Knock Entrance Action on the 3D Door Chapter */}
      {stage === 'journey' && !showIntro && currentChapter.hasDoor && (
        <div className="fixed bottom-56 sm:bottom-44 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={handleKnockDoor}
            disabled={knocking}
            className="anim-knock-glow inline-flex items-center gap-2.5 rounded-full bg-amber-300 px-8 py-3.5 text-sm font-semibold text-[#111521] hover:bg-amber-200 disabled:opacity-75 transition-colors cursor-pointer shadow-2xl whitespace-nowrap"
          >
            <DoorOpen className="w-5 h-5 shrink-0" />
            <span>{knocking ? 'Knocking...' : 'Knock Knock & Unlock'}</span>
          </button>
        </div>
      )}

      {/* Interactive 3D Journey HUD (Chapters, FlightInfoPanel, RoadTripPanel, Camera Modes, Audio) */}
      {stage === 'journey' && (
        <JourneyHUD
          currentChapter={currentChapter}
          chapterIndex={chapterIndex}
          overallProgress={overallProgress}
          cameraMode={cameraMode}
          telemetry={telemetry}
          flightState={flightState}
          driveTelemetry={driveTelemetry}
          driveCameraMode={driveCameraMode}
          driveMusicOn={driveMusicOn}
          isPaused={isPaused}
          soundOn={soundOn}
          volume={volume}
          activeAnnouncement={
            activeAnnouncement ??
            (currentChapter.id === 'ktm-airport'
              ? departurePaCue
              : currentChapter.id === 'dubai' || currentChapter.id === 'chicago'
                ? transitPaCue
                : currentChapter.isFlight
                  ? flightCaptionCue
                  : currentChapter.isRoadTrip
                    ? roadCaptionCue
                    : null)
          }
          departureStageLabel={currentChapter.id === 'ktm-airport' ? departureStageLabel : null}
          transitStageLabel={
            currentChapter.id === 'dubai' ||
            currentChapter.id === 'chicago' ||
            currentChapter.id === 'door'
              ? transitStageLabel
              : null
          }
          showIntro={showIntro}
          onTogglePause={() => setIsPaused((p) => !p)}
          onToggleSound={handleToggleSound}
          onVolumeChange={handleVolumeChange}
          onReplayAnnouncement={() => audioRef.current?.replayAnnouncement()}
          onSelectCameraMode={setCameraMode}
          onSelectDriveCamera={setDriveCameraMode}
          onToggleDriveMusic={() => setDriveMusicOn((m) => !m)}
          onRestartDrive={handleRestartDrive}
          onRestartFlight={handleRestartFlight}
          onJumpFlightPhase={handleJumpFlightPhase}
          onPrev={handlePrev}
          onNext={handleNext}
          onSelectChapter={handleSelectChapter}
          onSkipToDoor={handleSkipToDoor}
          onJumpToFlight={handleJumpToFlight}
          onJumpToFinale={handleJumpToFinale}
          onReplay={handleReplayJourney}
          onOpenBoardingPass={() => setBoardingPassOpen(true)}
        />
      )}

      {/* Boarding Pass / Itinerary Reference Modal */}
      <BoardingPassModal
        open={stage === 'journey' && boardingPassOpen}
        onClose={() => setBoardingPassOpen(false)}
        onJumpToLeg={handleSelectChapter}
      />

      {/* Stage 2: Frosted-Glass Login Flow */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          stage === 'login' ? 'opacity-100 z-40' : 'opacity-0 pointer-events-none z-0'
        }`}
      >
        {stage === 'login' && (
          <Stage2Login
            onSuccess={() => setStage('finale')}
            onReplayFlight={handleReplayJourney}
          />
        )}
      </div>

      {/* Stage 3: Happy New Year 2027 Neon Flower & Fireworks Finale */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          stage === 'finale' ? 'opacity-100 z-40' : 'opacity-0 pointer-events-none z-0'
        }`}
      >
        {stage === 'finale' && (
          <Stage3Finale
            soundOn={soundOn}
            onToggleSound={handleToggleSound}
            onReplayJourney={handleReplayJourney}
          />
        )}
      </div>
    </main>
  );

  if (MAPS_API_KEY && !mapsUnavailable) {
    return <APIProvider apiKey={MAPS_API_KEY}>{journeyContent}</APIProvider>;
  }

  return journeyContent;
}
