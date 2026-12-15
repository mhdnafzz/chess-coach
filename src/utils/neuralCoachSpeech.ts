import type { CoachId } from '../components/CoachAvatars';
import { getVoiceModelsBucketBaseUrl } from '../lib/supabase';
import type { MoveClassification } from '../types/chess';

const VOICE_PREF_KEY = 'gm_coach_voice_enabled_v1';
const KOKORO_CACHED_KEY = 'gm_coach_kokoro_cached_v1';
const STALL_TIMEOUT_MS = 30000;

export type KokoroStatus = 'idle' | 'downloading' | 'ready' | 'error';

export interface KokoroProgressState {
  status: KokoroStatus;
  progress: number;
  loadedMb: number;
  totalMb: number;
  errorMsg?: string;
}

export interface CoachVoiceProfile {
  id: CoachId;
  gender: 'male' | 'female';
  kokoroVoice: string;
  preferredNames: string[];
  pitch: number;
  rate: number;
  greeting: string;
}

export const COACH_VOICE_PROFILES: Record<CoachId, CoachVoiceProfile> = {
  david: {
    id: 'david',
    gender: 'male',
    kokoroVoice: 'bm_george',
    preferredNames: ['david', 'daniel', 'mark', 'guy', 'george', 'arthur', 'uk english male', 'male'],
    pitch: 0.62,
    rate: 0.91,
    greeting: "Hi, I'm Coach David. Let's focus on solid fundamentals and have a great game.",
  },
  viktor: {
    id: 'viktor',
    gender: 'male',
    kokoroVoice: 'bm_lewis',
    preferredNames: ['arthur', 'george', 'christopher', 'eric', 'steffan', 'uk english male', 'male'],
    pitch: 0.53,
    rate: 0.84,
    greeting: 'I am Coach Viktor. Respect the endgame and leave no weakness behind.',
  },
  magnus: {
    id: 'magnus',
    gender: 'male',
    kokoroVoice: 'am_adam',
    preferredNames: ['guy', 'ryan', 'liam', 'andrew', 'brian', 'us english', 'male'],
    pitch: 0.88,
    rate: 1.07,
    greeting: "Let's play. Keep up the pressure and look for the strongest continuation.",
  },
  adaptive: {
    id: 'adaptive',
    gender: 'male',
    kokoroVoice: 'am_fenrir',
    preferredNames: ['mark', 'eric', 'davis', 'jason', 'tony', 'male'],
    pitch: 1.04,
    rate: 1.08,
    greeting: "I'm ready when you are! I'll match your pace as we play.",
  },
  maya: {
    id: 'maya',
    gender: 'female',
    kokoroVoice: 'af_heart',
    preferredNames: ['aria', 'jenny', 'samantha', 'victoria', 'uk english female', 'female'],
    pitch: 1.14,
    rate: 1.03,
    greeting: "Hey! I'm Coach Maya. Control the center and watch out for tactical combos.",
  },
  elena: {
    id: 'elena',
    gender: 'female',
    kokoroVoice: 'bf_emma',
    preferredNames: ['sonia', 'libby', 'zira', 'hazel', 'karen', 'female'],
    pitch: 0.96,
    rate: 0.96,
    greeting: "I'm Coach Elena. Every move should have a clear positional purpose.",
  },
};

const MALE_HINTS = ['david', 'daniel', 'mark', 'guy', 'george', 'arthur', 'christopher', 'eric', 'ryan', 'andrew', 'brian', 'male'];
const FEMALE_HINTS = ['zira', 'aria', 'jenny', 'sonia', 'libby', 'hazel', 'samantha', 'victoria', 'karen', 'female'];

// Persistent module-level singleton state (survives New Game, Resign, and view switches)
let cachedVoices: SpeechSynthesisVoice[] = [];
let activeUtterance: SpeechSynthesisUtterance | null = null;
let ttsWorker: Worker | null = null;
let initPromise: Promise<void> | null = null;
let downloadStatus: KokoroStatus = 'idle';
let downloadProgress = 0;
let loadedMb = 0;
let totalMb = 88.6;
let errorMsg: string | undefined;
let stallTimer: number | null = null;

let speechSeqId = 0;
let activeAudioCtx: AudioContext | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
const statusListeners = new Set<(state: KokoroProgressState) => void>();

// Unlock AudioContext on first user tap/click across Linux, Windows & Android
function unlockAudioContext() {
  if (typeof window === 'undefined') return;
  try {
    if (!activeAudioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        activeAudioCtx = new AudioCtx();
      }
    }
    if (activeAudioCtx && activeAudioCtx.state === 'suspended') {
      activeAudioCtx.resume().catch(() => {});
    }
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlockAudioContext, { once: true, passive: true });
  window.addEventListener('touchstart', unlockAudioContext, { once: true, passive: true });
}

function getState(): KokoroProgressState {
  return {
    status: downloadStatus,
    progress: downloadProgress,
    loadedMb,
    totalMb,
    errorMsg,
  };
}

function notifyStatus() {
  const s = getState();
  for (const cb of statusListeners) {
    cb(s);
  }
}

function clearStallWatchdog() {
  if (stallTimer !== null) {
    window.clearTimeout(stallTimer);
    stallTimer = null;
  }
}

function resetStallWatchdog() {
  clearStallWatchdog();
  if (typeof window === 'undefined' || downloadStatus !== 'downloading') return;
  stallTimer = window.setTimeout(() => {
    if (downloadStatus === 'downloading') {
      downloadStatus = 'error';
      errorMsg = 'Download stalled (no data for 30s).';
      initPromise = null;
      if (ttsWorker) {
        ttsWorker.terminate();
        ttsWorker = null;
      }
      notifyStatus();
    }
  }, STALL_TIMEOUT_MS);
}

export function subscribeKokoroState(
  cb: (state: KokoroProgressState) => void
): () => void {
  statusListeners.add(cb);
  cb(getState());
  return () => {
    statusListeners.delete(cb);
  };
}

export function subscribeKokoroStatus(
  cb: (status: KokoroStatus, progress: number) => void
): () => void {
  return subscribeKokoroState((s) => cb(s.status, s.progress));
}

function ensureWorker(): Worker {
  if (ttsWorker) return ttsWorker;
  ttsWorker = new Worker(new URL('../workers/ttsWorker.ts', import.meta.url), {
    type: 'module',
  });
  ttsWorker.onmessage = (e: MessageEvent) => {
    const msg = e.data;
    if (msg.type === 'progress') {
      downloadProgress = msg.progress;
      if (typeof msg.loadedMb === 'number' && msg.loadedMb > 0) loadedMb = msg.loadedMb;
      if (typeof msg.totalMb === 'number' && msg.totalMb > 0) totalMb = msg.totalMb;
      resetStallWatchdog();
      notifyStatus();
    } else if (msg.type === 'ready') {
      clearStallWatchdog();
      downloadStatus = 'ready';
      downloadProgress = 100;
      errorMsg = undefined;
      try {
        localStorage.setItem(KOKORO_CACHED_KEY, 'true');
      } catch {
        // ignore
      }
      notifyStatus();
    } else if (msg.type === 'audio') {
      if (msg.id !== speechSeqId) return;
      playFloat32Audio(msg.samples as Float32Array, msg.sampleRate as number);
    } else if (msg.type === 'error') {
      if (!msg.id) {
        clearStallWatchdog();
        downloadStatus = 'error';
        errorMsg = msg.error || 'Failed to load HD voice model.';
        initPromise = null;
        notifyStatus();
      } else if (msg.id === speechSeqId) {
        // Automatic fallback to browser speechSynthesis if WASM hits memory limit on mobile
        const fallback = pendingFallbackMap.get(msg.id);
        if (fallback) {
          pendingFallbackMap.delete(msg.id);
          speakViaBrowserFallback(fallback.text, fallback.coachId);
        }
      }
    }
  };
  return ttsWorker;
}

const pendingFallbackMap = new Map<number, { text: string; coachId: CoachId }>();

function playFloat32Audio(samples: Float32Array, sampleRate: number) {
  if (typeof window === 'undefined') return;
  try {
    if (!activeAudioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      activeAudioCtx = new AudioCtx();
    }
    if (activeAudioCtx.state === 'suspended') {
      activeAudioCtx.resume().catch(() => {});
    }
    if (activeSourceNode) {
      try {
        activeSourceNode.stop();
      } catch {
        // ignore
      }
      activeSourceNode = null;
    }

    const buffer = activeAudioCtx.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(new Float32Array(samples), 0);
    const source = activeAudioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(activeAudioCtx.destination);
    source.onended = () => {
      if (activeSourceNode === source) activeSourceNode = null;
    };
    activeSourceNode = source;
    source.start();
  } catch {
    // ignore
  }
}

export function downloadKokoroVoice(): Promise<void> {
  if (downloadStatus === 'ready') return Promise.resolve();
  if (initPromise && downloadStatus === 'downloading') return initPromise;

  downloadStatus = 'downloading';
  downloadProgress = 0;
  loadedMb = 0;
  errorMsg = undefined;
  notifyStatus();
  resetStallWatchdog();

  const w = ensureWorker();
  initPromise = new Promise<void>((resolve) => {
    const unsub = subscribeKokoroState((s) => {
      if (s.status === 'ready' || s.status === 'error') {
        unsub();
        resolve();
      }
    });
    w.postMessage({
      type: 'init',
      supabaseBucketUrl: getVoiceModelsBucketBaseUrl(),
    });
  });

  return initPromise;
}

async function checkCacheAndAutoInit() {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem(KOKORO_CACHED_KEY) === 'true') {
      downloadKokoroVoice();
      return;
    }
    if ('caches' in window) {
      const keys = await window.caches.keys();
      for (const k of keys) {
        if (k.toLowerCase().includes('transformers')) {
          const cache = await window.caches.open(k);
          const reqs = await cache.keys();
          if (reqs.some((r) => r.url.includes('Kokoro-82M'))) {
            downloadKokoroVoice();
            return;
          }
        }
      }
    }
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  checkCacheAndAutoInit();
}

export function loadVoiceEnabled(): boolean {
  try {
    const raw = localStorage.getItem(VOICE_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveVoiceEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(VOICE_PREF_KEY, String(enabled));
  } catch {
    // ignore
  }
}

function normalizeCoachId(coachId: string): CoachId {
  const cleaned = coachId.toLowerCase().replace(/^coach-/, '').replace(/^gm-/, '');
  return (cleaned in COACH_VOICE_PROFILES ? cleaned : 'david') as CoachId;
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function pickVoiceForCoach(coachId: CoachId): SpeechSynthesisVoice | null {
  const voices = loadVoices();
  if (voices.length === 0) return null;

  const profile = COACH_VOICE_PROFILES[coachId] ?? COACH_VOICE_PROFILES.david;
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  const scoreVoice = (voice: SpeechSynthesisVoice): number => {
    const name = voice.name.toLowerCase();
    let score = 0;

    if (name.includes('natural') || name.includes('online')) score += 40;
    if (name.includes('google') || name.includes('microsoft')) score += 20;

    profile.preferredNames.forEach((hint, idx) => {
      if (name.includes(hint)) score += 35 - idx * 2;
    });

    const looksMale = MALE_HINTS.some((h) => name.includes(h)) && !name.includes('female');
    const looksFemale = FEMALE_HINTS.some((h) => name.includes(h));

    if (profile.gender === 'male') {
      if (looksMale) score += 30;
      if (looksFemale) score -= 50;
    } else {
      if (looksFemale) score += 30;
      if (looksMale) score -= 50;
    }

    return score;
  };

  const ranked = [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a));

  const maleOffset: Partial<Record<CoachId, number>> = {
    david: 0,
    viktor: 1,
    magnus: 2,
    adaptive: 3,
  };
  const femaleOffset: Partial<Record<CoachId, number>> = {
    maya: 0,
    elena: 1,
  };

  const offset =
    profile.gender === 'male' ? (maleOffset[coachId] ?? 0) : (femaleOffset[coachId] ?? 0);

  const matchingGenderPool = ranked.filter((v) => scoreVoice(v) > 0);
  if (matchingGenderPool.length > offset) {
    return matchingGenderPool[offset];
  }

  return ranked[0] ?? null;
}

export function cleanSpeechText(raw: string): string {
  return raw
    .replace(/^(you|white|black|i|coach\s+\w+)\s+played\s+[^.!?]+[.!?]\s*/i, '')
    .replace(/^i\s+played\s+[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?\s*[—–-]\s*/i, '')
    .replace(/\b(brilliant|great|best|excellent|good|book|inaccuracy|mistake|miss|blunder)\b[:\s-]*/gi, '')
    .replace(/\b\d+\.{1,3}\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?\b/g, '')
    .replace(/\bO-O-O\b/g, 'castles queenside')
    .replace(/\bO-O\b/g, 'castles kingside')
    .replace(/\bN([a-h]?[1-8]?x?[a-h][1-8])\b/g, (_, m) => `knight ${m.replace('x', ' takes ')}`)
    .replace(/\bB([a-h]?[1-8]?x?[a-h][1-8])\b/g, (_, m) => `bishop ${m.replace('x', ' takes ')}`)
    .replace(/\bR([a-h]?[1-8]?x?[a-h][1-8])\b/g, (_, m) => `rook ${m.replace('x', ' takes ')}`)
    .replace(/\bQ([a-h]?[1-8]?x?[a-h][1-8])\b/g, (_, m) => `queen ${m.replace('x', ' takes ')}`)
    .replace(/\bK([a-h]?[1-8]?x?[a-h][1-8])\b/g, (_, m) => `king ${m.replace('x', ' takes ')}`)
    .replace(/#/g, ' checkmate')
    .replace(/\+/g, ' check')
    .replace(/!!|\?!|\?\?|✖|★|👍|✓|📖/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function addReactionCadence(
  cleaned: string,
  classification?: MoveClassification
): string {
  if (!classification) return cleaned;
  if (/^(ooh|whoa|watch out|nice|oops|careful|great|brilliant)/i.test(cleaned)) {
    return cleaned;
  }
  switch (classification) {
    case 'brilliant':
      return `Whoa, what a find! ... ${cleaned}`;
    case 'great':
    case 'best':
      return `Nice! ... ${cleaned}`;
    case 'mistake':
    case 'blunder':
    case 'miss':
      return `Ooh, hold on a second! ... ${cleaned}`;
    case 'inaccuracy':
      return `Watch out! ... ${cleaned}`;
    default:
      return cleaned;
  }
}

export function stopCoachSpeech(): void {
  speechSeqId++;
  if (activeSourceNode) {
    try {
      activeSourceNode.stop();
    } catch {
      // ignore
    }
    activeSourceNode = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    activeUtterance = null;
  }
}

export function speakAsCoach(
  coachId: CoachId | string,
  text: string,
  enabled = true,
  skipSanitizer = false,
  classification?: MoveClassification
): void {
  if (!enabled || typeof window === 'undefined') return;

  const base = skipSanitizer ? text.trim() : cleanSpeechText(text);
  if (!base) return;
  const finalSpeech = skipSanitizer ? base : addReactionCadence(base, classification);

  stopCoachSpeech();
  const currentId = speechSeqId;
  const normalizedId = normalizeCoachId(coachId);
  const profile = COACH_VOICE_PROFILES[normalizedId];

  if (downloadStatus === 'ready' && ttsWorker) {
    pendingFallbackMap.set(currentId, { text: finalSpeech, coachId: normalizedId });
    ttsWorker.postMessage({
      type: 'speak',
      id: currentId,
      text: finalSpeech,
      voice: profile.kokoroVoice,
      supabaseBucketUrl: getVoiceModelsBucketBaseUrl(),
    });
    return;
  }

  speakViaBrowserFallback(finalSpeech, normalizedId);
}

function speakViaBrowserFallback(finalSpeech: string, normalizedId: CoachId): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const profile = COACH_VOICE_PROFILES[normalizedId];
  const selectedVoice = pickVoiceForCoach(normalizedId);
  const utterance = new SpeechSynthesisUtterance(finalSpeech);
  if (selectedVoice) utterance.voice = selectedVoice;
  utterance.pitch = profile.pitch;
  utterance.rate = profile.rate;
  utterance.volume = 1.0;

  utterance.onend = () => {
    if (activeUtterance === utterance) activeUtterance = null;
  };
  utterance.onerror = () => {
    if (activeUtterance === utterance) activeUtterance = null;
  };

  activeUtterance = utterance;
  window.speechSynthesis.speak(utterance);
}

export function previewCoachVoice(coachId: CoachId | string, enabled = true): void {
  const normalizedId = normalizeCoachId(coachId);
  const profile = COACH_VOICE_PROFILES[normalizedId];
  speakAsCoach(normalizedId, profile.greeting, enabled, true);
}
