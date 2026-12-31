import { ChapterId, FlightTelemetry } from '../types/journey';
import { RoadTripSpeakerRole, RoadTripTelemetry } from '../data/roadTrip';

export type SpeechRole = 'captain' | 'crew' | 'pa' | RoadTripSpeakerRole;

export type AnnouncementClipId =
  | 'ktm-pa'
  | 'dxb-pa'
  | 'attendant'
  | 'pilot'
  | 'ord-pa'
  | 'fsd-pa'
  | 'arrival-pilot';

export interface ActiveAnnouncement {
  speaker: string;
  text: string;
  side?: 'left' | 'right' | 'both';
}

const CLIP_META: Record<
  AnnouncementClipId,
  { speaker: string; text: string; style: 'terminal' | 'cabin' }
> = {
  'ktm-pa': {
    speaker: 'Tribhuvan Intl PA',
    text: 'Attention passengers. Emirates flight EK 2154, operated by flydubai flight FZ 574, is preparing for departure to Dubai.',
    style: 'terminal',
  },
  'dxb-pa': {
    speaker: 'Dubai Intl PA',
    text: 'Welcome to Dubai International Airport. Connecting passengers travelling to Chicago, please proceed to your departure gate for Emirates flight EK 235.',
    style: 'terminal',
  },
  attendant: {
    speaker: 'Cabin Crew',
    text: 'Good evening, ladies and gentlemen. Welcome aboard. Please fasten your seatbelts and prepare for departure.',
    style: 'cabin',
  },
  pilot: {
    speaker: 'Captain',
    text: 'Good evening, everyone. This is your captain speaking. Welcome aboard. We are preparing for takeoff. Thank you for flying with us.',
    style: 'cabin',
  },
  'ord-pa': {
    speaker: "O'Hare Intl PA",
    text: "Welcome to Chicago O'Hare International Airport. Passengers connecting to Sioux Falls, please check your departure information.",
    style: 'terminal',
  },
  'fsd-pa': {
    speaker: 'Sioux Falls PA',
    text: 'Welcome to Sioux Falls Regional Airport. We hope you enjoyed your journey.',
    style: 'terminal',
  },
  'arrival-pilot': {
    speaker: 'Captain',
    text: 'Ladies and gentlemen, we are approaching Sioux Falls Regional Airport. Thank you for travelling with us, and welcome to South Dakota.',
    style: 'cabin',
  },
};

/**
 * Hybrid Web Audio API sound engine + real server-side Gemini TTS announcements.
 * Never autoplays before user interaction. Supports master volume and ducking.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = false;
  private volume = 0.72;
  private activeChapter: ChapterId | null = null;
  private ambientStops: Array<() => void> = [];
  private musicTimer: number | null = null;
  private sequenceTimers: number[] = [];
  private fireworkTimer: number | null = null;

  // Dynamic flight jet bed references for real-time takeoff/landing roar
  private jetFilter: BiquadFilterNode | null = null;
  private jetNoiseGain: GainNode | null = null;
  private jetHumOsc: OscillatorNode | null = null;
  private jetHumGain: GainNode | null = null;
  private ambientStopTimers: number[] = [];
  private lastFlightBucket = '';
  private firedFlightBuckets = new Set<string>();
  private arrivalAnnouncedForFlight3 = false;
  private touchdownSoundPlayed = false;

  // Car cabin audio nodes (inside/outside EQ shift, engine, road noise, AC fan, blinker, soft music)
  private carFilter: BiquadFilterNode | null = null;
  private carEngineOsc: OscillatorNode | null = null;
  private carEngineGain: GainNode | null = null;
  private carRoadGain: GainNode | null = null;
  private carAcGain: GainNode | null = null;
  private carMusicTimer: number | null = null;
  private carMusicEnabled = true;
  private lastBlinkerTickAt = 0;
  private blinkerTickHigh = true;
  private seatbeltChimePlayed = false;

  // Voice synthesis cache & active playback tracking
  private ttsAvailable: boolean | null = null;
  private ttsProbePromise: Promise<boolean> | null = null;
  private clipCache = new Map<AnnouncementClipId, AudioBuffer>();
  private clipPending = new Map<AnnouncementClipId, Promise<AudioBuffer | null>>();
  private dynamicCache = new Map<string, AudioBuffer>();
  private dynamicPending = new Map<string, Promise<AudioBuffer | null>>();
  private dynamicQueue: Array<{
    key: string;
    speaker: string;
    role: SpeechRole;
    text: string;
  }> = [];
  private firedMilestoneKeys = new Set<string>();
  private isSpeaking = false;
  private lastDynamicFinishedAt = 0;
  private queuePumpTimer: number | null = null;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeAnnouncementKey: string | null = null;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private browserTtsWarned = false;
  private lastTerminalPaAt = 0;
  private playToken = 0;

  private onAnnouncementChange?: (a: ActiveAnnouncement | null) => void;
  private onSpeakerChange?: (role: SpeechRole | null) => void;

  constructor(options?: {
    onAnnouncementChange?: (a: ActiveAnnouncement | null) => void;
    onSpeakerChange?: (role: SpeechRole | null) => void;
  }) {
    this.onAnnouncementChange = options?.onAnnouncementChange;
    this.onSpeakerChange = options?.onSpeakerChange;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = 1.0;
      this.ambientBus.connect(this.masterGain);

      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = 1.15;
      this.voiceBus.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 4);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay policy guard — stays safely silent until user gesture
      });
    }
    this.primeSpeechSynthesis();
    void this.checkTtsAvailability();
  }

  private primeSpeechSynthesis(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (!this.browserTtsWarned) {
        this.browserTtsWarned = true;
        console.warn('[PA] Browser speech synthesis is unavailable; showing PA captions only.');
      }
      return;
    }
    try {
      const synth = window.speechSynthesis;
      synth.getVoices();
      if (synth.paused) {
        synth.resume();
      }
    } catch {
      // Safe guard in restricted iframes/browsers
    }
  }

  private async checkTtsAvailability(): Promise<boolean> {
    if (this.ttsAvailable !== null) return this.ttsAvailable;
    if (this.ttsProbePromise) return this.ttsProbePromise;
    this.ttsProbePromise = (async () => {
      try {
        const res = await fetch('/api/tts/list');
        if (!res.ok) {
          this.ttsAvailable = false;
          return false;
        }
        const data = (await res.json()) as { available?: boolean };
        this.ttsAvailable = data.available !== false;
        return this.ttsAvailable;
      } catch {
        this.ttsAvailable = false;
        return false;
      } finally {
        this.ttsProbePromise = null;
      }
    })();
    return this.ttsProbePromise;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    const target = this.enabled ? Math.max(0.0001, this.volume * 0.72) : 0.0001;
    this.masterGain.gain.setTargetAtTime(target, now, 0.06);
  }

  public getVolume(): number {
    return this.volume;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.unlock();
    }
    if (!this.ctx || !this.masterGain || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.setTargetAtTime(
        enabled ? Math.max(0.0001, this.volume * 0.72) : 0.0001,
        now,
        enabled ? 0.12 : 0.08,
      );
    } catch {
      // safe audio guard
    }

    if (enabled && this.activeChapter) {
      this.startChapterAudio(this.activeChapter);
    } else if (!enabled) {
      this.stopAmbient();
      this.stopVoice();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setChapter(chapter: ChapterId): void {
    if (this.activeChapter === chapter && this.enabled) return;
    this.activeChapter = chapter;
    this.lastFlightBucket = '';
    this.firedFlightBuckets.clear();
    this.arrivalAnnouncedForFlight3 = false;
    this.touchdownSoundPlayed = false;
    this.firedMilestoneKeys.clear();
    this.stopAmbient();
    this.stopVoice();
    if (this.enabled && this.ctx && this.masterGain && this.ctx.state !== 'closed') {
      this.startChapterAudio(chapter);
    }
  }

  /** Reset milestone deduplication when the user replays or jumps flight phase. */
  public resetFlightMilestones(): void {
    this.firedMilestoneKeys.clear();
    this.firedFlightBuckets.clear();
    this.lastFlightBucket = '';
    this.touchdownSoundPlayed = false;
    this.arrivalAnnouncedForFlight3 = false;
    this.lastTerminalPaAt = 0;
    this.dynamicQueue = [];
    this.lastDynamicFinishedAt = 0;
  }

  /**
   * Plays a zone-specific airport terminal PA announcement with spatial left/right
   * chime panning, strict cooldown guard (never overlaps), and automatic Web Speech fallback.
   */
  public playTerminalPaAnnouncement(
    key: string,
    speaker: string,
    text: string,
    side: 'left' | 'right' | 'both' = 'both',
  ): void {
    if (this.firedMilestoneKeys.has(key)) return;
    const nowMs = Date.now();
    // Safe cooldown so rapid stage skips or ticks never overlap terminal PA lines
    if (this.isSpeaking || nowMs - this.lastTerminalPaAt < 6500) {
      return;
    }
    this.firedMilestoneKeys.add(key);
    this.lastTerminalPaAt = nowMs;

    this.onAnnouncementChange?.({ speaker, text, side });
    if (!this.enabled) return;

    this.unlock();
    void this.playDynamicAnnouncement({ key, speaker, role: 'pa', text, side });
  }

  /** Cleanly halt all queued/active terminal PA announcements (e.g. when shuttle transfer starts). */
  public stopTerminalPa(): void {
    this.cancelQueuedAnnouncements(['tia-pa-', 'dxb-pa-', 'ord-pa-']);
  }

  /** Remove stale queued OR active landmark/ETA cues so they never linger into descent or landing. */
  public cancelQueuedAnnouncements(prefixes: string[]): void {
    this.dynamicQueue = this.dynamicQueue.filter(
      (item) => !prefixes.some((p) => item.key.startsWith(p)),
    );
    if (
      this.activeAnnouncementKey &&
      prefixes.some((p) => this.activeAnnouncementKey!.startsWith(p))
    ) {
      this.stopVoice();
    }
  }

  /**
   * Priority one-time callout for guaranteed Nepal landmark orbits & Dubai approach ETA.
   * Preempts older ambient/filler clips so the announcement never silently drops behind a queue lock.
   * Never poisons deduplication when Sound is muted so toggling Sound On mid-orbit still speaks it!
   */
  public announcePriority(
    key: string,
    speaker: string,
    role: SpeechRole,
    text: string,
    options?: { englishOnly?: boolean },
  ): void {
    const englishOnly = options?.englishOnly === true;
    // Always surface visible PA caption immediately even if muted
    this.onAnnouncementChange?.({ speaker, text });
    if (!this.enabled) return;
    if (this.firedMilestoneKeys.has(key)) return;
    this.firedMilestoneKeys.add(key);

    this.unlock();
    // Clear any stale filler speech/queue lock so this landmark callout plays right away
    this.stopVoice();
    this.onAnnouncementChange?.({ speaker, text });

    if (englishOnly) {
      // Strict English-only direct cabin chime + Web Speech (zero network delay, zero Nepali voice/text)
      const token = ++this.playToken;
      this.isSpeaking = true;
      this.activeAnnouncementKey = key;
      this.onSpeakerChange?.(role);
      this.playCabinChime();
      const finish = () => {
        if (token !== this.playToken) return;
        this.activeAnnouncementKey = null;
        this.onAnnouncementChange?.(null);
        this.onSpeakerChange?.(null);
        this.isSpeaking = false;
        this.lastDynamicFinishedAt = Date.now();
        this.pumpDynamicQueue();
      };
      const leadTimer = window.setTimeout(() => {
        if (token !== this.playToken || !this.enabled) return;
        this.speakWithBrowserTts(speaker, text, role, token, finish, undefined, true);
      }, 420);
      this.sequenceTimers.push(leadTimer);
      return;
    }

    void this.playDynamicAnnouncement({ key, speaker, role, text });
  }

  /**
   * Queue a dynamic flight-state or road-trip voice cue.
   * Strictly serialized so two announcements never overlap, and deduplicated per leg.
   */
  public queueFlightMilestone(
    key: string,
    speaker: string,
    role: SpeechRole,
    text: string,
  ): void {
    if (!this.enabled) return;
    if (this.firedMilestoneKeys.has(key)) return;
    this.firedMilestoneKeys.add(key);

    // Keep the queue crisp (drop oldest queued item if user jumps phases rapidly)
    if (this.dynamicQueue.length >= 2) {
      this.dynamicQueue.shift();
    }
    this.dynamicQueue.push({ key, speaker, role, text });
    this.pumpDynamicQueue();
  }

  public setCarMusicEnabled(enabled: boolean): void {
    this.carMusicEnabled = enabled;
    if (this.activeChapter === 'road-trip' && this.enabled) {
      if (enabled && this.carMusicTimer === null) {
        this.startCarSoftMusic();
      } else if (!enabled && this.carMusicTimer !== null) {
        window.clearInterval(this.carMusicTimer);
        this.carMusicTimer = null;
      }
    }
  }

  /**
   * Synchronize interior/exterior acoustic filtering, engine RPM pitch,
   * road/tire noise, AC fan level, and turn-signal clicking with live car state.
   */
  public setCarTelemetry(t: RoadTripTelemetry): void {
    if (!this.enabled || !this.ctx || !this.carFilter || !this.carEngineOsc || !this.carEngineGain || !this.carRoadGain || !this.carAcGain) {
      return;
    }
    const now = this.ctx.currentTime;
    // Muffled cozy interior cabin vs crisper exterior highway air
    this.carFilter.frequency.setTargetAtTime(t.isInterior ? 520 : 2100, now, 0.25);
    this.carEngineOsc.frequency.setTargetAtTime(52 + t.speedMph * 0.72, now, 0.2);
    this.carEngineGain.gain.setTargetAtTime(t.isInterior ? 0.068 : 0.095, now, 0.25);
    this.carRoadGain.gain.setTargetAtTime(
      (t.isInterior ? 0.085 : 0.16) * (0.45 + Math.min(1, t.speedMph / 70) * 0.65),
      now,
      0.25,
    );
    this.carAcGain.gain.setTargetAtTime(t.isInterior ? 0.032 : 0.004, now, 0.25);

    // Authentic mechanical turn-signal relay click synced to active blinker state
    if (t.blinker !== 'none') {
      const nowMs = performance.now();
      if (nowMs - this.lastBlinkerTickAt > 380) {
        this.lastBlinkerTickAt = nowMs;
        this.playTurnSignalClick(this.blinkerTickHigh, t.isInterior);
        this.blinkerTickHigh = !this.blinkerTickHigh;
      }
    }
  }

  /**
   * Synchronize jet engine thrust, landing roar & arrival announcements with live flight phase.
   * Uses canonical phase buckets with one-shot triggers and smooth fade envelopes (zero glitches/loops).
   */
  public setFlightTelemetry(telemetry: FlightTelemetry): void {
    if (
      !this.enabled ||
      !this.ctx ||
      this.ctx.state === 'closed' ||
      !this.jetFilter ||
      !this.jetNoiseGain ||
      !this.jetHumOsc ||
      !this.jetHumGain
    ) {
      return;
    }

    const phase = telemetry.phase;
    const bucket =
      phase.includes('Pushback') || phase.includes('Taxi') || phase.includes('Stand') || phase.includes('Lining')
        ? 'taxi'
        : phase.includes('Takeoff') || phase.includes('Rotate')
          ? 'takeoff'
          : phase.includes('Climb') || phase.includes('Liftoff')
            ? 'climb'
            : phase.includes('Cruise')
              ? 'cruise'
              : phase.includes('Approach') || phase.includes('Descent') || phase.includes('Flare')
                ? 'approach'
                : phase.includes('Touchdown') || phase.includes('Reverse')
                  ? 'touchdown'
                  : phase.includes('Rollout') || phase.includes('Braking')
                    ? 'rollout'
                    : '';

    if (!bucket || bucket === this.lastFlightBucket) return;
    this.lastFlightBucket = bucket;

    const now = this.ctx.currentTime;
    const rampParam = (param: AudioParam, target: number, tc: number) => {
      try {
        param.cancelScheduledValues(now);
        param.setValueAtTime(Math.max(0.0001, param.value), now);
        param.setTargetAtTime(Math.max(0.0001, target), now, tc);
      } catch {
        // Ignore transient Web Audio scheduling errors
      }
    };

    try {
      if (bucket === 'taxi') {
        rampParam(this.jetFilter.frequency, 340, 0.75);
        rampParam(this.jetNoiseGain.gain, 0.13, 0.75);
        rampParam(this.jetHumOsc.frequency, 84, 0.85);
        rampParam(this.jetHumGain.gain, 0.04, 0.75);
      } else if (bucket === 'takeoff') {
        // Smooth one-shot takeoff spool-up + thrust envelope (no abrupt step jump)
        rampParam(this.jetFilter.frequency, 920, 0.9);
        rampParam(this.jetNoiseGain.gain, 0.34, 0.85);
        rampParam(this.jetHumOsc.frequency, 142, 1.0);
        rampParam(this.jetHumGain.gain, 0.088, 0.85);
        if (!this.firedFlightBuckets.has('takeoff-spool')) {
          this.firedFlightBuckets.add('takeoff-spool');
          this.playTakeoffSpool();
        }
      } else if (bucket === 'climb') {
        rampParam(this.jetFilter.frequency, 700, 0.95);
        rampParam(this.jetNoiseGain.gain, 0.27, 0.9);
        rampParam(this.jetHumOsc.frequency, 124, 0.95);
        rampParam(this.jetHumGain.gain, 0.07, 0.9);
      } else if (bucket === 'cruise') {
        rampParam(this.jetFilter.frequency, 450, 1.2);
        rampParam(this.jetNoiseGain.gain, 0.19, 1.15);
        rampParam(this.jetHumOsc.frequency, 102, 1.15);
        rampParam(this.jetHumGain.gain, 0.052, 1.15);
      } else if (bucket === 'approach') {
        rampParam(this.jetFilter.frequency, 510, 0.9);
        rampParam(this.jetNoiseGain.gain, 0.21, 0.9);
        rampParam(this.jetHumOsc.frequency, 95, 0.9);
        rampParam(this.jetHumGain.gain, 0.054, 0.9);
        if (this.activeChapter === 'flight-3' && !this.arrivalAnnouncedForFlight3) {
          this.arrivalAnnouncedForFlight3 = true;
          this.queueVoiceSequence(['arrival-pilot'], 300);
        }
      } else if (bucket === 'touchdown') {
        // Immediately stop prior-leg/cruise/landmark/ETA voice cues on touchdown
        this.cancelQueuedAnnouncements([
          'lm-',
          'alt-',
          'cruise-',
          'comfort',
          'eta-',
          'approach',
          'dxb-approach-eta',
        ]);
        if (!this.touchdownSoundPlayed) {
          this.touchdownSoundPlayed = true;
          this.playTouchdownThump();
        }
        rampParam(this.jetFilter.frequency, 980, 0.35);
        rampParam(this.jetNoiseGain.gain, 0.26, 0.35);
        rampParam(this.jetHumOsc.frequency, 110, 0.5);
        rampParam(this.jetHumGain.gain, 0.058, 0.45);
        if (this.activeChapter === 'flight-3' && !this.arrivalAnnouncedForFlight3) {
          this.arrivalAnnouncedForFlight3 = true;
          this.queueVoiceSequence(['fsd-pa'], 2400);
        }
      } else if (bucket === 'rollout') {
        // Gentle rollout deceleration fade-out toward quiet apron idle
        rampParam(this.jetFilter.frequency, 280, 0.9);
        rampParam(this.jetNoiseGain.gain, 0.075, 0.95);
        rampParam(this.jetHumOsc.frequency, 72, 0.95);
        rampParam(this.jetHumGain.gain, 0.022, 0.95);
      }
    } catch {
      // Safe audio guard
    }
  }

  public playDoorKnock(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const knockTimes = [0, 0.24, 0.52];
    const now = this.ctx.currentTime + 0.02;
    knockTimes.forEach((offset, idx) => {
      this.triggerWoodKnock(now + offset, idx === 1 ? 0.92 : 1.0);
    });
  }

  public playDoorOpen(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;

    const latch = this.ctx.createOscillator();
    const latchGain = this.ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(820, now);
    latch.frequency.exponentialRampToValueAtTime(190, now + 0.06);
    latchGain.gain.setValueAtTime(0.18, now);
    latchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    latch.connect(latchGain).connect(this.masterGain);
    latch.start(now);
    latch.stop(now + 0.09);

    const chord = [293.66, 369.99, 440.0, 587.33, 739.99];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.15 + i * 0.04);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now + 0.15);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 1.8);
      gain.gain.setValueAtTime(0.0001, now + 0.15);
      gain.gain.linearRampToValueAtTime(0.08 / (i * 0.35 + 1), now + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
      osc.connect(filter).connect(gain).connect(this.masterGain);
      osc.start(now + 0.15);
      osc.stop(now + 4.3);
    });
  }

  public playFireworkBurst(intensity = 0.8): void {
    if (!this.ctx || !this.ambientBus || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(115 + Math.random() * 25, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    thumpGain.gain.setValueAtTime(0.2 * intensity, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    thump.connect(thumpGain).connect(this.ambientBus);
    thump.start(now);
    thump.stop(now + 0.5);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100 + Math.random() * 900, now);
    bp.Q.value = 0.9;
    const burstGain = this.ctx.createGain();
    burstGain.gain.setValueAtTime(0.0001, now);
    burstGain.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.02);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    src.connect(bp).connect(burstGain).connect(this.ambientBus);
    src.start(now, Math.random() * 2, 0.7);

    for (let i = 0; i < 4; i++) {
      const t = now + 0.12 + Math.random() * 0.48;
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200 + Math.random() * 1800;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.03 * intensity, t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      crack.connect(hp).connect(cg).connect(this.ambientBus);
      crack.start(t, Math.random() * 2, 0.05);
    }
  }

  public playAirportChime(side: 'left' | 'right' | 'both' = 'both'): void {
    if (!this.ctx || !this.voiceBus || !this.enabled || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 international PA chime
    const panVal = side === 'left' ? -0.58 : side === 'right' ? 0.58 : 0;
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.voiceBus) return;
      const t = now + idx * 0.27;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      if (typeof this.ctx.createStereoPanner === 'function' && panVal !== 0) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.setValueAtTime(panVal, t);
        osc.connect(gain).connect(panner).connect(this.voiceBus);
      } else {
        osc.connect(gain).connect(this.voiceBus);
      }
      osc.start(t);
      osc.stop(t + 0.85);
    });
  }

  public playCabinChime(): void {
    if (!this.ctx || !this.voiceBus || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Classic Boeing cabin "ding-dong" chime
    const notes = [659.25, 523.25];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.voiceBus) return;
      const t = now + idx * 0.34;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(gain).connect(this.voiceBus);
      osc.start(t);
      osc.stop(t + 0.76);
    });
  }

  public replayAnnouncement(): void {
    if (!this.enabled || !this.activeChapter) return;
    this.triggerChapterAnnouncement(this.activeChapter, 150);
  }

  public dispose(): void {
    this.enabled = false;
    this.stopAmbient();
    this.stopVoice();
    if (this.ctx) {
      const ctx = this.ctx;
      const mg = this.masterGain;
      this.ctx = null;
      this.masterGain = null;
      this.ambientBus = null;
      this.voiceBus = null;
      try {
        if (mg && ctx.state !== 'closed') {
          const now = ctx.currentTime;
          mg.gain.cancelScheduledValues(now);
          mg.gain.setValueAtTime(Math.max(0.0001, mg.gain.value), now);
          mg.gain.setTargetAtTime(0.0001, now, 0.03);
        }
        void ctx.close().catch(() => {});
      } catch {
        // already closed
      }
    }
  }

  private playTakeoffSpool(): void {
    if (!this.ctx || !this.ambientBus || !this.enabled || this.ctx.state === 'closed') return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 2.4);
      osc.frequency.exponentialRampToValueAtTime(260, now + 4.2);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.3);
      osc.connect(gain).connect(this.ambientBus);
      osc.start(now);
      osc.stop(now + 4.4);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
    } catch {
      // safe audio guard
    }
  }

  private playTouchdownThump(): void {
    if (!this.ctx || !this.ambientBus || !this.noiseBuffer || !this.enabled || this.ctx.state === 'closed') return;
    try {
      const now = this.ctx.currentTime;
      // Smooth attack/release landing gear thud (zero click)
      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(92, now);
      thud.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.linearRampToValueAtTime(0.26, now + 0.018);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      thud.connect(tg).connect(this.ambientBus);
      thud.start(now);
      thud.stop(now + 0.36);

      // Gentle tire chirp with safe offset & fade
      const chirp = this.ctx.createBufferSource();
      chirp.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1920, now);
      bp.Q.value = 5.5;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.linearRampToValueAtTime(0.11, now + 0.025);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      chirp.connect(bp).connect(cg).connect(this.ambientBus);
      chirp.start(now, 0.2, 0.3);
      chirp.onended = () => {
        try {
          chirp.disconnect();
          bp.disconnect();
          cg.disconnect();
          thud.disconnect();
          tg.disconnect();
        } catch {
          // ignore
        }
      };
    } catch {
      // safe audio guard
    }
  }

  private triggerWoodKnock(startTime: number, strength: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(165 + Math.random() * 14, startTime);
    body.frequency.exponentialRampToValueAtTime(86, startTime + 0.09);
    bodyGain.gain.setValueAtTime(0.55 * strength, startTime);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);
    body.connect(bodyGain).connect(this.masterGain);
    body.start(startTime);
    body.stop(startTime + 0.12);

    const hit = this.ctx.createBufferSource();
    hit.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920 + Math.random() * 140, startTime);
    bp.Q.value = 3.2;
    const hitGain = this.ctx.createGain();
    hitGain.gain.setValueAtTime(0.48 * strength, startTime);
    hitGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.055);
    hit.connect(bp).connect(hitGain).connect(this.masterGain);
    hit.start(startTime, Math.random() * 2, 0.06);
  }

  private startChapterAudio(chapter: ChapterId): void {
    if (!this.ctx || !this.ambientBus || this.ctx.state === 'closed') return;

    switch (chapter) {
      case 'ktm-street':
      case 'drive':
      case 'door':
        // Clean silence on entry & ground chapters — no harsh hiss or static loops
        break;
      case 'ktm-airport':
      case 'dubai':
      case 'chicago':
        // Crisp PA chime + phase-locked airport announcement only (no terminal hiss/static)
        this.triggerChapterAnnouncement(chapter, chapter === 'ktm-airport' ? 1200 : 1100);
        break;
      case 'flight-1':
      case 'flight-2':
      case 'flight-3':
        // Keep real aircraft engine bed + takeoff/landing cues + PA announcements (no cabin wind static)
        this.startJetBed(0.16, 92, 340);
        this.triggerChapterAnnouncement(chapter, 1200);
        break;
      case 'road-trip':
        this.seatbeltChimePlayed = false;
        this.startCarCabinBed();
        if (this.carMusicEnabled) this.startCarSoftMusic();
        if (!this.seatbeltChimePlayed) {
          this.seatbeltChimePlayed = true;
          const chimeTimer = window.setTimeout(() => this.playSeatbeltChime(), 650);
          this.sequenceTimers.push(chimeTimer);
        }
        break;
      case 'celebration':
        this.startCelebrationMusic();
        this.fireworkTimer = window.setInterval(() => {
          this.playFireworkBurst(0.55 + Math.random() * 0.45);
        }, 2200);
        break;
    }
  }

  private triggerChapterAnnouncement(chapter: ChapterId, initialDelayMs: number): void {
    if (chapter === 'ktm-airport') {
      this.queueVoiceSequence(['ktm-pa'], initialDelayMs);
    } else if (chapter === 'dubai') {
      this.queueVoiceSequence(['dxb-pa'], initialDelayMs);
    } else if (chapter === 'chicago') {
      this.queueVoiceSequence(['ord-pa'], initialDelayMs);
    } else if (chapter === 'flight-1' || chapter === 'flight-2') {
      this.queueVoiceSequence(['attendant', 'pilot'], initialDelayMs);
    } else if (chapter === 'flight-3') {
      this.queueVoiceSequence(['attendant'], initialDelayMs);
    }
  }

  private queueVoiceSequence(clips: AnnouncementClipId[], initialDelayMs: number): void {
    const token = ++this.playToken;
    this.clearSequenceTimers();
    this.isSpeaking = true;

    // Prefetch all clips in sequence so transitions between attendant & pilot feel natural
    clips.forEach((id) => void this.fetchAndDecodeClip(id));

    const playAtIndex = async (idx: number) => {
      if (token !== this.playToken || !this.enabled || idx >= clips.length) {
        if (token === this.playToken) {
          this.isSpeaking = false;
          this.lastDynamicFinishedAt = Date.now();
          this.pumpDynamicQueue();
        }
        return;
      }
      const clipId = clips[idx];
      const meta = CLIP_META[clipId];

      // Play authentic chime right before speech
      if (meta.style === 'terminal') this.playAirportChime();
      else this.playCabinChime();

      const buffer = await this.fetchAndDecodeClip(clipId);
      if (token !== this.playToken || !this.enabled) return;

      if (!buffer || !this.ctx || !this.voiceBus) {
        // Seamless Web Speech fallback when server TTS is quota-paused or unavailable
        this.speakWithBrowserTts(meta.speaker, meta.text, meta.style === 'terminal' ? 'pa' : 'captain', token, () => {
          if (token !== this.playToken) return;
          this.onAnnouncementChange?.(null);
          if (idx + 1 < clips.length) {
            const gapTimer = window.setTimeout(() => void playAtIndex(idx + 1), 1200);
            this.sequenceTimers.push(gapTimer);
          } else {
            this.isSpeaking = false;
            this.lastDynamicFinishedAt = Date.now();
            this.pumpDynamicQueue();
          }
        });
        return;
      }

      // Slight wait so chime rings clearly before voice starts
      const startTimer = window.setTimeout(() => {
        if (token !== this.playToken || !this.enabled || !this.ctx || !this.voiceBus) return;
        this.playBufferedVoice(clipId, buffer, token, () => {
          if (token !== this.playToken) return;
          this.onAnnouncementChange?.(null);
          if (idx + 1 < clips.length) {
            const gapTimer = window.setTimeout(() => void playAtIndex(idx + 1), 1600);
            this.sequenceTimers.push(gapTimer);
          } else {
            this.isSpeaking = false;
            this.lastDynamicFinishedAt = Date.now();
            this.pumpDynamicQueue();
          }
        });
      }, 950);
      this.sequenceTimers.push(startTimer);
    };

    const t0 = window.setTimeout(() => void playAtIndex(0), initialDelayMs);
    this.sequenceTimers.push(t0);
  }

  private pumpDynamicQueue(): void {
    if (!this.enabled || this.isSpeaking || this.dynamicQueue.length === 0) return;
    if (this.queuePumpTimer !== null) return;

    const minCooldownMs =
      this.activeChapter === 'road-trip' ? 900 : 2400;
    const elapsed = Date.now() - this.lastDynamicFinishedAt;
    const waitMs = Math.max(0, minCooldownMs - elapsed);

    this.queuePumpTimer = window.setTimeout(() => {
      this.queuePumpTimer = null;
      if (!this.enabled || this.isSpeaking || this.dynamicQueue.length === 0) return;
      const item = this.dynamicQueue.shift();
      if (!item) return;
      void this.playDynamicAnnouncement(item);
    }, waitMs);
  }

  private async playDynamicAnnouncement(item: {
    key: string;
    speaker: string;
    role: SpeechRole;
    text: string;
    side?: 'left' | 'right' | 'both';
  }): Promise<void> {
    const token = ++this.playToken;
    this.isSpeaking = true;
    this.activeAnnouncementKey = item.key;

    const finish = () => {
      if (token !== this.playToken) return;
      this.activeAnnouncementKey = null;
      this.onAnnouncementChange?.(null);
      this.onSpeakerChange?.(null);
      this.isSpeaking = false;
      this.lastDynamicFinishedAt = Date.now();
      this.pumpDynamicQueue();
    };

    const isCarConversation =
      item.role === 'driver' ||
      item.role === 'passenger1' ||
      item.role === 'passenger2' ||
      item.role === 'passenger3';

    // Show caption immediately so text is never delayed while voice initializes
    this.onAnnouncementChange?.({ speaker: item.speaker, text: item.text, side: item.side });
    this.onSpeakerChange?.(item.role);

    // Authentic chimes: spatial terminal PA, aircraft cabin, subtle single GPS ping, or NONE for human car chat
    if (item.role === 'pa') this.playAirportChime(item.side ?? 'both');
    else if (item.role === 'captain' || item.role === 'crew') this.playCabinChime();
    else if (item.role === 'gps') this.playGpsPing();

    const buffer = await this.fetchAndDecodeDynamic(item.role, item.text);
    if (token !== this.playToken || !this.enabled) return;

    if (!buffer || !this.ctx || !this.voiceBus) {
      const leadMs = isCarConversation ? 80 : 480;
      const speechTimer = window.setTimeout(() => {
        if (token !== this.playToken || !this.enabled) return;
        this.speakWithBrowserTts(item.speaker, item.text, item.role, token, finish, item.side);
      }, leadMs);
      this.sequenceTimers.push(speechTimer);
      return;
    }

    const leadMs = isCarConversation ? 120 : item.role === 'gps' ? 280 : 820;
    const startTimer = window.setTimeout(() => {
      if (token !== this.playToken || !this.enabled || !this.ctx || !this.voiceBus) return;
      this.onSpeakerChange?.(item.role);
      this.playCustomBufferedVoice(
        item.speaker,
        item.text,
        item.role === 'pa' ? 'terminal' : 'cabin',
        buffer,
        token,
        finish,
        item.side,
      );
    }, leadMs);
    this.sequenceTimers.push(startTimer);
  }

  private speakWithBrowserTts(
    speaker: string,
    text: string,
    role: SpeechRole,
    token: number,
    onEnded: () => void,
    side?: 'left' | 'right' | 'both',
    englishOnly = false,
  ): void {
    this.onAnnouncementChange?.({ speaker, text, side });
    const synth =
      typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis
        : null;
    if (!synth) {
      if (!this.browserTtsWarned) {
        this.browserTtsWarned = true;
        console.warn('[PA] Browser speech synthesis is unavailable; showing PA captions only.');
      }
      const hideTimer = window.setTimeout(() => {
        if (token === this.playToken) onEnded();
      }, 5200);
      this.sequenceTimers.push(hideTimer);
      return;
    }

    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      if (this.activeUtterance) {
        this.activeUtterance = null;
      }
      if (this.ctx && this.ctx.state !== 'closed' && this.ambientBus) {
        try {
          this.ambientBus.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.35);
        } catch {
          // ignore
        }
      }
      if (token === this.playToken) onEnded();
    };

    const dispatchSpeak = () => {
      if (settled || token !== this.playToken || !this.enabled) return;
      try {
        if (synth.paused) synth.resume();

        const utt = new SpeechSynthesisUtterance(text);
        const voices = synth.getVoices();
        const isNonEnglishRegional = (v: SpeechSynthesisVoice) =>
          /^(ne|hi)\b/i.test(v.lang) || /nepal|hindi|devanagari/i.test(v.name);
        const englishVoice = englishOnly
          ? voices.find((v) => v.lang === 'en-US' && !isNonEnglishRegional(v) && !/google/i.test(v.name)) ||
            voices.find((v) => v.lang === 'en-US' && !isNonEnglishRegional(v)) ||
            voices.find((v) => /^en-(GB|AU|CA|IE|NZ)/i.test(v.lang) && !isNonEnglishRegional(v)) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en') && !isNonEnglishRegional(v))
          : voices.find((v) => v.lang === 'en-US' && !/google/i.test(v.name)) ||
            voices.find((v) => v.lang.startsWith('en')) ||
            voices[0];
        if (englishVoice) utt.voice = englishVoice;
        utt.lang = 'en-US';
        utt.volume = Math.max(0.25, Math.min(1, this.volume));
        if (role === 'captain') {
          utt.rate = 0.94;
          utt.pitch = 0.92;
        } else if (role === 'crew') {
          utt.rate = 0.98;
          utt.pitch = 1.04;
        } else if (role === 'pa') {
          utt.rate = 0.93;
          utt.pitch = 0.98;
        } else {
          utt.rate = 1.0;
          utt.pitch = 1.0;
        }

        if (this.ctx && this.ctx.state !== 'closed' && this.ambientBus) {
          try {
            this.ambientBus.gain.setTargetAtTime(0.45, this.ctx.currentTime, 0.22);
          } catch {
            // ignore
          }
        }

        utt.onend = settle;
        utt.onerror = settle;
        this.activeUtterance = utt;
        synth.speak(utt);

        // Safety timer in case a browser silently drops utterance.onend so the queue never deadlocks
        const maxHoldMs = Math.max(5200, Math.min(14000, text.length * 95 + 2800));
        const guardTimer = window.setTimeout(settle, maxHoldMs);
        this.sequenceTimers.push(guardTimer);
      } catch {
        const fallbackTimer = window.setTimeout(settle, 5200);
        this.sequenceTimers.push(fallbackTimer);
      }
    };

    // Chromium can silently drop the first utterance if synth.cancel() runs synchronously in the same tick
    if (synth.speaking || synth.pending) {
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      const gapTimer = window.setTimeout(dispatchSpeak, 65);
      this.sequenceTimers.push(gapTimer);
    } else {
      dispatchSpeak();
    }
  }

  private async fetchAndDecodeDynamic(
    role: SpeechRole,
    text: string,
  ): Promise<AudioBuffer | null> {
    const cacheKey = `${role}:${text}`;
    const cached = this.dynamicCache.get(cacheKey);
    if (cached) return cached;

    const pending = this.dynamicPending.get(cacheKey);
    if (pending) return pending;

    const promise = (async () => {
      try {
        const available = await this.checkTtsAvailability();
        if (!available) return null;
        const res = await fetch('/api/tts/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role, text }),
        });
        if (res.status === 204 || res.status === 429) {
          this.ttsAvailable = false;
          return null;
        }
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        if (!arrayBuf.byteLength || !this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        if (this.dynamicCache.size >= 40) {
          const first = this.dynamicCache.keys().next().value;
          if (first !== undefined) this.dynamicCache.delete(first);
        }
        this.dynamicCache.set(cacheKey, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.dynamicPending.delete(cacheKey);
      }
    })();

    this.dynamicPending.set(cacheKey, promise);
    return promise;
  }

  private async fetchAndDecodeClip(clipId: AnnouncementClipId): Promise<AudioBuffer | null> {
    const cached = this.clipCache.get(clipId);
    if (cached) return cached;

    const pending = this.clipPending.get(clipId);
    if (pending) return pending;

    const promise = (async () => {
      try {
        const available = await this.checkTtsAvailability();
        if (!available) return null;
        const res = await fetch(`/api/tts/${clipId}`);
        if (res.status === 204 || res.status === 429) {
          this.ttsAvailable = false;
          return null;
        }
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        if (!arrayBuf.byteLength || !this.ctx) return null;
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        this.clipCache.set(clipId, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.clipPending.delete(clipId);
      }
    })();

    this.clipPending.set(clipId, promise);
    return promise;
  }

  private playBufferedVoice(
    clipId: AnnouncementClipId,
    buffer: AudioBuffer,
    token: number,
    onEnded: () => void,
  ): void {
    const meta = CLIP_META[clipId];
    this.playCustomBufferedVoice(meta.speaker, meta.text, meta.style, buffer, token, onEnded);
  }

  private playCustomBufferedVoice(
    speaker: string,
    text: string,
    style: 'terminal' | 'cabin',
    buffer: AudioBuffer,
    token: number,
    onEnded: () => void,
    side?: 'left' | 'right' | 'both',
  ): void {
    if (!this.ctx || !this.voiceBus || !this.ambientBus) return;
    const now = this.ctx.currentTime;

    // Duck ambient bed slightly so the human voice stays clear & cinematic
    this.ambientBus.gain.cancelScheduledValues(now);
    this.ambientBus.gain.setTargetAtTime(0.42, now, 0.25);

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    // Acoustic coloration: spacious terminal concourse vs warm aircraft intercom
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = style === 'terminal' ? 190 : 240;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = style === 'terminal' ? 6200 : 4600;

    const presence = this.ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = style === 'terminal' ? 2400 : 1850;
    presence.Q.value = 1.0;
    presence.gain.value = 2.6;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3.2;

    src.connect(hp).connect(presence).connect(lp).connect(comp).connect(this.voiceBus);

    // Subtle concourse hall reflection for airport terminal announcements
    let delayNode: DelayNode | null = null;
    let delayGainNode: GainNode | null = null;
    let fbNode: GainNode | null = null;
    if (style === 'terminal') {
      delayNode = this.ctx.createDelay(0.5);
      delayNode.delayTime.value = 0.16;
      delayGainNode = this.ctx.createGain();
      delayGainNode.gain.value = 0.11;
      fbNode = this.ctx.createGain();
      fbNode.gain.value = 0.22;
      comp.connect(delayNode);
      delayNode.connect(fbNode).connect(delayNode);
      delayNode.connect(delayGainNode).connect(this.voiceBus);
    }

    this.activeVoiceSource = src;
    this.onAnnouncementChange?.({ speaker, text, side });

    src.onended = () => {
      try {
        src.disconnect();
        hp.disconnect();
        presence.disconnect();
        lp.disconnect();
        comp.disconnect();
        delayNode?.disconnect();
        delayGainNode?.disconnect();
        fbNode?.disconnect();
      } catch {
        // already disconnected
      }
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
      }
      if (this.ctx && this.ctx.state !== 'closed' && this.ambientBus) {
        this.ambientBus.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.45);
      }
      if (token === this.playToken) {
        onEnded();
      }
    };

    try {
      src.start(now);
    } catch {
      onEnded();
    }
  }

  private clearSequenceTimers(): void {
    this.sequenceTimers.forEach((id) => window.clearTimeout(id));
    this.sequenceTimers = [];
  }

  private stopVoice(): void {
    this.playToken++;
    this.isSpeaking = false;
    this.activeAnnouncementKey = null;
    this.dynamicQueue = [];
    if (this.queuePumpTimer !== null) {
      window.clearTimeout(this.queuePumpTimer);
      this.queuePumpTimer = null;
    }
    this.clearSequenceTimers();
    if (this.activeUtterance) {
      this.activeUtterance.onend = null;
      this.activeUtterance.onerror = null;
      this.activeUtterance = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // already stopped
      }
      this.activeVoiceSource = null;
    }
    if (this.ctx && this.ctx.state !== 'closed' && this.ambientBus) {
      this.ambientBus.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.25);
    }
    this.onAnnouncementChange?.(null);
    this.onSpeakerChange?.(null);
  }

  private stopAmbient(): void {
    this.ambientStopTimers.forEach((id) => window.clearTimeout(id));
    this.ambientStopTimers = [];
    this.ambientStops.forEach((fn) => fn());
    this.ambientStops = [];
    this.jetFilter = null;
    this.jetNoiseGain = null;
    this.jetHumOsc = null;
    this.jetHumGain = null;
    this.carFilter = null;
    this.carEngineOsc = null;
    this.carEngineGain = null;
    this.carRoadGain = null;
    this.carAcGain = null;
    if (this.carMusicTimer !== null) {
      window.clearInterval(this.carMusicTimer);
      this.carMusicTimer = null;
    }
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.fireworkTimer !== null) {
      window.clearInterval(this.fireworkTimer);
      this.fireworkTimer = null;
    }
  }

  private startJetBed(level: number, turbineHz: number, roarHz: number): void {
    if (!this.ctx || !this.ambientBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(roarHz, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(level, now + 1.1);
    src.connect(lp).connect(noiseGain).connect(this.ambientBus);
    src.start(now);

    const hum = this.ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(turbineHz, now);
    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'bandpass';
    humFilter.frequency.value = turbineHz * 2.1;
    humFilter.Q.value = 3.5;
    const humGain = this.ctx.createGain();
    humGain.gain.setValueAtTime(0.0001, now);
    humGain.gain.linearRampToValueAtTime(level * 0.22, now + 1.1);
    hum.connect(humFilter).connect(humGain).connect(this.ambientBus);
    hum.start(now);

    this.jetFilter = lp;
    this.jetNoiseGain = noiseGain;
    this.jetHumOsc = hum;
    this.jetHumGain = humGain;

    this.ambientStops.push(() => {
      if (!this.ctx || this.ctx.state === 'closed') return;
      const t = this.ctx.currentTime;
      try {
        noiseGain.gain.cancelScheduledValues(t);
        humGain.gain.cancelScheduledValues(t);
        noiseGain.gain.setValueAtTime(Math.max(0.0001, noiseGain.gain.value), t);
        humGain.gain.setValueAtTime(Math.max(0.0001, humGain.gain.value), t);
        noiseGain.gain.setTargetAtTime(0.0001, t, 0.18);
        humGain.gain.setTargetAtTime(0.0001, t, 0.18);
      } catch {
        // ignore
      }
      const tid = window.setTimeout(() => {
        try {
          src.stop();
          hum.stop();
          src.disconnect();
          lp.disconnect();
          noiseGain.disconnect();
          hum.disconnect();
          humFilter.disconnect();
          humGain.disconnect();
        } catch {
          // already stopped
        }
      }, 720);
      this.ambientStopTimers.push(tid);
    });
  }

  private startCelebrationMusic(): void {
    if (!this.ctx || !this.ambientBus) return;
    const chords = [
      [146.83, 220.0, 293.66, 369.99, 554.37],
      [123.47, 185.0, 246.94, 293.66, 440.0],
      [196.0, 246.94, 293.66, 369.99, 493.88],
      [110.0, 220.0, 293.66, 329.63, 440.0],
    ];
    let step = 0;

    const playBar = () => {
      if (!this.ctx || !this.ambientBus || !this.enabled) return;
      const now = this.ctx.currentTime;
      const chord = chords[step % chords.length];
      step += 1;

      chord.slice(0, 4).forEach((f, idx) => {
        if (!this.ctx || !this.ambientBus) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        filter.type = 'lowpass';
        filter.frequency.value = 680;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.045 / (idx * 0.25 + 1), now + 0.8);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
        osc.connect(filter).connect(gain).connect(this.ambientBus);
        osc.start(now);
        osc.stop(now + 4.0);
      });

      const melody = [...chord.slice(2), chord[4] * 2];
      melody.forEach((f, i) => {
        if (!this.ctx || !this.ambientBus) return;
        const t = now + i * 0.45;
        const bell = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(f, t);
        bellGain.gain.setValueAtTime(0.0001, t);
        bellGain.gain.linearRampToValueAtTime(0.052, t + 0.025);
        bellGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
        bell.connect(bellGain).connect(this.ambientBus);
        bell.start(t);
        bell.stop(t + 2.0);
      });
    };

    playBar();
    this.musicTimer = window.setInterval(playBar, 3800);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.55;
    }
    // Crossfade end into start so looping jet/wind/crowd beds NEVER click or pop!
    const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.18), Math.floor(length * 0.1));
    for (let i = 0; i < fadeSamples; i++) {
      const k = i / fadeSamples;
      const tailIdx = length - fadeSamples + i;
      data[tailIdx] = data[tailIdx] * (1 - k) + data[i] * k;
    }
    return buffer;
  }

  private playGpsPing(): void {
    if (!this.ctx || !this.voiceBus || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g).connect(this.voiceBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  private playSeatbeltChime(): void {
    if (!this.ctx || !this.ambientBus || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.42, 0.84].forEach((offset) => {
      if (!this.ctx || !this.ambientBus) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(784, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(this.ambientBus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  private playTurnSignalClick(high: boolean, isInterior: boolean): void {
    if (!this.ctx || !this.ambientBus || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = high ? 1680 : 1240;
    bp.Q.value = 5.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isInterior ? 0.14 : 0.035, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    src.connect(bp).connect(g).connect(this.ambientBus);
    src.start(now, Math.random(), 0.035);
  }

  private startCarCabinBed(): void {
    if (!this.ctx || !this.ambientBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520; // Cozy interior cabin warmth by default
    filter.connect(this.ambientBus);

    // Engine harmonic hum
    const eng = this.ctx.createOscillator();
    eng.type = 'triangle';
    eng.frequency.value = 72;
    const engGain = this.ctx.createGain();
    engGain.gain.setValueAtTime(0.0001, now);
    engGain.gain.linearRampToValueAtTime(0.07, now + 0.8);
    eng.connect(engGain).connect(filter);
    eng.start(now);

    // Tire & road rolling noise
    const roadSrc = this.ctx.createBufferSource();
    roadSrc.buffer = this.noiseBuffer;
    roadSrc.loop = true;
    const roadGain = this.ctx.createGain();
    roadGain.gain.setValueAtTime(0.0001, now);
    roadGain.gain.linearRampToValueAtTime(0.09, now + 0.8);
    roadSrc.connect(roadGain).connect(filter);
    roadSrc.start(now);

    // Soft air-conditioning fan airflow
    const acSrc = this.ctx.createBufferSource();
    acSrc.buffer = this.noiseBuffer;
    acSrc.loop = true;
    const acBp = this.ctx.createBiquadFilter();
    acBp.type = 'bandpass';
    acBp.frequency.value = 920;
    acBp.Q.value = 0.8;
    const acGain = this.ctx.createGain();
    acGain.gain.setValueAtTime(0.0001, now);
    acGain.gain.linearRampToValueAtTime(0.032, now + 0.9);
    acSrc.connect(acBp).connect(acGain).connect(this.ambientBus);
    acSrc.start(now);

    this.carFilter = filter;
    this.carEngineOsc = eng;
    this.carEngineGain = engGain;
    this.carRoadGain = roadGain;
    this.carAcGain = acGain;

    this.ambientStops.push(() => {
      const t = this.ctx?.currentTime ?? 0;
      engGain.gain.setTargetAtTime(0.0001, t, 0.16);
      roadGain.gain.setTargetAtTime(0.0001, t, 0.16);
      acGain.gain.setTargetAtTime(0.0001, t, 0.16);
      window.setTimeout(() => {
        try {
          eng.stop();
          roadSrc.stop();
          acSrc.stop();
        } catch {
          // ignore
        }
      }, 650);
    });
  }

  private startCarSoftMusic(): void {
    if (!this.ctx || !this.ambientBus || this.carMusicTimer !== null) return;
    // Warm, mellow evening-drive Rhodes-style chord progression through cabin speaker EQ
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ];
    let step = 0;

    const playChord = () => {
      if (!this.ctx || !this.ambientBus || !this.enabled || !this.carMusicEnabled) return;
      const now = this.ctx.currentTime;
      const chord = chords[step % chords.length];
      step += 1;
      chord.forEach((f, idx) => {
        if (!this.ctx || !this.ambientBus) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        lp.type = 'lowpass';
        lp.frequency.value = 820;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022 / (idx * 0.2 + 1), now + 0.55);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
        osc.connect(lp).connect(g).connect(this.ambientBus);
        osc.start(now);
        osc.stop(now + 3.8);
      });
    };

    playChord();
    this.carMusicTimer = window.setInterval(playChord, 3700);
  }
}
