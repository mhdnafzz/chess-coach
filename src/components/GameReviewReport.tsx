import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Search, Volume2, VolumeX } from 'lucide-react';
import { evalToWinPct } from '../engine/coachEngine';
import type { AnalyzedMove, GameReviewStats, MoveClassification } from '../types/chess';
import { CoachAvatar } from './CoachAvatars';

interface GameReviewReportProps {
  stats: GameReviewStats;
  moves: AnalyzedMove[];
  whiteName: string;
  blackName: string;
  currentPly: number;
  onSelectPly: (ply: number) => void;
  onStartReview: () => void;
  onNewGame: () => void;
  onBack: () => void;
  onInspectBoard: () => void;
}

const REPORT_CLASSIFICATIONS: Array<{
  key: MoveClassification;
  label: string;
  symbol: string;
  color: string;
}> = [
  { key: 'brilliant', label: 'Brilliant', symbol: '!!', color: '#26c2a3' },
  { key: 'great', label: 'Great', symbol: '!', color: '#5c8bb0' },
  { key: 'book', label: 'Book', symbol: '📖', color: '#a88865' },
  { key: 'best', label: 'Best', symbol: '★', color: '#81b64c' },
  { key: 'excellent', label: 'Excellent', symbol: '👍', color: '#96bc4b' },
  { key: 'good', label: 'Good', symbol: '✓', color: '#96af8b' },
  { key: 'inaccuracy', label: 'Inaccuracy', symbol: '?!', color: '#f7c631' },
  { key: 'mistake', label: 'Mistake', symbol: '?', color: '#e6912c' },
  { key: 'miss', label: 'Miss', symbol: '✖', color: '#ee6b55' },
  { key: 'blunder', label: 'Blunder', symbol: '??', color: '#ca3431' },
];

function inferCoachId(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('maya')) return 'maya';
  if (n.includes('elena')) return 'elena';
  if (n.includes('viktor')) return 'viktor';
  if (n.includes('magnus')) return 'magnus';
  if (n.includes('adaptive')) return 'adaptive';
  return 'david';
}

function accuracyFromMoves(subset: AnalyzedMove[]): { accuracy: number; count: number } {
  if (subset.length === 0) return { accuracy: 0, count: 0 };
  const avgLoss = subset.reduce((s, m) => s + m.winPctLoss, 0) / subset.length;
  const acc = 103.1668 * Math.exp(-0.04354 * avgLoss) - 3.1669;
  return {
    accuracy: Math.max(0, Math.min(100, Math.round(acc * 10) / 10)),
    count: subset.length,
  };
}

const PhaseBadge: React.FC<{ accuracy: number; count: number }> = ({ accuracy, count }) => {
  if (count === 0) {
    return <span className="text-sm font-bold text-gray-400">-</span>;
  }
  if (accuracy >= 85) {
    return (
      <span
        className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-extrabold text-white"
        style={{ backgroundColor: '#5c8bb0' }}
        title={`Strong (${accuracy}%)`}
      >
        !
      </span>
    );
  }
  if (accuracy >= 65) {
    return (
      <span
        className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-extrabold text-white"
        style={{ backgroundColor: '#81b64c' }}
        title={`Solid (${accuracy}%)`}
      >
        ✓
      </span>
    );
  }
  if (accuracy >= 45) {
    return (
      <span
        className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-extrabold text-white"
        style={{ backgroundColor: '#e6912c' }}
        title={`Weak (${accuracy}%)`}
      >
        ?
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-[10px] font-extrabold text-white"
      style={{ backgroundColor: '#ca3431' }}
      title={`Critical (${accuracy}%)`}
    >
      ??
    </span>
  );
};

export const GameReviewReport: React.FC<GameReviewReportProps> = ({
  stats,
  moves,
  whiteName,
  blackName,
  currentPly,
  onSelectPly,
  onStartReview,
  onNewGame,
  onBack,
  onInspectBoard,
}) => {
  const [voiceOn, setVoiceOn] = useState(false);

  const coachId = useMemo(() => {
    const bId = inferCoachId(blackName);
    if (blackName.toLowerCase().includes('coach') || blackName.toLowerCase().includes('magnus')) {
      return bId;
    }
    return inferCoachId(whiteName);
  }, [whiteName, blackName]);

  const summaryTakeaway = useMemo(() => {
    const wAcc = stats.whiteAccuracy;
    const bAcc = stats.blackAccuracy;
    const diff = wAcc - bAcc;
    if (diff >= 10 && stats.whitePhases.opening.accuracy >= 80) {
      return 'Good opening knowledge let you exploit your opponent’s positional misstep.';
    }
    if (diff >= 10) {
      return 'Sharp calculation and fewer tactical slips gave White a decisive edge.';
    }
    if (diff <= -10) {
      return 'Black found strong tactical counterplay and capitalized on key mistakes.';
    }
    if (wAcc >= 85 && bAcc >= 85) {
      return 'A high-accuracy battle where both sides fought cleanly for every inch.';
    }
    return 'A dynamic, double-edged game with several critical turning points to review.';
  }, [stats]);

  useEffect(() => {
    if (!voiceOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(summaryTakeaway));
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [voiceOn, summaryTakeaway]);

  // Advantage Area Chart SVG geometry (height: 68px)
  const chartData = useMemo(() => {
    const w = 360;
    const h = 68;
    const mid = h / 2;
    const pts = [
      { ply: 0, winPct: 50, classification: null as MoveClassification | null },
      ...moves.map((m) => ({
        ply: m.ply,
        winPct: evalToWinPct(m.evalAfter, 'w'),
        classification: m.classification,
      })),
    ];

    const coords = pts.map((p, idx) => {
      const x = pts.length > 1 ? (idx / (pts.length - 1)) * w : w / 2;
      // White advantage (winPct > 50) -> bottom half (y > mid); Black advantage -> top half (y < mid)
      // Actually in Chess.com eval chart: White fill rises from bottom up to the curve!
      // If White is winning (winPct = 100), white fills 100% height (curve y = 0).
      // If Black is winning (winPct = 0), black fills 100% height (curve y = h).
      const y = h - (p.winPct / 100) * h;
      return { x, y, ply: p.ply, classification: p.classification };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const whiteAreaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

    const keyDots = coords.filter(
      (c) =>
        c.classification === 'brilliant' ||
        c.classification === 'great' ||
        c.classification === 'inaccuracy' ||
        c.classification === 'mistake' ||
        c.classification === 'blunder' ||
        c.classification === 'miss'
    );

    return { w, h, mid, coords, whiteAreaPath, linePath, keyDots };
  }, [moves]);

  // Skills count (Great + Brilliant)
  const wSkills = stats.counts.w.great + stats.counts.w.brilliant;
  const bSkills = stats.counts.b.great + stats.counts.b.brilliant;

  // Phase & Skill Performance rows
  const phaseRows = useMemo(() => {
    const isTactical = (m: AnalyzedMove) =>
      m.classification === 'brilliant' ||
      m.classification === 'great' ||
      m.classification === 'mistake' ||
      m.classification === 'miss' ||
      m.classification === 'blunder' ||
      m.motifs.some((t) =>
        ['fork', 'pin', 'skewer', 'hanging_piece', 'missed_mate', 'walked_into_mate', 'sacrifice'].includes(t)
      );

    const wMoves = moves.filter((m) => m.color === 'w');
    const bMoves = moves.filter((m) => m.color === 'b');

    const wTactics = accuracyFromMoves(wMoves.filter(isTactical));
    const bTactics = accuracyFromMoves(bMoves.filter(isTactical));

    const wStrategy = accuracyFromMoves(wMoves.filter((m) => m.ply > 16 && !isTactical(m)));
    const bStrategy = accuracyFromMoves(bMoves.filter((m) => m.ply > 16 && !isTactical(m)));

    return [
      {
        label: 'Opening',
        wAcc: stats.whitePhases.opening.accuracy,
        wCount: stats.whitePhases.opening.movesCount,
        bAcc: stats.blackPhases.opening.accuracy,
        bCount: stats.blackPhases.opening.movesCount,
      },
      {
        label: 'Tactics',
        wAcc: wTactics.accuracy,
        wCount: wTactics.count,
        bAcc: bTactics.accuracy,
        bCount: bTactics.count,
      },
      {
        label: 'Strategy',
        wAcc: wStrategy.accuracy,
        wCount: wStrategy.count,
        bAcc: bStrategy.accuracy,
        bCount: bStrategy.count,
      },
      {
        label: 'Endgame',
        wAcc: stats.whitePhases.endgame.accuracy,
        wCount: stats.whitePhases.endgame.movesCount,
        bAcc: stats.blackPhases.endgame.accuracy,
        bCount: stats.blackPhases.endgame.movesCount,
      },
    ];
  }, [moves, stats]);

  const whiteWinsAcc = stats.whiteAccuracy >= stats.blackAccuracy;
  const whiteWinsElo = stats.whiteEstimatedElo >= stats.blackEstimatedElo;

  return (
    <aside className="flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e2025] shadow-2xl lg:h-full lg:max-h-[820px] lg:max-w-[420px]">
      {/* 1. Top Navigation Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-300 transition hover:bg-white/10 hover:text-white"
          title="Back to PGN / Setup"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#81b64c] text-xs font-extrabold text-white">
            ★
          </span>
          <h2 className="text-base font-extrabold tracking-tight text-white">
            Game Review
          </h2>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-300 transition hover:bg-white/10 hover:text-white"
            title={voiceOn ? 'Mute Summary Voice' : 'Read Summary Aloud'}
          >
            {voiceOn ? (
              <Volume2 className="h-4 w-4 text-[#81b64c]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onInspectBoard}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-300 transition hover:bg-white/10 hover:text-white"
            title="Inspect Moves on Board"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Middle Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        {/* 2. Coach Avatar + Summary Speech Bubble */}
        <div className="flex items-start gap-3">
          <div className="shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#16181d]">
            <CoachAvatar coachId={coachId} size={64} />
          </div>
          <div className="relative flex-1 rounded-xl bg-white p-3 text-sm font-medium leading-snug text-[#16181d] shadow-md">
            <span
              className="absolute top-6 -left-1.5 h-3 w-3 rotate-45 bg-white"
              aria-hidden="true"
            />
            <p className="relative z-10">{summaryTakeaway}</p>
          </div>
        </div>

        {/* 3. Advantage Area Chart (Evaluation Graph) */}
        <div className="overflow-hidden rounded-md border border-white/10 bg-[#312e2b]">
          <svg
            viewBox={`0 0 ${chartData.w} ${chartData.h}`}
            className="block h-[68px] w-full cursor-pointer"
            preserveAspectRatio="none"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = (e.clientX - rect.left) / rect.width;
              const targetPly = Math.round(relX * moves.length);
              onSelectPly(Math.max(0, Math.min(moves.length, targetPly)));
            }}
          >
            {/* White advantage fill */}
            <path d={chartData.whiteAreaPath} fill="#ffffff" />
            {/* Center 0.0 baseline */}
            <line
              x1="0"
              y1={chartData.mid}
              x2={chartData.w}
              y2={chartData.mid}
              stroke="#9ca3af"
              strokeWidth="1"
            />
            {/* Current ply indicator */}
            {currentPly > 0 && moves.length > 0 && (
              <line
                x1={(currentPly / moves.length) * chartData.w}
                y1="0"
                x2={(currentPly / moves.length) * chartData.w}
                y2={chartData.h}
                stroke="#81b64c"
                strokeWidth="2"
              />
            )}
            {/* Key Move Dots (6px circles) */}
            {chartData.keyDots.map((dot) => {
              const fill =
                dot.classification === 'brilliant'
                  ? '#26c2a3'
                  : dot.classification === 'great'
                  ? '#5c8bb0'
                  : dot.classification === 'blunder' || dot.classification === 'miss'
                  ? '#ca3431'
                  : '#f7c631';
              return (
                <circle
                  key={dot.ply}
                  cx={dot.x}
                  cy={Math.max(4, Math.min(chartData.h - 4, dot.y))}
                  r="3"
                  fill={fill}
                  stroke="#16181d"
                  strokeWidth="1"
                />
              );
            })}
          </svg>
        </div>

        {/* 4. Unified 4-Column Comparison Table */}
        <div className="space-y-1.5 text-sm">
          {/* Row 1: Players */}
          <div className="grid grid-cols-[1fr_76px_36px_76px] items-center">
            <span className="text-sm font-semibold text-gray-300">Players</span>

            <div className="flex flex-col items-center">
              <span className="mb-1 w-full truncate text-center text-[11px] font-bold text-gray-200">
                {whiteName}
              </span>
              <div
                className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-md bg-[#262930] ${
                  whiteWinsAcc ? 'border-2 border-[#81b64c]' : 'border border-white/15'
                }`}
              >
                <span className="text-lg font-extrabold text-white">
                  {whiteName.slice(0, 1).toUpperCase()}
                </span>
              </div>
            </div>

            <div />

            <div className="flex flex-col items-center">
              <span className="mb-1 w-full truncate text-center text-[11px] font-bold text-gray-200">
                {blackName}
              </span>
              <div
                className={`overflow-hidden rounded-md ${
                  !whiteWinsAcc ? 'border-2 border-[#81b64c]' : 'border border-white/15'
                }`}
              >
                <CoachAvatar coachId={inferCoachId(blackName)} size={48} />
              </div>
            </div>
          </div>

          {/* Row 2: Accuracy */}
          <div className="grid grid-cols-[1fr_76px_36px_76px] items-center pt-1">
            <span className="text-sm font-semibold text-gray-300">Accuracy</span>
            <div className="flex justify-center">
              <span
                className={`w-[68px] rounded-md py-1.5 text-center text-base font-extrabold ${
                  whiteWinsAcc
                    ? 'bg-white text-[#16181d]'
                    : 'bg-[#16181d]/80 text-gray-200'
                }`}
              >
                {stats.whiteAccuracy.toFixed(1)}
              </span>
            </div>
            <div />
            <div className="flex justify-center">
              <span
                className={`w-[68px] rounded-md py-1.5 text-center text-base font-extrabold ${
                  !whiteWinsAcc
                    ? 'bg-white text-[#16181d]'
                    : 'bg-[#16181d]/80 text-gray-200'
                }`}
              >
                {stats.blackAccuracy.toFixed(1)}
              </span>
            </div>
          </div>

          <div className="my-2 border-t border-white/10" />

          {/* Row 3: Skills */}
          <div className="grid grid-cols-[1fr_76px_36px_76px] items-center py-0.5">
            <span className="text-sm font-semibold text-gray-300">Skills</span>
            <div className="text-center text-sm font-bold text-[#38bdf8]">
              {wSkills > 0 ? `+${wSkills}` : ''}
            </div>
            <div className="flex justify-center">
              <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#38bdf8] text-[11px] font-extrabold text-white">
                ★
              </span>
            </div>
            <div className="text-center text-sm font-bold text-[#38bdf8]">
              {bSkills > 0 ? `+${bSkills}` : ''}
            </div>
          </div>

          <div className="my-2 border-t border-white/10" />

          {/* Rows 4-13: Move Classifications (All 10 Categories) */}
          <div className="space-y-1">
            {REPORT_CLASSIFICATIONS.map((row) => {
              const wVal = stats.counts.w[row.key];
              const bVal = stats.counts.b[row.key];
              return (
                <div
                  key={row.key}
                  className="grid grid-cols-[1fr_76px_36px_76px] items-center py-0.5 text-xs"
                >
                  <span className="font-semibold text-gray-300">{row.label}</span>
                  <span
                    className="text-center font-bold"
                    style={{ color: wVal > 0 ? row.color : 'rgba(209, 213, 219, 0.55)' }}
                  >
                    {wVal}
                  </span>
                  <div className="flex justify-center">
                    <span
                      className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: row.color }}
                    >
                      {row.symbol}
                    </span>
                  </div>
                  <span
                    className="text-center font-bold"
                    style={{ color: bVal > 0 ? row.color : 'rgba(209, 213, 219, 0.55)' }}
                  >
                    {bVal}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="my-2 border-t border-white/10" />

          {/* Row 14: Game Rating */}
          <div className="grid grid-cols-[1fr_76px_36px_76px] items-center py-0.5">
            <span className="text-sm font-semibold text-gray-300">Game Rating</span>
            <div className="flex justify-center">
              <span
                className={`w-[68px] rounded-md py-1.5 text-center text-sm font-extrabold ${
                  whiteWinsElo
                    ? 'bg-white text-[#16181d]'
                    : 'bg-[#16181d]/80 text-gray-200'
                }`}
              >
                {stats.whiteEstimatedElo}
              </span>
            </div>
            <div />
            <div className="flex justify-center">
              <span
                className={`w-[68px] rounded-md py-1.5 text-center text-sm font-extrabold ${
                  !whiteWinsElo
                    ? 'bg-white text-[#16181d]'
                    : 'bg-[#16181d]/80 text-gray-200'
                }`}
              >
                {stats.blackEstimatedElo}
              </span>
            </div>
          </div>

          <div className="my-2 border-t border-white/10" />

          {/* Rows 15-18: Phase & Skill Performance */}
          <div className="space-y-1.5">
            {phaseRows.map((p) => (
              <div
                key={p.label}
                className="grid grid-cols-[1fr_76px_36px_76px] items-center py-0.5 text-xs"
              >
                <span className="font-semibold text-gray-300">{p.label}</span>
                <div className="flex justify-center">
                  <PhaseBadge accuracy={p.wAcc} count={p.wCount} />
                </div>
                <div />
                <div className="flex justify-center">
                  <PhaseBadge accuracy={p.bAcc} count={p.bCount} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Sticky Bottom Action Dock */}
      <div className="space-y-2 border-t border-white/10 bg-[#1e2025] p-3.5">
        <button
          type="button"
          onClick={onNewGame}
          className="h-11 w-full rounded-lg bg-white/10 text-sm font-bold text-white transition hover:bg-white/15"
        >
          New Game
        </button>
        <button
          type="button"
          onClick={onStartReview}
          className="h-13 w-full rounded-xl bg-[#81b64c] text-lg font-extrabold text-white shadow-lg transition hover:bg-[#92c659]"
        >
          Start Review
        </button>
      </div>
    </aside>
  );
};
