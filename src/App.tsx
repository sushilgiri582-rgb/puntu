import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { ArrowRight, DoorOpen, MapPin, Play, RotateCcw, SkipForward, Ticket } from 'lucide-react';
import { ActiveAnnouncement, AudioEngine } from './audio/AudioEngine';
import { BoardingPassModal } from './components/BoardingPassModal';
import { DoorAuthModal } from './components/DoorAuthModal';
import { JourneyHUD } from './components/JourneyHUD';
import { StreetViewExperience } from './components/StreetViewExperience';
import {
  computeFlightState,
  evaluateFlightMilestone,
  isFlightChapterId,
} from './data/flightSimulation';
import {
  DriveCameraMode,
  ROAD_TRIP_CUES,
  RoadTripSpeakerRole,
  RoadTripTelemetry,
} from './data/roadTrip';
import { FlightWorldEngine } from './scene3d/FlightWorldEngine';
import {
  CameraMode,
  CHAPTERS,
  FlightTelemetry,
  PRIVATE_DESTINATION,
} from './types/journey';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FlightWorldEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const [showIntro, setShowIntro] = useState(true);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [cameraMode, setCameraMode] = useState<CameraMode>('auto');
  const [driveCameraMode, setDriveCameraMode] = useState<DriveCameraMode>('backseat');
  const [driveMusicOn, setDriveMusicOn] = useState(true);
  const [driveTelemetry, setDriveTelemetry] = useState<RoadTripTelemetry | null>(null);
  const [telemetry, setTelemetry] = useState<FlightTelemetry | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [volume, setVolume] = useState(0.72);
  const [activeAnnouncement, setActiveAnnouncement] = useState<ActiveAnnouncement | null>(null);
  const [boardingOpen, setBoardingOpen] = useState(false);
  const [knocked, setKnocked] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [doorOpening, setDoorOpening] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const currentChapter = CHAPTERS[chapterIndex];
  const overallProgress = (chapterIndex + 1) / CHAPTERS.length;
  const isStreetViewActive = Boolean(currentChapter.isStreetView);
  const firedMilestonesRef = useRef<Set<string>>(new Set());

  const flightState = useMemo(() => {
    if (!telemetry || !isFlightChapterId(currentChapter.id)) return null;
    return computeFlightState(currentChapter.id, telemetry);
  }, [currentChapter.id, telemetry]);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const audio = new AudioEngine({
      onAnnouncementChange: (a) => setActiveAnnouncement(a),
      onSpeakerChange: (role) => {
        const isCarRole =
          role === 'driver' ||
          role === 'passenger1' ||
          role === 'passenger2' ||
          role === 'passenger3' ||
          role === 'gps';
        engineRef.current?.setDriveSpeaker(isCarRole ? (role as RoadTripSpeakerRole) : null);
      },
    });
    audio.setVolume(0.72);
    audioRef.current = audio;

    const container = mountRef.current;
    if (!container) return;

    const engine = new FlightWorldEngine(container, {
      onTelemetry: (t) => {
        setTelemetry(t);
        audioRef.current?.setFlightTelemetry(t);
      },
      onDriveTelemetry: (dtState) => {
        setDriveTelemetry(dtState);
        audioRef.current?.setCarTelemetry(dtState);
      },
      onFireworkBurst: () => audioRef.current?.playFireworkBurst(0.58),
      onDoorOpened: () => {
        setDoorOpening(false);
        setChapterIndex(10);
      },
    });
    engineRef.current = engine;

    const canvas = container.querySelector('canvas');
    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', handleLost);
    canvas?.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', handleLost);
      canvas?.removeEventListener('webglcontextrestored', handleRestored);
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setChapter(currentChapter.id);
    audioRef.current?.setChapter(currentChapter.id);
    firedMilestonesRef.current.clear();
    if (!currentChapter.isFlight) {
      setTelemetry(null);
    }
    if (!currentChapter.isRoadTrip) {
      setDriveTelemetry(null);
      engineRef.current?.setDriveSpeaker(null);
    } else {
      setDriveCameraMode('backseat');
      engineRef.current?.setDriveCameraMode('backseat');
    }
    if (currentChapter.id === 'door') {
      setKnocked(false);
      setAuthOpen(false);
      setDoorOpening(false);
    }
  }, [currentChapter.id, currentChapter.isFlight, currentChapter.isRoadTrip]);

  useEffect(() => {
    if (!flightState || showIntro || !soundOn) return;
    const cue = evaluateFlightMilestone(flightState, firedMilestonesRef.current);
    if (cue) {
      audioRef.current?.queueFlightMilestone(cue.key, cue.speaker, cue.role, cue.text);
    }
  }, [flightState, showIntro, soundOn]);

  // Trigger synchronized American GPS prompts & natural human conversations during road trip
  useEffect(() => {
    if (!driveTelemetry || currentChapter.id !== 'road-trip' || showIntro || !soundOn) return;
    const cue = ROAD_TRIP_CUES.find(
      (c) =>
        !firedMilestonesRef.current.has(c.id) &&
        driveTelemetry.progress >= c.atProgress &&
        driveTelemetry.progress < c.atProgress + 0.08,
    );
    if (cue) {
      firedMilestonesRef.current.add(cue.id);
      audioRef.current?.queueFlightMilestone(cue.id, cue.speaker, cue.role, cue.text);
    }
  }, [driveTelemetry, currentChapter.id, showIntro, soundOn]);

  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    engineRef.current?.setPaused(isPaused || isStreetViewActive);
  }, [isPaused, isStreetViewActive]);

  const handleStartJourney = () => {
    setShowIntro(false);
    setIsPaused(false);
    setSoundOn(true);
    audioRef.current?.setVolume(volume);
    audioRef.current?.setEnabled(true);
    audioRef.current?.setChapter('ktm-street');
    setChapterIndex(0);
    setCameraMode('auto');
  };

  const handleJumpToAirport = () => {
    setShowIntro(false);
    setIsPaused(false);
    if (!soundOn) {
      setSoundOn(true);
      audioRef.current?.setVolume(volume);
      audioRef.current?.setEnabled(true);
    }
    setChapterIndex(1);
    setCameraMode('auto');
  };

  const handleSkipToDoor = useCallback(() => {
    setShowIntro(false);
    setIsPaused(false);
    setChapterIndex(9);
  }, []);

  const handleSelectChapter = useCallback((idx: number) => {
    const safeIdx = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    setShowIntro(false);
    setIsPaused(false);
    setChapterIndex(safeIdx);
    setCameraMode('auto');
  }, []);

  const handleReplay = () => {
    setShowIntro(false);
    setIsPaused(false);
    setKnocked(false);
    setAuthOpen(false);
    setDoorOpening(false);
    setCameraMode('auto');
    setChapterIndex(0);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    audioRef.current?.setEnabled(next);
    if (!next) setActiveAnnouncement(null);
  };

  const handleVolumeChange = (nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setVolume(clamped);
    audioRef.current?.setVolume(clamped);
  };

  const handleReplayAnnouncement = () => {
    if (!soundOn) {
      setSoundOn(true);
      audioRef.current?.setEnabled(true);
    }
    audioRef.current?.replayAnnouncement();
  };

  const handleRestartFlight = () => {
    setIsPaused(false);
    firedMilestonesRef.current.clear();
    audioRef.current?.resetFlightMilestones();
    engineRef.current?.restartFlight();
  };

  const handleJumpFlightPhase = (phase: 'takeoff' | 'cruise' | 'landing') => {
    setIsPaused(false);
    firedMilestonesRef.current.clear();
    audioRef.current?.resetFlightMilestones();
    engineRef.current?.jumpToFlightPhase(phase);
  };

  const handleSelectDriveCamera = (mode: DriveCameraMode) => {
    setDriveCameraMode(mode);
    engineRef.current?.setDriveCameraMode(mode);
  };

  const handleToggleDriveMusic = () => {
    const next = !driveMusicOn;
    setDriveMusicOn(next);
    engineRef.current?.setDriveMusicOn(next);
    audioRef.current?.setCarMusicEnabled(next);
  };

  const handleRestartDrive = () => {
    setIsPaused(false);
    firedMilestonesRef.current.clear();
    audioRef.current?.resetFlightMilestones();
    engineRef.current?.restartRoadTrip();
  };

  const handleKnockDoor = () => {
    if (!audioRef.current?.isEnabled()) {
      setSoundOn(true);
      audioRef.current?.setEnabled(true);
    }
    audioRef.current?.playDoorKnock();
    engineRef.current?.triggerKnock();
    setKnocked(true);
    window.setTimeout(() => {
      setAuthOpen(true);
    }, 760);
  };

  const handleDoorUnlock = () => {
    setAuthOpen(false);
    setDoorOpening(true);
    audioRef.current?.playDoorOpen();
    engineRef.current?.openDoorAndReveal();
  };

  const content = (
    <div className="relative w-full h-full overflow-hidden bg-[#060b16]">
      {/* Google Maps Platform Demo Quota Notice (only shown if quota/auth event fires) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Dedicated Full-Viewport Interactive Three.js / WebGL 3D Canvas (stays warm beneath Street View for smooth crossfades) */}
      <div
        ref={mountRef}
        className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing transition-opacity duration-700 ${
          isStreetViewActive ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        aria-label="Interactive 3D airport and flight world"
      />

      {/* Official Google Maps Street View Layer (Kathmandu Opening & Vermillion Destination) */}
      {isStreetViewActive && MAPS_API_KEY && (
        <StreetViewExperience
          key={currentChapter.id}
          mode={currentChapter.id === 'ktm-street' ? 'kathmandu' : 'vermillion'}
          active={isStreetViewActive}
          paused={showIntro ? true : isPaused}
          onTogglePause={() => setIsPaused((p) => !p)}
          onContinue={() =>
            handleSelectChapter(currentChapter.id === 'ktm-street' ? 1 : 9)
          }
          onContinueLabel={
            currentChapter.id === 'ktm-street'
              ? 'Enter Airport'
              : 'Approach Front Door'
          }
          bottomOffsetClass={showIntro ? 'bottom-0' : 'bottom-[104px]'}
        />
      )}

      {/* Honest fallback if Maps API key is unavailable in the runtime environment */}
      {isStreetViewActive && !MAPS_API_KEY && (
        <div className="fixed inset-0 z-[15] flex flex-col items-center justify-center bg-[#070c17] px-6 text-center">
          <MapPin className="w-8 h-8 text-amber-300" />
          <h2 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-white">
            Google Maps Street View Not Configured
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-300">
            Configure <code className="font-mono text-amber-200">VITE_GOOGLE_MAPS_API_KEY</code> to load official Street View imagery for{' '}
            {currentChapter.id === 'ktm-street' ? 'Kathmandu, Nepal' : 'Vermillion, South Dakota'}.
          </p>
          <button
            type="button"
            onClick={() =>
              handleSelectChapter(currentChapter.id === 'ktm-street' ? 1 : 9)
            }
            className="mt-5 flex items-center gap-2 rounded-lg bg-amber-300 px-5 py-2.5 text-sm font-semibold text-[#111521] hover:bg-amber-200 transition-colors"
          >
            {currentChapter.id === 'ktm-street'
              ? 'Continue to Tribhuvan Airport'
              : 'Proceed to Entrance Door'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b16]/95 p-6 text-center text-slate-100">
          <div className="max-w-md">
            <h2 className="font-display text-3xl font-semibold text-amber-200">
              3D Graphics Paused
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Your browser reset the WebGL context. Reload the page to restore the live 3D airport and flight world.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-amber-300 px-5 py-2.5 text-sm font-semibold text-[#111521] hover:bg-amber-200 transition-colors"
            >
              Reload 3D World
            </button>
          </div>
        </div>
      )}

      {/* Subtle Cinematic Edge Scrims (disabled on Street View so real imagery & Google logos remain crisp) */}
      {!isStreetViewActive && (
        <div className="pointer-events-none fixed inset-0 z-[5] bg-[linear-gradient(to_bottom,rgba(6,10,20,0.42)_0%,transparent_22%,transparent_66%,rgba(5,9,18,0.56)_100%)]" />
      )}

      {/* Minimal Cinema HUD, Camera Controls, Flight Telemetry & Dock */}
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
        activeAnnouncement={activeAnnouncement}
        showIntro={showIntro}
        onTogglePause={() => setIsPaused((p) => !p)}
        onToggleSound={handleToggleSound}
        onVolumeChange={handleVolumeChange}
        onReplayAnnouncement={handleReplayAnnouncement}
        onSelectCameraMode={setCameraMode}
        onSelectDriveCamera={handleSelectDriveCamera}
        onToggleDriveMusic={handleToggleDriveMusic}
        onRestartDrive={handleRestartDrive}
        onRestartFlight={handleRestartFlight}
        onJumpFlightPhase={handleJumpFlightPhase}
        onPrev={() => handleSelectChapter(chapterIndex - 1)}
        onNext={() => handleSelectChapter(chapterIndex + 1)}
        onSelectChapter={handleSelectChapter}
        onSkipToDoor={handleSkipToDoor}
        onReplay={handleReplay}
        onOpenBoardingPass={() => setBoardingOpen(true)}
      />

      {/* Opening Launch Bar — Non-blocking over live Kathmandu Google Street View */}
      {showIntro && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col items-center justify-end pb-10 sm:pb-12 px-6 text-center pointer-events-none bg-[linear-gradient(to_top,rgba(6,10,20,0.82)_0%,rgba(6,10,20,0.38)_55%,transparent_100%)]">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold tracking-[0.24em] text-amber-200/95 drop-shadow">
              NEPAL TO VERMILLION · REAL STREET VIEW & 3D FLIGHTS
            </p>
            <h1 className="mt-1.5 font-display text-4xl sm:text-6xl font-semibold text-white leading-[1.06] drop-shadow-[0_4px_20px_rgba(0,0,0,0.88)] [text-wrap:balance]">
              Kathmandu to Vermillion
            </h1>
            <p className="mt-2 text-sm text-slate-100/90 max-w-lg mx-auto drop-shadow">
              Watch an automatic guided Street View drive through Kathmandu, fly EK 2154 (operated by flydubai FZ 574), EK 235, and UA 2113, and arrive via guided Street View in Vermillion.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 pointer-events-auto">
              <button
                type="button"
                onClick={handleStartJourney}
                className="flex items-center gap-2 rounded-lg bg-amber-300 px-5 py-2.5 text-sm font-semibold text-[#111521] hover:bg-amber-200 transition-colors shadow-xl"
              >
                <Play className="w-4 h-4 fill-current" />
                Begin Guided Journey
              </button>
              <button
                type="button"
                onClick={handleJumpToAirport}
                className="flex items-center gap-1.5 rounded-lg bg-[#090f1d]/90 border border-white/20 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-[#141f36] transition-colors"
              >
                <ArrowRight className="w-4 h-4 text-amber-300" />
                Start at Airport
              </button>
              <button
                type="button"
                onClick={() => setBoardingOpen(true)}
                className="flex items-center gap-2 rounded-lg bg-[#090f1d]/85 border border-white/18 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-[#141f36] transition-colors"
              >
                <Ticket className="w-4 h-4 text-amber-300" />
                Itinerary
              </button>
              <button
                type="button"
                onClick={handleSkipToDoor}
                className="flex items-center gap-1.5 rounded-lg border border-white/18 bg-[#090f1d]/75 px-3.5 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-[#141f36] transition-colors"
              >
                <SkipForward className="w-4 h-4" />
                Door
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Special Door Interactive Prompt (Separate cinematic entrance scene) */}
      {!showIntro && currentChapter.id === 'door' && !authOpen && !doorOpening && (
        <div className="fixed inset-x-0 bottom-32 sm:bottom-36 z-20 flex flex-col items-center justify-center px-4 text-center pointer-events-none">
          <div className="pointer-events-auto">
            <p className="text-xs font-medium tracking-wide text-amber-100/95 drop-shadow">
              {PRIVATE_DESTINATION.line1} · {PRIVATE_DESTINATION.line2}
            </p>
            <p className="mt-0.5 text-[10px] tracking-[0.14em] uppercase text-slate-300/85 drop-shadow">
              Cinematic Entrance Scene
            </p>
            <button
              type="button"
              onClick={handleKnockDoor}
              className="mt-3 flex items-center gap-2.5 rounded-xl bg-amber-300 px-8 py-3.5 font-display text-2xl sm:text-3xl font-bold tracking-wider text-[#131722] shadow-[0_8px_36px_rgba(245,196,95,0.42)] hover:bg-amber-200 active:scale-95 transition-all"
            >
              <DoorOpen className="w-6 h-6" />
              {knocked ? 'KNOCKING...' : 'KNOCK KNOCK'}
            </button>
          </div>
        </div>
      )}

      {/* Emotional New Year 2027 Finale Typography */}
      {!showIntro && currentChapter.id === 'celebration' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between pt-20 pb-32 px-6 text-center pointer-events-none">
          <div className="max-w-4xl">
            <p className="text-xs sm:text-sm tracking-[0.32em] font-medium text-amber-200/95 drop-shadow">
              VERMILLION, SOUTH DAKOTA
            </p>
            <h1 className="mt-2 font-display text-5xl sm:text-7xl md:text-8xl font-semibold tracking-wide text-[#fff7df] drop-shadow-[0_0_38px_rgba(245,196,95,0.65)] leading-[1.02]">
              HAPPY NEW YEAR 2027!
            </h1>
          </div>

          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm tracking-[0.22em] font-semibold text-amber-200 drop-shadow">
              A NEW YEAR, A NEW BEGINNING.
            </p>
            <p className="mt-2 text-xs sm:text-sm text-slate-100/95 tracking-wide drop-shadow">
              MAY YOUR LIFE BE FILLED WITH HAPPINESS, LOVE AND BEAUTIFUL MEMORIES.
            </p>
            <div className="mt-5 pointer-events-auto inline-block">
              <button
                type="button"
                onClick={handleReplay}
                className="flex items-center gap-2 rounded-lg bg-[#090f1d]/90 border border-amber-200/35 px-5 py-2.5 text-xs font-medium text-amber-200 hover:bg-amber-200/15 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay Journey from Kathmandu
              </button>
            </div>
          </div>
        </div>
      )}

      <BoardingPassModal
        open={boardingOpen}
        onClose={() => setBoardingOpen(false)}
        onJumpToLeg={handleSelectChapter}
      />

      <DoorAuthModal
        open={authOpen}
        onUnlock={handleDoorUnlock}
        onCancel={() => {
          setAuthOpen(false);
          setKnocked(false);
        }}
      />
    </div>
  );

  return MAPS_API_KEY ? (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="en"
      region="US"
      libraries={['places', 'streetView', 'geometry']}
    >
      {content}
    </APIProvider>
  ) : (
    content
  );
}
