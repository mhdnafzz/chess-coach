import React from 'react';

export type CoachId = 'david' | 'maya' | 'elena' | 'viktor' | 'magnus' | 'adaptive';

interface CoachAvatarProps {
  coachId: CoachId | string;
  size?: number;
  className?: string;
}

export const CoachAvatar: React.FC<CoachAvatarProps> = ({
  coachId,
  size = 64,
  className = '',
}) => {
  const id = coachId.toLowerCase().replace(/^coach-/, '').replace(/^gm-/, '');

  switch (id) {
    case 'maya':
      return <MayaSVG size={size} className={className} />;
    case 'elena':
      return <ElenaSVG size={size} className={className} />;
    case 'viktor':
      return <ViktorSVG size={size} className={className} />;
    case 'magnus':
      return <MagnusSVG size={size} className={className} />;
    case 'adaptive':
      return <CalvinAdaptiveSVG size={size} className={className} />;
    case 'david':
    default:
      return <DavidSVG size={size} className={className} />;
  }
};

/* 1. COACH DAVID (750) — Swept brown hair, rectangular glasses, neat beard, slate V-neck + white collar */
const DavidSVG: React.FC<{ size: number; className: string }> = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-label="Coach David">
    <defs>
      <clipPath id="clip-coach-david">
        <rect x="0" y="0" width="120" height="120" rx="14" />
      </clipPath>
    </defs>
    <g clipPath="url(#clip-coach-david)">
      <path d="M12 120 C15 95, 34 89, 48 88 L72 88 C86 89, 105 95, 108 120 Z" fill="#3b4954" />
      <path d="M46 88 L60 105 L74 88 L69 86 L60 96 L51 86 Z" fill="#f3f4f6" />
      <path d="M47 87 L43 97 L53 101 L56 93 Z" fill="#ffffff" />
      <path d="M73 87 L77 97 L67 101 L64 93 Z" fill="#ffffff" />

      <path d="M50 71 L70 71 L71 91 C65 95, 55 95, 49 91 Z" fill="#dfa57e" />
      <path d="M50 73 C55 81, 65 81, 70 73 L70 80 C64 84, 56 84, 50 80 Z" fill="#c68963" />

      <ellipse cx="37.5" cy="54" rx="4.2" ry="7.2" fill="#dfa57e" />
      <ellipse cx="38" cy="54" rx="2" ry="4.2" fill="#c68963" />
      <ellipse cx="82.5" cy="54" rx="4.2" ry="7.2" fill="#dfa57e" />
      <ellipse cx="82" cy="54" rx="2" ry="4.2" fill="#c68963" />

      <path d="M38 43 C38 25, 82 25, 82 43 L81 58 C80 73, 69 80, 60 80 C51 80, 40 73, 39 58 Z" fill="#eab38c" />
      <path d="M60 27 C74 27, 82 34, 82 43 L81 58 C80 73, 69 80, 60 80 Z" fill="#d99d75" opacity="0.22" />

      <path
        d="M39 53 C39 69, 49 80, 60 80 C71 80, 81 69, 81 53 L79 53 C78 61, 74 65, 69 65 L67 62.5 C63 61, 57 61, 53 62.5 L51 65 C46 65, 42 61, 41 53 Z"
        fill="#5b3e28"
      />
      <path d="M53 71 Q60 74 67 71 Q65 77 60 77 Q55 77 53 71 Z" fill="#6d4c33" />

      <path d="M53 65.5 Q60 67 67 65.5 Q66 70.5 60 70.5 Q54 70.5 53 65.5 Z" fill="#ffffff" />
      <path d="M53 65.5 Q60 67 67 65.5" stroke="#472f1d" strokeWidth="1" fill="none" />

      <path d="M59 50 L57.5 59.5 Q60 61 62.5 59.5 L61 50 Z" fill="#d1936b" />

      <path d="M43.5 44.5 Q49 42.5 54.5 44.2" stroke="#4f3522" strokeWidth="2.3" strokeLinecap="round" fill="none" />
      <path d="M65.5 44.2 Q71 42.5 76.5 44.5" stroke="#4f3522" strokeWidth="2.3" strokeLinecap="round" fill="none" />

      <ellipse cx="49" cy="50.5" rx="4.5" ry="3" fill="#ffffff" />
      <circle cx="49" cy="50.5" r="2.4" fill="#463224" />
      <circle cx="49" cy="50.5" r="1.2" fill="#18181b" />
      <circle cx="48.1" cy="49.6" r="0.75" fill="#ffffff" />
      <path d="M44.3 50 Q49 46.8 53.7 50" stroke="#3b281c" strokeWidth="1.4" strokeLinecap="round" fill="none" />

      <ellipse cx="71" cy="50.5" rx="4.5" ry="3" fill="#ffffff" />
      <circle cx="71" cy="50.5" r="2.4" fill="#463224" />
      <circle cx="71" cy="50.5" r="1.2" fill="#18181b" />
      <circle cx="70.1" cy="49.6" r="0.75" fill="#ffffff" />
      <path d="M66.3 50 Q71 46.8 75.7 50" stroke="#3b281c" strokeWidth="1.4" strokeLinecap="round" fill="none" />

      <rect x="41.5" y="46.2" width="15" height="8.8" rx="2.2" fill="#ffffff" fillOpacity="0.12" stroke="#cbd5e1" strokeWidth="1.5" />
      <rect x="63.5" y="46.2" width="15" height="8.8" rx="2.2" fill="#ffffff" fillOpacity="0.12" stroke="#cbd5e1" strokeWidth="1.5" />
      <line x1="56.5" y1="50" x2="63.5" y2="50" stroke="#cbd5e1" strokeWidth="1.5" />
      <line x1="38.5" y1="49.5" x2="41.5" y2="49.5" stroke="#94a3b8" strokeWidth="1.4" />
      <line x1="78.5" y1="49.5" x2="81.5" y2="49.5" stroke="#94a3b8" strokeWidth="1.4" />

      <path
        d="M37 46 C36 27, 47 20, 62 20 C75 20, 84 28, 83 46 L81 46 C80 37, 76 34, 71 33 C62 35, 49 35, 42 33 C39 36, 39 41, 39 46 Z"
        fill="#5b3e28"
      />
      <path d="M44 27 C53 23, 68 23, 76 28 C67 29, 53 30, 44 27 Z" fill="#735136" />
    </g>
  </svg>
);

/* 2. COACH MAYA (1200) — Wavy dark hair over shoulder, warm olive-tan skin, terracotta top */
const MayaSVG: React.FC<{ size: number; className: string }> = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-label="Coach Maya">
    <defs>
      <clipPath id="clip-coach-maya">
        <rect x="0" y="0" width="120" height="120" rx="14" />
      </clipPath>
    </defs>
    <g clipPath="url(#clip-coach-maya)">
      <path
        d="M33 44 C28 62, 26 85, 30 112 L92 112 C96 86, 94 60, 87 42 C82 22, 38 22, 33 44 Z"
        fill="#27242b"
      />
      <path d="M16 120 C19 96, 36 90, 50 89 L70 89 C84 90, 101 96, 104 120 Z" fill="#d1936c" />
      <path d="M16 120 C20 100, 35 94, 48 93 L88 106 C95 109, 102 114, 104 120 Z" fill="#c85624" />
      <path d="M51 71 L69 71 L70 92 C64 95, 56 95, 50 92 Z" fill="#d1936c" />
      <path d="M51 73 C56 80, 64 80, 69 73 L69 79 C64 83, 56 83, 51 79 Z" fill="#b57650" />
      <circle cx="38" cy="61" r="2.4" fill="#f8fafc" />
      <path d="M39 44 C39 27, 81 27, 81 44 L80 58 C79 71, 69 78, 60 78 C51 78, 41 71, 40 58 Z" fill="#dca07a" />
      <path d="M60 28 C73 28, 81 35, 81 44 L80 58 C79 71, 69 78, 60 78 Z" fill="#c78963" opacity="0.2" />
      <path d="M52.5 64.5 Q60 66.5 67.5 64.5 Q66 71 60 71 Q54 71 52.5 64.5 Z" fill="#ffffff" />
      <path
        d="M52.5 64.5 Q60 66.5 67.5 64.5 Q66 71 60 71 Q54 71 52.5 64.5 Z"
        stroke="#b83b3b"
        strokeWidth="1.6"
        fill="none"
      />
      <path d="M59 50 L57.8 59 Q60 60.5 62.2 59 L61 50 Z" fill="#c2835d" />
      <path d="M44 44.5 Q49.5 42 54.5 44.2" stroke="#221f26" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <path d="M65.5 44.2 Q70.5 42 76 44.5" stroke="#221f26" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <ellipse cx="49.5" cy="50.5" rx="4.5" ry="3.1" fill="#ffffff" />
      <circle cx="49.5" cy="50.5" r="2.4" fill="#3a2820" />
      <circle cx="49.5" cy="50.5" r="1.2" fill="#111111" />
      <circle cx="48.6" cy="49.6" r="0.75" fill="#ffffff" />
      <path d="M44.5 50 Q49.5 46.5 54.2 50" stroke="#1f1c24" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <ellipse cx="70.5" cy="50.5" rx="4.5" ry="3.1" fill="#ffffff" />
      <circle cx="70.5" cy="50.5" r="2.4" fill="#3a2820" />
      <circle cx="70.5" cy="50.5" r="1.2" fill="#111111" />
      <circle cx="69.6" cy="49.6" r="0.75" fill="#ffffff" />
      <path d="M65.8 50 Q70.5 46.5 75.5 50" stroke="#1f1c24" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path
        d="M38 47 C37 26, 54 19, 71 23 C85 26, 93 42, 91 65 C89 82, 85 98, 88 115 L77 115 C76 96, 80 78, 80 54 C80 41, 72 34, 61 32 C50 35, 42 40, 39 50 Z"
        fill="#27242b"
      />
      <path d="M74 36 C83 45, 85 64, 81 84" stroke="#3c3842" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  </svg>
);

/* 3. COACH ELENA (1600) — Copper-auburn waves, charcoal blazer, calm analytical smile */
const ElenaSVG: React.FC<{ size: number; className: string }> = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-label="Coach Elena">
    <defs>
      <clipPath id="clip-coach-elena">
        <rect x="0" y="0" width="120" height="120" rx="14" />
      </clipPath>
    </defs>
    <g clipPath="url(#clip-coach-elena)">
      <path
        d="M32 45 C26 65, 27 90, 33 114 L87 114 C93 90, 94 65, 88 45 C83 22, 37 22, 32 45 Z"
        fill="#a83c1c"
      />
      <path d="M14 120 C17 95, 35 89, 49 88 L71 88 C85 89, 103 95, 106 120 Z" fill="#2c333c" />
      <path d="M48 88 L60 112 L72 88 Z" fill="#4b5563" />
      <path d="M47 88 L42 104 L53 108 L58 115 L50 88 Z" fill="#3b434f" />
      <path d="M73 88 L78 104 L67 108 L62 115 L70 88 Z" fill="#3b434f" />
      <path d="M51 71 L69 71 L70 91 C64 95, 56 95, 50 92 Z" fill="#e5b493" />
      <path d="M51 73 C56 80, 64 80, 69 73 L69 79 C64 83, 56 83, 51 79 Z" fill="#cc9774" />
      <path d="M39 44 C39 27, 81 27, 81 44 L80 58 C79 71, 69 78, 60 78 C51 78, 41 71, 40 58 Z" fill="#f1c4a5" />
      <path d="M60 28 C73 28, 81 35, 81 44 L80 58 C79 71, 69 78, 60 78 Z" fill="#deae8d" opacity="0.22" />
      <path d="M53.5 65.5 Q60 69.5 66.5 65.5" stroke="#b95d4c" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <path d="M59 50 L57.8 59 Q60 60.5 62.2 59 L61 50 Z" fill="#d9a482" />
      <path d="M44 44.5 Q49.5 42.2 54.5 44.5" stroke="#993518" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M65.5 44.5 Q70.5 42.2 76 44.5" stroke="#993518" strokeWidth="2" strokeLinecap="round" fill="none" />
      <ellipse cx="49.5" cy="50.5" rx="4.4" ry="3" fill="#ffffff" />
      <circle cx="49.5" cy="50.5" r="2.3" fill="#4f6d4a" />
      <circle cx="49.5" cy="50.5" r="1.1" fill="#18181b" />
      <circle cx="48.7" cy="49.6" r="0.7" fill="#ffffff" />
      <path d="M44.8 50 Q49.5 46.8 54.2 50" stroke="#7c2d12" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <ellipse cx="70.5" cy="50.5" rx="4.4" ry="3" fill="#ffffff" />
      <circle cx="70.5" cy="50.5" r="2.3" fill="#4f6d4a" />
      <circle cx="70.5" cy="50.5" r="1.1" fill="#18181b" />
      <circle cx="69.7" cy="49.6" r="0.7" fill="#ffffff" />
      <path d="M65.8 50 Q70.5 46.8 75.2 50" stroke="#7c2d12" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path
        d="M36 52 C35 28, 49 20, 63 21 C76 22, 86 32, 85 55 C84 72, 81 86, 84 102 L77 100 C78 82, 80 65, 79 47 C78 36, 70 32, 60 32 C49 34, 42 40, 40 53 C39 68, 41 84, 43 100 L36 102 C34 86, 36 68, 36 52 Z"
        fill="#c84c25"
      />
      <path d="M46 27 C55 23, 68 24, 75 30" stroke="#e26940" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  </svg>
);

/* 4. COACH VIKTOR (2000) — Silver-white hair & beard, grey suit, burgundy tie */
const ViktorSVG: React.FC<{ size: number; className: string }> = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-label="Coach Viktor">
    <defs>
      <clipPath id="clip-coach-viktor">
        <rect x="0" y="0" width="120" height="120" rx="14" />
      </clipPath>
    </defs>
    <g clipPath="url(#clip-coach-viktor)">
      <path d="M12 120 C15 95, 34 89, 48 88 L72 88 C86 89, 105 95, 108 120 Z" fill="#737a84" />
      <path d="M47 88 L60 116 L73 88 Z" fill="#f8fafc" />
      <path d="M57 93 L63 93 L62 98 L58 98 Z" fill="#9a523b" />
      <path d="M58 98 L62 98 L64 118 L56 118 Z" fill="#87432e" />
      <path d="M47 88 L40 106 L52 110 L58 118 L50 88 Z" fill="#858d98" />
      <path d="M73 88 L80 106 L68 110 L62 118 L70 88 Z" fill="#858d98" />
      <path d="M50 71 L70 71 L71 91 C65 95, 55 95, 49 91 Z" fill="#d89d79" />
      <path d="M50 73 C55 81, 65 81, 70 73 L70 80 C64 84, 56 84, 50 80 Z" fill="#bf825e" />
      <ellipse cx="37.5" cy="54" rx="4.2" ry="7.5" fill="#d89d79" />
      <ellipse cx="82.5" cy="54" rx="4.2" ry="7.5" fill="#d89d79" />
      <path d="M38 43 C38 25, 82 25, 82 43 L81 58 C80 73, 69 80, 60 80 C51 80, 40 73, 39 58 Z" fill="#e5ac88" />
      <path d="M49 36 Q60 34.5 71 36" stroke="#c88d69" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <path
        d="M39 53 C39 70, 49 81, 60 81 C71 81, 81 70, 81 53 L79 53 C78 61, 74 65, 69 65 L67 62 C63 60.5, 57 60.5, 53 62 L51 65 C46 65, 42 61, 41 53 Z"
        fill="#e2e8f0"
      />
      <path d="M52 72 Q60 75 68 72 Q65 78 60 78 Q55 78 52 72 Z" fill="#cbd5e1" />
      <path d="M54 66 Q60 68.5 66 66" stroke="#9e6347" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M59 50 L57.5 59.5 Q60 61 62.5 59.5 L61 50 Z" fill="#cc8f6a" />
      <path d="M43 44.5 Q49 42 55 44.5" stroke="#f1f5f9" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M65 44.5 Q71 42 77 44.5" stroke="#f1f5f9" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <ellipse cx="49" cy="50.5" rx="4.3" ry="2.8" fill="#ffffff" />
      <circle cx="49" cy="50.5" r="2.2" fill="#475569" />
      <circle cx="49" cy="50.5" r="1.1" fill="#0f172a" />
      <circle cx="48.2" cy="49.7" r="0.7" fill="#ffffff" />
      <ellipse cx="71" cy="50.5" rx="4.3" ry="2.8" fill="#ffffff" />
      <circle cx="71" cy="50.5" r="2.2" fill="#475569" />
      <circle cx="71" cy="50.5" r="1.1" fill="#0f172a" />
      <circle cx="70.2" cy="49.7" r="0.7" fill="#ffffff" />
      <path
        d="M37 47 C36 26, 48 19, 61 19 C74 19, 84 27, 83 47 L81 47 C80 37, 75 33, 69 32 C61 33, 49 33, 42 32 C39 36, 39 41, 39 47 Z"
        fill="#e2e8f0"
      />
      <path d="M45 26 C54 22, 67 22, 75 27" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  </svg>
);

/* 5. GRANDMASTER MAGNUS (2500) — Tousled wavy brown hair, broad confident grin, grey hoodie */
const MagnusSVG: React.FC<{ size: number; className: string }> = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-label="Grandmaster Magnus">
    <defs>
      <clipPath id="clip-coach-magnus">
        <rect x="0" y="0" width="120" height="120" rx="14" />
      </clipPath>
    </defs>
    <g clipPath="url(#clip-coach-magnus)">
      <path d="M12 120 C15 95, 34 89, 48 88 L72 88 C86 89, 105 95, 108 120 Z" fill="#e2e5ea" />
      <path d="M45 88 Q60 105 75 88 L72 95 Q60 110 48 95 Z" fill="#cbd1da" />
      <line x1="53" y1="101" x2="52" y2="116" stroke="#b8c0cc" strokeWidth="2" strokeLinecap="round" />
      <line x1="67" y1="101" x2="68" y2="116" stroke="#b8c0cc" strokeWidth="2" strokeLinecap="round" />
      <path d="M50 71 L70 71 L71 91 C65 95, 55 95, 49 91 Z" fill="#e1b192" />
      <path d="M50 73 C55 81, 65 81, 70 73 L70 80 C64 84, 56 84, 50 80 Z" fill="#c99677" />
      <ellipse cx="37.5" cy="54" rx="4.2" ry="7.2" fill="#e1b192" />
      <ellipse cx="82.5" cy="54" rx="4.2" ry="7.2" fill="#e1b192" />
      <path d="M38 43 C38 25, 82 25, 82 43 L81 58 C80 72, 70 79, 60 79 C50 79, 40 72, 39 58 Z" fill="#eec0a2" />
      <path d="M60 27 C74 27, 82 34, 82 43 L81 58 C80 72, 70 79, 60 79 Z" fill="#dba98a" opacity="0.22" />
      <path d="M51.5 64.5 Q60 66.5 68.5 64.5 Q67 71.5 60 71.5 Q53 71.5 51.5 64.5 Z" fill="#ffffff" />
      <path d="M51.5 64.5 Q60 66.5 68.5 64.5" stroke="#b56e58" strokeWidth="1.2" fill="none" />
      <path d="M59 50 L57.5 59.5 Q60 61 62.5 59.5 L61 50 Z" fill="#d6a283" />
      <path d="M43.5 44.5 Q49 42.2 54.5 44.2" stroke="#634835" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M65.5 44.2 Q71 42.2 76.5 44.5" stroke="#634835" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <ellipse cx="49" cy="50.5" rx="4.5" ry="3" fill="#ffffff" />
      <circle cx="49" cy="50.5" r="2.3" fill="#4b647a" />
      <circle cx="49" cy="50.5" r="1.1" fill="#18181b" />
      <circle cx="48.2" cy="49.6" r="0.7" fill="#ffffff" />
      <path d="M44.3 50 Q49 46.8 53.7 50" stroke="#4f3828" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <ellipse cx="71" cy="50.5" rx="4.5" ry="3" fill="#ffffff" />
      <circle cx="71" cy="50.5" r="2.3" fill="#4b647a" />
      <circle cx="71" cy="50.5" r="1.1" fill="#18181b" />
      <circle cx="70.2" cy="49.6" r="0.7" fill="#ffffff" />
      <path d="M66.3 50 Q71 46.8 75.7 50" stroke="#4f3828" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path
        d="M37 46 C35 29, 44 21, 55 21 C58 17, 68 17, 72 22 C81 24, 85 33, 83 46 L81 46 C80 37, 74 33, 66 34 C59 36, 51 35, 44 33 C40 36, 39 41, 39 46 Z"
        fill="#755640"
      />
      <path d="M48 25 C55 21, 66 22, 73 27" stroke="#916d53" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </g>
  </svg>
);

/* 6. ADAPTIVE COACH (Coach Calvin) — Tapered dark curls, slate crewneck, studio headphones */
const CalvinAdaptiveSVG: React.FC<{ size: number; className: string }> = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-label="Adaptive Coach">
    <defs>
      <clipPath id="clip-coach-adaptive">
        <rect x="0" y="0" width="120" height="120" rx="14" />
      </clipPath>
    </defs>
    <g clipPath="url(#clip-coach-adaptive)">
      <path d="M12 120 C15 95, 34 89, 48 88 L72 88 C86 89, 105 95, 108 120 Z" fill="#435669" />
      <path d="M47 88 Q60 99 73 88 L71 92 Q60 103 49 92 Z" fill="#324252" />
      <path d="M50 71 L70 71 L71 91 C65 95, 55 95, 49 91 Z" fill="#633b26" />
      <path d="M50 73 C55 81, 65 81, 70 73 L70 80 C64 84, 56 84, 50 80 Z" fill="#4b2b1a" />
      <path d="M40 90 C38 103, 47 110, 60 110 C73 110, 82 103, 80 90" stroke="#1f2937" strokeWidth="4.5" fill="none" />
      <rect x="36" y="93" width="10" height="14" rx="4.5" fill="#1f2937" stroke="#2dd4bf" strokeWidth="1.6" />
      <rect x="74" y="93" width="10" height="14" rx="4.5" fill="#1f2937" stroke="#2dd4bf" strokeWidth="1.6" />
      <ellipse cx="37.5" cy="54" rx="4.2" ry="7.2" fill="#6e432c" />
      <ellipse cx="82.5" cy="54" rx="4.2" ry="7.2" fill="#6e432c" />
      <path d="M38 43 C38 26, 82 26, 82 43 L81 58 C80 72, 69 79, 60 79 C51 79, 40 72, 39 58 Z" fill="#784a31" />
      <path d="M60 28 C74 28, 82 35, 82 43 L81 58 C80 72, 69 79, 60 79 Z" fill="#5e3722" opacity="0.24" />
      <path d="M52 64.5 Q60 66.5 68 64.5 Q66.5 71.5 60 71.5 Q53.5 71.5 52 64.5 Z" fill="#ffffff" />
      <path d="M52 64.5 Q60 66.5 68 64.5" stroke="#472818" strokeWidth="1.2" fill="none" />
      <path d="M59 50 L57 59.5 Q60 61.2 63 59.5 L61 50 Z" fill="#5c3621" />
      <path d="M43.5 44.5 Q49 42.2 54.5 44.2" stroke="#1c1614" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M65.5 44.2 Q71 42.2 76.5 44.5" stroke="#1c1614" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <ellipse cx="49" cy="50.5" rx="4.5" ry="3" fill="#ffffff" />
      <circle cx="49" cy="50.5" r="2.4" fill="#2b1b12" />
      <circle cx="49" cy="50.5" r="1.2" fill="#09090b" />
      <circle cx="48.1" cy="49.6" r="0.75" fill="#ffffff" />
      <path d="M44.3 50 Q49 46.8 53.7 50" stroke="#1c1614" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <ellipse cx="71" cy="50.5" rx="4.5" ry="3" fill="#ffffff" />
      <circle cx="71" cy="50.5" r="2.4" fill="#2b1b12" />
      <circle cx="71" cy="50.5" r="1.2" fill="#09090b" />
      <circle cx="70.1" cy="49.6" r="0.75" fill="#ffffff" />
      <path d="M66.3 50 Q71 46.8 75.7 50" stroke="#1c1614" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path
        d="M39 44 L39 33 C39 22, 46 17, 60 17 C74 17, 81 22, 81 33 L81 44 L79 44 L78 33 C72 31, 48 31, 42 33 L41 44 Z"
        fill="#231d1b"
      />
      <path d="M45 22 Q52 19 60 22 Q68 19 75 22" stroke="#382f2c" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  </svg>
);
