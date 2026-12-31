import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Dedicated module-scope audio client using v1beta (required for Gemini 3.8 TTS models).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ANNOUNCEMENTS = {
  'ktm-pa': {
    text: 'Attention passengers. Emirates flight EK 2154, operated by flydubai flight FZ 574, is preparing for departure to Dubai.',
    style:
      'Calm, warm, realistic international airport public-address announcer speaking clearly with slightly measured pacing',
    voice: 'Kore',
    language: 'en-US',
    speaker: 'Tribhuvan Intl PA',
  },
  'dxb-pa': {
    text: 'Welcome to Dubai International Airport. Connecting passengers travelling to Chicago, please proceed to your departure gate for Emirates flight EK 235.',
    style:
      'Polished, welcoming international airport announcer at a world-class aviation hub, clear diction and measured calm pace',
    voice: 'Zephyr',
    language: 'en-GB',
    speaker: 'Dubai Intl PA',
  },
  attendant: {
    text: 'Good evening, ladies and gentlemen. Welcome aboard. Please fasten your seatbelts and prepare for departure.',
    style:
      'Warm, poised, gentle female flight attendant speaking calmly over an aircraft cabin intercom',
    voice: 'Zephyr',
    language: 'en-US',
    speaker: 'Cabin Crew',
  },
  pilot: {
    text: 'Good evening, everyone. This is your captain speaking. Welcome aboard. We are preparing for takeoff. Thank you for flying with us.',
    style:
      'Calm, reassuring, authoritative male airline captain speaking slowly and naturally over the flight deck public address system',
    voice: 'Charon',
    language: 'en-US',
    speaker: 'Captain',
  },
  'ord-pa': {
    text: "Welcome to Chicago O'Hare International Airport. Passengers connecting to Sioux Falls, please check your departure information.",
    style:
      'Clear, professional North American airport public-address announcer speaking calmly and naturally',
    voice: 'Kore',
    language: 'en-US',
    speaker: "O'Hare Intl PA",
  },
  'fsd-pa': {
    text: 'Welcome to Sioux Falls Regional Airport. We hope you enjoyed your journey.',
    style:
      'Warm, welcoming regional airport public-address announcer greeting arriving travelers home',
    voice: 'Zephyr',
    language: 'en-US',
    speaker: 'Sioux Falls PA',
  },
  'arrival-pilot': {
    text: 'Ladies and gentlemen, we are approaching Sioux Falls Regional Airport. Thank you for travelling with us, and welcome to South Dakota.',
    style:
      'Calm, warm male airline captain announcing final arrival over the cabin intercom',
    voice: 'Charon',
    language: 'en-US',
    speaker: 'Captain',
  },
} as const;

type ClipId = keyof typeof ANNOUNCEMENTS;

// Cache generated WAV buffers in memory so repeated visits are instant.
const wavCache = new Map<ClipId, Buffer>();
const inflight = new Map<ClipId, Promise<Buffer>>();

// Circuit breaker for Free Tier 429 rate limits so we never hammer the API or spam console errors.
let ttsQuotaCooldownUntil = 0;

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /429|rate limit|quota|resource_exhausted/i.test(msg);
}

function isTtsAvailable(): boolean {
  return Boolean(process.env.GEMINI_API_KEY) && Date.now() >= ttsQuotaCooldownUntil;
}

function recordQuotaCooldown(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  // Parse "retry in 17h55m" style messages when provided, capped at 24h; default 15 min
  let cooldownMs = 15 * 60 * 1000;
  const hMatch = msg.match(/(\d+)\s*h/i);
  const mMatch = msg.match(/(\d+)\s*m/i);
  if (hMatch || mMatch) {
    const hrs = hMatch ? Number(hMatch[1]) : 0;
    const mins = mMatch ? Number(mMatch[1]) : 0;
    const parsed = (hrs * 60 + mins) * 60 * 1000;
    if (parsed > 0) cooldownMs = Math.min(parsed, 24 * 60 * 60 * 1000);
  }
  const alreadyPaused = Date.now() < ttsQuotaCooldownUntil;
  ttsQuotaCooldownUntil = Date.now() + cooldownMs;
  if (!alreadyPaused) {
    console.warn(
      `[TTS] Daily quota reached; pausing remote voice synthesis for ~${Math.max(1, Math.round(cooldownMs / 60000))} min and falling back to chimes + captions.`,
    );
  }
}

async function synthesizeClip(clipId: ClipId): Promise<Buffer> {
  const cached = wavCache.get(clipId);
  if (cached) return cached;

  const existing = inflight.get(clipId);
  if (existing) return existing;

  const clip = ANNOUNCEMENTS[clipId];
  const promise = (async () => {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: clip.text,
          annotations: [
            {
              type: 'speech_metadata',
              style: clip.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: clip.language,
            voice: clip.voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error(`No audio data returned for clip ${clipId}`);
    }
    const wav = Buffer.from(audio.data, 'base64');
    wavCache.set(clipId, wav);
    return wav;
  })();

  inflight.set(clipId, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(clipId);
  }
}

const ROLE_VOICE_MAP = {
  captain: {
    voice: 'Charon',
    language: 'en-US',
    style:
      'Calm, reassuring, warm male airline captain speaking naturally over an aircraft cabin intercom with measured pacing',
  },
  crew: {
    voice: 'Zephyr',
    language: 'en-US',
    style:
      'Warm, poised, gentle female flight attendant speaking calmly and reassuringly over an aircraft cabin intercom',
  },
  pa: {
    voice: 'Kore',
    language: 'en-US',
    style:
      'Calm, polished international airport public-address announcer speaking clearly with measured pacing',
  },
  driver: {
    voice: 'Orus',
    language: 'en-US',
    style:
      'Friendly, natural, relaxed American male driver chatting warmly with friends inside a car on a road trip',
  },
  passenger1: {
    voice: 'Aoede',
    language: 'en-US',
    style:
      'Warm, conversational, cheerful American female passenger speaking casually inside a car during an evening drive',
  },
  passenger2: {
    voice: 'Puck',
    language: 'en-US',
    style:
      'Natural, enthusiastic American male passenger talking casually to friends while admiring passing scenery',
  },
  passenger3: {
    voice: 'Leda',
    language: 'en-US',
    style:
      'Warm, genuine, relaxed American female passenger agreeing warmly during a friendly car conversation',
  },
  gps: {
    voice: 'Kore',
    language: 'en-US',
    style:
      'Clear, calm, concise American English in-car GPS navigation voice giving turn-by-turn directions',
  },
} as const;

type SpeechRole = keyof typeof ROLE_VOICE_MAP;

// Bounded in-memory cache for dynamic flight announcements so repeated phrases are instant.
const dynamicWavCache = new Map<string, Buffer>();
const dynamicInflight = new Map<string, Promise<Buffer>>();
const MAX_DYNAMIC_CACHE = 60;

async function synthesizeDynamicSpeech(text: string, role: SpeechRole): Promise<Buffer> {
  const key = `${role}:${text}`;
  const cached = dynamicWavCache.get(key);
  if (cached) return cached;

  const existing = dynamicInflight.get(key);
  if (existing) return existing;

  const cfg = ROLE_VOICE_MAP[role];
  const promise = (async () => {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: cfg.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: cfg.language,
            voice: cfg.voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('No audio data returned from speech model.');
    }
    const wav = Buffer.from(audio.data, 'base64');
    if (dynamicWavCache.size >= MAX_DYNAMIC_CACHE) {
      const oldestKey = dynamicWavCache.keys().next().value;
      if (oldestKey !== undefined) dynamicWavCache.delete(oldestKey);
    }
    dynamicWavCache.set(key, wav);
    return wav;
  })();

  dynamicInflight.set(key, promise);
  try {
    return await promise;
  } finally {
    dynamicInflight.delete(key);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/tts/list', (_req, res) => {
    const items = Object.entries(ANNOUNCEMENTS).map(([id, v]) => ({
      id,
      text: v.text,
      speaker: v.speaker,
    }));
    res.json({
      available: isTtsAvailable(),
      quotaPaused: Date.now() < ttsQuotaCooldownUntil,
      items,
    });
  });

  app.post('/api/tts/speak', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(204).end();
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const rawRole = typeof req.body?.role === 'string' ? req.body.role : '';

    if (rawText.length < 4 || rawText.length > 360) {
      res.status(400).json({ error: 'Announcement text must be between 4 and 360 characters.' });
      return;
    }
    if (!(rawRole in ROLE_VOICE_MAP)) {
      res.status(400).json({ error: 'Unsupported voice role.' });
      return;
    }

    const cacheKey = `${rawRole}:${rawText}`;
    const cached = dynamicWavCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(cached);
      return;
    }

    if (!isTtsAvailable()) {
      res.setHeader('X-TTS-Fallback', 'quota');
      res.status(204).end();
      return;
    }

    try {
      const wav = await synthesizeDynamicSpeech(rawText, rawRole as SpeechRole);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(wav);
    } catch (err) {
      if (isQuotaError(err)) {
        recordQuotaCooldown(err);
        res.setHeader('X-TTS-Fallback', 'quota');
        res.status(204).end();
        return;
      }
      const message = err instanceof Error ? err.message : 'Speech synthesis failed.';
      console.warn('[TTS] Dynamic speak fallback:', message);
      res.status(204).end();
    }
  });

  app.get('/api/tts/:clipId', async (req, res) => {
    const clipId = req.params.clipId as string;
    if (!(clipId in ANNOUNCEMENTS)) {
      res.status(404).json({ error: 'Unknown announcement clip.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(204).end();
      return;
    }

    const cached = wavCache.get(clipId as ClipId);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached);
      return;
    }

    if (!isTtsAvailable()) {
      res.setHeader('X-TTS-Fallback', 'quota');
      res.status(204).end();
      return;
    }

    try {
      const wav = await synthesizeClip(clipId as ClipId);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wav);
    } catch (err) {
      if (isQuotaError(err)) {
        recordQuotaCooldown(err);
        res.setHeader('X-TTS-Fallback', 'quota');
        res.status(204).end();
        return;
      }
      const message = err instanceof Error ? err.message : 'Speech synthesis failed.';
      console.warn(`[TTS] Clip fallback (${clipId}):`, message);
      res.status(204).end();
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
