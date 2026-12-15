import type { CoachId } from '../components/CoachAvatars';

const VOICE_PREF_KEY = 'gm_coach_voice_enabled_v1';

export interface CoachVoiceProfile {
  id: CoachId;
  gender: 'male' | 'female';
  preferredNames: string[];
  pitch: number; // 0.5 - 1.5 safe natural range
  rate: number; // 0.85 - 1.15 natural speaking cadence
  greeting: string;
}

export const COACH_VOICE_PROFILES: Record<CoachId, CoachVoiceProfile> = {
  david: {
    id: 'david',
    gender: 'male',
    preferredNames: ['david', 'daniel', 'mark', 'guy', 'george', 'arthur', 'uk english male', 'male'],
    pitch: 0.78,
    rate: 0.94,
    greeting: "Hi, I'm Coach David. Let's focus on solid fundamentals and have a great game.",
  },
  viktor: {
    id: 'viktor',
    gender: 'male',
    preferredNames: ['arthur', 'george', 'christopher', 'eric', 'steffan', 'uk english male', 'male'],
    pitch: 0.72,
    rate: 0.88,
    greeting: 'I am Coach Viktor. Respect the endgame and leave no weakness behind.',
  },
  magnus: {
    id: 'magnus',
    gender: 'male',
    preferredNames: ['guy', 'ryan', 'liam', 'andrew', 'brian', 'us english', 'male'],
    pitch: 0.92,
    rate: 1.07,
    greeting: "Let's play. Keep up the pressure and look for the strongest continuation.",
  },
  adaptive: {
    id: 'adaptive',
    gender: 'male',
    preferredNames: ['mark', 'eric', 'davis', 'jason', 'tony', 'male'],
    pitch: 1.06,
    rate: 1.04,
    greeting: "I'm ready when you are! I'll match your pace as we play.",
  },
  maya: {
    id: 'maya',
    gender: 'female',
    preferredNames: ['aria', 'jenny', 'samantha', 'victoria', 'uk english female', 'female'],
    pitch: 1.12,
    rate: 1.02,
    greeting: "Hey! I'm Coach Maya. Control the center and watch out for tactical combos.",
  },
  elena: {
    id: 'elena',
    gender: 'female',
    preferredNames: ['sonia', 'libby', 'zira', 'hazel', 'karen', 'female'],
    pitch: 0.98,
    rate: 0.97,
    greeting: "I'm Coach Elena. Every move should have a clear positional purpose.",
  },
};

const MALE_HINTS = ['david', 'daniel', 'mark', 'guy', 'george', 'arthur', 'christopher', 'eric', 'ryan', 'andrew', 'brian', 'male'];
const FEMALE_HINTS = ['zira', 'aria', 'jenny', 'sonia', 'libby', 'hazel', 'samantha', 'victoria', 'karen', 'female'];

let cachedVoices: SpeechSynthesisVoice[] = [];
// Keep module-level reference so Chromium does not garbage-collect speech mid-sentence
let activeUtterance: SpeechSynthesisUtterance | null = null;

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
  if (voices.length > 0) {
    cachedVoices = voices;
  }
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
      if (name.includes(hint)) {
        score += 35 - idx * 2;
      }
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
    // Remove leading move-recap sentences like "You played Nf3." or "Coach David played e6." or "I played e6."
    .replace(/^(you|white|black|i|coach\s+\w+)\s+played\s+[^.!?]+[.!?]\s*/i, '')
    // Remove "I played e6 — " prefixes
    .replace(/^i\s+played\s+[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?\s*[—–-]\s*/i, '')
    // Remove badge prefixes & algebraic move numbers
    .replace(/\b(brilliant|great|best|excellent|good|book|inaccuracy|mistake|miss|blunder)\b[:\s-]*/gi, '')
    .replace(/\b\d+\.{1,3}\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?\b/g, '')
    // Convert remaining standalone algebraic moves into natural words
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

export function stopCoachSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    activeUtterance = null;
  }
}

export function speakAsCoach(
  coachId: CoachId | string,
  text: string,
  enabled = true,
  skipSanitizer = false
): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  const cleaned = skipSanitizer ? text.trim() : cleanSpeechText(text);
  if (!cleaned) return;

  const normalizedId = normalizeCoachId(coachId);
  const profile = COACH_VOICE_PROFILES[normalizedId];
  const selectedVoice = pickVoiceForCoach(normalizedId);

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(cleaned);
  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }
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
