const VOICE_PREF_KEY = 'gm_coach_voice_enabled_v1';

interface VoiceProfile {
  rate: number;
  pitch: number;
  preferFemale?: boolean;
}

const COACH_VOICE_PROFILES: Record<string, VoiceProfile> = {
  david: { rate: 0.98, pitch: 1.0, preferFemale: false },
  maya: { rate: 1.02, pitch: 1.15, preferFemale: true },
  elena: { rate: 1.0, pitch: 1.08, preferFemale: true },
  viktor: { rate: 0.92, pitch: 0.88, preferFemale: false },
  magnus: { rate: 1.05, pitch: 0.96, preferFemale: false },
  adaptive: { rate: 1.0, pitch: 1.0, preferFemale: false },
};

export function loadVoiceEnabled(): boolean {
  try {
    const raw = localStorage.getItem(VOICE_PREF_KEY);
    if (raw === null) return true; // Enabled by default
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

/**
 * Converts algebraic chess notation in coaching commentary into natural spoken English.
 */
export function formatForSpeech(text: string): string {
  let out = text;

  // Strip move numbers like "1." or "12..."
  out = out.replace(/\b\d+\.{1,3}\s*/g, '');

  // Castling
  out = out.replace(/\bO-O-O\b/g, 'castles queenside');
  out = out.replace(/\bO-O\b/g, 'castles kingside');

  // Promotions (e.g. e8=Q -> e8 promotes to Queen)
  const promoMap: Record<string, string> = {
    Q: 'Queen',
    R: 'Rook',
    B: 'Bishop',
    N: 'Knight',
  };
  out = out.replace(/=([QRBN])/g, (_, p) => ` promotes to ${promoMap[p] || p}`);

  // Piece moves & captures (e.g., Nf3, Bxc6, Qxd5+, Rae1)
  const pieceNames: Record<string, string> = {
    K: 'King',
    Q: 'Queen',
    R: 'Rook',
    B: 'Bishop',
    N: 'Knight',
  };

  out = out.replace(
    /\b([KQRBN])([a-h1-8]?)(x?)([a-h][1-8])([+#]?)/g,
    (_, piece, disambig, cap, dest, suffix) => {
      const pName = pieceNames[piece] || piece;
      const dis = disambig ? ` ${disambig}` : '';
      const action = cap ? ' takes ' : ' ';
      const end =
        suffix === '#' ? ', checkmate' : suffix === '+' ? ', check' : '';
      return `${pName}${dis}${action}${dest}${end}`;
    }
  );

  // Pawn captures (e.g. exd5, cxd4+)
  out = out.replace(
    /\b([a-h])x([a-h][1-8])([+#]?)/g,
    (_, file, dest, suffix) => {
      const end =
        suffix === '#' ? ', checkmate' : suffix === '+' ? ', check' : '';
      return `${file} takes ${dest}${end}`;
    }
  );

  // Standalone check/checkmate symbols on pawn moves (e.g. d4+, e5#)
  out = out.replace(/\b([a-h][1-8])#/g, '$1, checkmate');
  out = out.replace(/\b([a-h][1-8])\+/g, '$1, check');

  // Clean up any leftover symbols
  out = out.replace(/!!|\?!|\?\?|✖|★|👍|✓|📖/g, '');
  out = out.replace(/\s+/g, ' ').trim();

  return out;
}

export function cancelCoachSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakCoachFeedback(text: string, coachId: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const sanitized = formatForSpeech(text);
  if (!sanitized) return;

  window.speechSynthesis.cancel();

  const normalizedId = coachId.toLowerCase().replace(/^coach-/, '').replace(/^gm-/, '');
  const profile = COACH_VOICE_PROFILES[normalizedId] ?? COACH_VOICE_PROFILES.david;

  const utterance = new SpeechSynthesisUtterance(sanitized);
  utterance.rate = profile.rate;
  utterance.pitch = profile.pitch;

  const voices = window.speechSynthesis.getVoices();
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (englishVoices.length > 0) {
    if (profile.preferFemale) {
      const female = englishVoices.find((v) =>
        /female|samantha|victoria|karen|zira|google uk english female/i.test(v.name)
      );
      utterance.voice = female ?? englishVoices[0];
    } else {
      const male = englishVoices.find((v) =>
        /male|daniel|alex|david|google uk english male/i.test(v.name)
      );
      utterance.voice = male ?? englishVoices[0];
    }
  }

  window.speechSynthesis.speak(utterance);
}
